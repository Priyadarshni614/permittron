import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { WebSocketServer } from 'ws';
import { Modality, LiveServerMessage } from '@google/genai';
import { analyzeRouter } from './server/routes/analyze.js';
import { geminiFeaturesRouter } from './server/routes/geminiFeatures.js';
import { getGeminiClient } from './server/services/gemini.js';

// Safe resolution for both dev (ESM/tsx) and bundled prod (CJS/esbuild)
const currentFilename = typeof __filename !== 'undefined' ? __filename : (import.meta?.url ? fileURLToPath(import.meta.url) : process.cwd());
const currentDirname = typeof __dirname !== 'undefined' ? __dirname : path.dirname(currentFilename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Support up to 50MB for audio uploads
  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ limit: '50mb', extended: true }));

  // Mount API routes first
  app.use('/api', analyzeRouter);
  app.use('/api', geminiFeaturesRouter);

  app.get('/api/health', (req, res) => {
    res.json({
      status: 'ok',
      service: 'PERMITTRON Production Feasibility Engine',
      timestamp: new Date().toISOString(),
    });
  });

  // Create HTTP server to attach both Express and WebSocket
  const server = http.createServer(app);

  // WebSocket for Live API (gemini-3.1-flash-live-preview)
  const wss = new WebSocketServer({ server, path: '/live' });

  wss.on('connection', async (clientWs) => {
    console.log('🎙️ Live API client connected');
    let session: any = null;

    try {
      const client = getGeminiClient();
      session = await client.live.connect({
        model: 'gemini-3.1-flash-live-preview',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } },
          },
          systemInstruction: 'You are PERMITTRON Live: an expert on-set film production location manager and municipal permitting officer assisting in real time. Provide concise, clear, real-time voice answers about filming permits, drone airspace rules, street closures, and safety protocols.',
        },
        callbacks: {
          onmessage: (message: LiveServerMessage) => {
            const audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
            if (audio && clientWs.readyState === clientWs.OPEN) {
              clientWs.send(JSON.stringify({ audio }));
            }
            if (message.serverContent?.interrupted && clientWs.readyState === clientWs.OPEN) {
              clientWs.send(JSON.stringify({ interrupted: true }));
            }
          },
        },
      });

      clientWs.on('message', (data) => {
        try {
          const payload = JSON.parse(data.toString());
          if (payload.audio && session) {
            session.sendRealtimeInput({
              audio: { data: payload.audio, mimeType: 'audio/pcm;rate=16000' },
            });
          }
        } catch (err) {
          console.warn('Live API WS message error:', err);
        }
      });

      clientWs.on('close', () => {
        console.log('Live API client disconnected');
        try {
          if (session) session.close();
        } catch (e) {}
      });
    } catch (err: any) {
      console.error('Failed to establish Gemini Live API session:', err);
      if (clientWs.readyState === clientWs.OPEN) {
        clientWs.send(JSON.stringify({ error: err?.message || 'Live session initialization failed' }));
        clientWs.close();
      }
    }
  });

  // Vite middleware setup
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    // Express 4 wildcard
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`🎬 PERMITTRON server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start PERMITTRON server:', err);
  process.exit(1);
});
