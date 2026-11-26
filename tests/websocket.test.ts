import http from 'http';
import { AddressInfo } from 'net';
import { afterEach, describe, expect, it, vi } from 'vitest';
import WebSocket from 'ws';

vi.mock('../server/services/gemini.js', async () => {
  const actual = await vi.importActual<typeof import('../server/services/gemini.js')>(
    '../server/services/gemini.js'
  );
  return {
    ...actual,
    getGeminiClient: vi.fn(() => ({
      live: {
        connect: vi.fn(async () => ({
          sendRealtimeInput: vi.fn(),
          close: vi.fn(),
        })),
      },
    })),
  };
});

import { attachLiveWebSocketServer } from '../server.js';
import { TokenVerifier } from '../server/middleware/auth.js';

const mockVerifier: TokenVerifier = async (token) => {
  if (token === 'valid-ws-token') {
    return { uid: 'ws-user-1', email: 'crew@studio.test', emailVerified: true };
  }
  throw new Error('Invalid WS token');
};

function connectWs(
  port: number,
  pathWithQuery: string,
  origin?: string
): Promise<{ connected: boolean; statusCode?: number }> {
  return new Promise((resolve) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}${pathWithQuery}`, {
      headers: origin ? { origin } : undefined,
    });

    ws.on('open', () => {
      ws.close();
      resolve({ connected: true });
    });

    ws.on('unexpected-response', (_req, res) => {
      resolve({ connected: false, statusCode: res.statusCode });
    });

    ws.on('error', () => {
      resolve({ connected: false });
    });
  });
}

describe('Live API WebSocket authentication & origin security (/live)', () => {
  const servers: http.Server[] = [];

  afterEach(async () => {
    await Promise.all(
      servers.map(
        (srv) =>
          new Promise<void>((resolve) => {
            srv.close(() => resolve());
          })
      )
    );
    servers.length = 0;
  });

  async function startTestWsServer() {
    const server = http.createServer((_req, res) => {
      res.statusCode = 404;
      res.end();
    });
    attachLiveWebSocketServer(server, { tokenVerifier: mockVerifier });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    servers.push(server);
    const port = (server.address() as AddressInfo).port;
    return port;
  }

  it('rejects WebSocket connections missing token, with invalid token, or disallowed origin (401)', async () => {
    const port = await startTestWsServer();

    const missingToken = await connectWs(port, '/live', 'http://localhost:3000');
    expect(missingToken.connected).toBe(false);
    expect(missingToken.statusCode).toBe(401);

    const badToken = await connectWs(port, '/live?token=forged', 'http://localhost:3000');
    expect(badToken.connected).toBe(false);
    expect(badToken.statusCode).toBe(401);

    const badOrigin = await connectWs(
      port,
      '/live?token=valid-ws-token',
      'https://attacker.example.com'
    );
    expect(badOrigin.connected).toBe(false);
    expect(badOrigin.statusCode).toBe(401);
  });

  it('accepts WebSocket upgrade with valid Firebase ID token and allowed origin', async () => {
    const port = await startTestWsServer();
    const res = await connectWs(port, '/live?token=valid-ws-token', 'http://localhost:3000');
    expect(res.connected).toBe(true);
  });
});
