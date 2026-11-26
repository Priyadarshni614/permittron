import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { WebSocketServer, WebSocket } from 'ws';
import { Modality, LiveServerMessage } from '@google/genai';
import { createApiApp } from './server/app.js';
import { getGeminiClient, LIVE_GEMINI_MODEL } from './server/services/gemini.js';
import {
  authenticateWsRequest,
  TokenVerifier,
  verifyFirebaseIdToken,
} from './server/middleware/auth.js';
import { logger } from './server/utils/logger.js';

const MAX_WS_PAYLOAD_BYTES = 256 * 1024;
const WS_IDLE_TIMEOUT_MS = 5 * 60 * 1000;
const WS_MAX_SESSION_DURATION_MS = 15 * 60 * 1000;
const WS_MAX_MESSAGES_PER_10S = 120;

interface LiveSessionHandle {
  sendRealtimeInput: (input: { audio: { data: string; mimeType: string } }) => void;
  close: () => void;
}

export interface AttachLiveWebSocketOptions {
  tokenVerifier?: TokenVerifier;
  maxPayloadBytes?: number;
}

/**
 * Attaches the authenticated, origin-validated WebSocket server at `/live`.
 */
export function attachLiveWebSocketServer(
  server: http.Server,
  options: AttachLiveWebSocketOptions = {}
): WebSocketServer {
  const tokenVerifier = options.tokenVerifier ?? verifyFirebaseIdToken;
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: options.maxPayloadBytes ?? MAX_WS_PAYLOAD_BYTES,
  });

  server.on('upgrade', (request, socket, head) => {
    const host = request.headers.host || 'localhost';
    let pathname = '';
    try {
      pathname = new URL(request.url || '/', `http://${host}`).pathname;
    } catch {
      socket.destroy();
      return;
    }

    if (pathname !== '/live') {
      // Allow Vite HMR or unrelated upgrades when not targeting /live
      return;
    }

    authenticateWsRequest(request, tokenVerifier)
      .then((user) => {
        wss.handleUpgrade(request, socket, head, (ws) => {
          wss.emit('connection', ws, request, user);
        });
      })
      .catch((err) => {
        logger.warn('Rejected unauthenticated WebSocket upgrade on /live', {
          error: err instanceof Error ? err : new Error(String(err)),
        });
        socket.write('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n');
        socket.destroy();
      });
  });

  wss.on('connection', async (clientWs: WebSocket, _req: http.IncomingMessage, user?: { uid: string }) => {
    logger.info('Live API client connected', { uid: user?.uid || 'unknown' });
    let session: LiveSessionHandle | null = null;
    let messageCountWindow = 0;
    let windowStart = Date.now();
    let idleTimer: NodeJS.Timeout | undefined;
    let maxDurationTimer: NodeJS.Timeout | undefined;

    const cleanup = () => {
      if (idleTimer) clearTimeout(idleTimer);
      if (maxDurationTimer) clearTimeout(maxDurationTimer);
      try {
        session?.close();
      } catch {
        // Ignore close errors
      }
      session = null;
    };

    const resetIdleTimer = () => {
      if (idleTimer) clearTimeout(idleTimer);
      idleTimer = setTimeout(() => {
        if (clientWs.readyState === WebSocket.OPEN) {
          clientWs.send(JSON.stringify({ error: 'Live voice session closed due to inactivity.' }));
          clientWs.close(1000, 'Idle timeout');
        }
        cleanup();
      }, WS_IDLE_TIMEOUT_MS);
    };

    resetIdleTimer();
    maxDurationTimer = setTimeout(() => {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify({ error: 'Maximum live voice session duration reached.' }));
        clientWs.close(1000, 'Max duration reached');
      }
      cleanup();
    }, WS_MAX_SESSION_DURATION_MS);

    try {
      const client = getGeminiClient();
      session = (await client.live.connect({
        model: LIVE_GEMINI_MODEL,
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } },
          },
          systemInstruction:
            'You are PERMITTRON Live: an expert on-set film production location manager and municipal permitting officer assisting in real time. Provide concise, clear voice answers about filming permits, FAA drone rules, street closures, and safety protocols.',
        },
        callbacks: {
          onmessage: (message: LiveServerMessage) => {
            const audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
            if (audio && clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(JSON.stringify({ audio }));
            }
            if (message.serverContent?.interrupted && clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(JSON.stringify({ interrupted: true }));
            }
          },
        },
      })) as unknown as LiveSessionHandle;

      clientWs.on('message', (data) => {
        resetIdleTimer();

        const now = Date.now();
        if (now - windowStart > 10_000) {
          windowStart = now;
          messageCountWindow = 0;
        }
        messageCountWindow += 1;
        if (messageCountWindow > WS_MAX_MESSAGES_PER_10S) {
          if (clientWs.readyState === WebSocket.OPEN) {
            clientWs.send(JSON.stringify({ error: 'Voice message rate limit exceeded.' }));
            clientWs.close(1008, 'Rate limit exceeded');
          }
          cleanup();
          return;
        }

        try {
          const payload = JSON.parse(data.toString()) as { audio?: unknown };
          if (typeof payload.audio === 'string' && payload.audio.length > 0 && session) {
            session.sendRealtimeInput({
              audio: { data: payload.audio, mimeType: 'audio/pcm;rate=16000' },
            });
          }
        } catch (err) {
          logger.warn('Malformed Live API WebSocket message', {
            error: err instanceof Error ? err : new Error(String(err)),
          });
        }
      });

      clientWs.on('close', () => {
        logger.info('Live API client disconnected', { uid: user?.uid || 'unknown' });
        cleanup();
      });
    } catch (err) {
      logger.error('Failed to establish Gemini Live API session', {
        error: err instanceof Error ? err : new Error(String(err)),
      });
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(
          JSON.stringify({
            error: 'Live voice assistant session could not be initialized. Please try again.',
          })
        );
        clientWs.close(1011, 'Live session unavailable');
      }
      cleanup();
    }
  });

  return wss;
}

// Safe resolution for both dev (ESM/tsx) and bundled prod (CJS/esbuild)
const currentFilename =
  typeof __filename !== 'undefined'
    ? __filename
    : import.meta?.url
      ? fileURLToPath(import.meta.url)
      : process.cwd();
const currentDirname =
  typeof __dirname !== 'undefined' ? __dirname : path.dirname(currentFilename);

async function startServer() {
  const app = createApiApp();
  const PORT = Number(process.env.PORT) || 3000;

  const server = http.createServer(app);
  attachLiveWebSocketServer(server);

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(currentDirname, 'dist');
    const resolvedDist = path.basename(currentDirname) === 'dist' ? currentDirname : distPath;
    app.use(express.static(resolvedDist));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(resolvedDist, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    logger.info(`PERMITTRON server listening on http://0.0.0.0:${PORT}`);
  });
}

if (process.env.NODE_ENV !== 'test' && !process.env.VITEST) {
  startServer().catch((err) => {
    logger.error('Failed to start PERMITTRON server', {
      error: err instanceof Error ? err : new Error(String(err)),
    });
    process.exit(1);
  });
}
