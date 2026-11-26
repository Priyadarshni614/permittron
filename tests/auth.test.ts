import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import firebaseConfig from '../firebase-applet-config.json' with { type: 'json' };
import {
  assertTokenClaimsForProject,
  getFirebaseAuthDiagnostics,
  resolveFirebaseProjectId,
} from '../server/middleware/auth.js';

function makeUnsignedJwt(payload: Record<string, unknown>): string {
  const header = Buffer.from(JSON.stringify({ alg: 'RS256', kid: 'test-kid' })).toString('base64url');
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${header}.${body}.sig`;
}

describe('Firebase Auth Project Alignment, Claims & Token Refresh', () => {
  const originalEnvProjectId = process.env.FIREBASE_PROJECT_ID;

  beforeEach(() => {
    delete process.env.FIREBASE_PROJECT_ID;
  });

  afterEach(() => {
    if (originalEnvProjectId === undefined) {
      delete process.env.FIREBASE_PROJECT_ID;
    } else {
      process.env.FIREBASE_PROJECT_ID = originalEnvProjectId;
    }
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('aligns backend Firebase Admin projectId with client firebase-applet-config.json', () => {
    expect(firebaseConfig.projectId).toBe('focused-acolyte-b53bd');
    expect(resolveFirebaseProjectId()).toBe(firebaseConfig.projectId);
    expect(getFirebaseAuthDiagnostics()).toEqual({
      projectId: 'focused-acolyte-b53bd',
      envOverrideMismatch: false,
    });
  });

  it('prevents stale FIREBASE_PROJECT_ID env var from causing client/server project mismatch', () => {
    process.env.FIREBASE_PROJECT_ID = 'ibe2ship';

    expect(resolveFirebaseProjectId()).toBe('focused-acolyte-b53bd');
    expect(getFirebaseAuthDiagnostics()).toEqual({
      projectId: 'focused-acolyte-b53bd',
      envOverrideMismatch: true,
    });
  });

  it('validates decoded Firebase ID token audience (aud), issuer (iss), and uid strictly', () => {
    expect(() =>
      assertTokenClaimsForProject(
        {
          aud: 'focused-acolyte-b53bd',
          iss: 'https://securetoken.google.com/focused-acolyte-b53bd',
          uid: 'user-123',
        },
        'focused-acolyte-b53bd'
      )
    ).not.toThrow();

    expect(() =>
      assertTokenClaimsForProject(
        {
          aud: 'ibe2ship',
          iss: 'https://securetoken.google.com/focused-acolyte-b53bd',
          uid: 'user-123',
        },
        'focused-acolyte-b53bd'
      )
    ).toThrow(/audience mismatch/i);

    expect(() =>
      assertTokenClaimsForProject(
        {
          aud: 'focused-acolyte-b53bd',
          iss: 'https://securetoken.google.com/ibe2ship',
          uid: 'user-123',
        },
        'focused-acolyte-b53bd'
      )
    ).toThrow(/issuer mismatch/i);
  });

  it('proactively refreshes expiring JWTs and retries once with getIdToken(true) on 401', async () => {
    vi.resetModules();

    const now = Math.floor(Date.now() / 1000);
    const expiringToken = makeUnsignedJwt({ exp: now + 10, aud: 'focused-acolyte-b53bd' });
    const freshToken = makeUnsignedJwt({ exp: now + 3600, aud: 'focused-acolyte-b53bd' });
    const secondFreshToken = makeUnsignedJwt({ exp: now + 7200, aud: 'focused-acolyte-b53bd' });

    const getIdTokenMock = vi
      .fn<((forceRefresh?: boolean) => Promise<string>)>()
      .mockResolvedValueOnce(expiringToken) // initial getIdToken(false) returns near-expiry token
      .mockResolvedValueOnce(freshToken) // proactive getIdToken(true)
      .mockResolvedValueOnce(secondFreshToken); // retry getIdToken(true) after 401

    vi.doMock('firebase/app', () => ({
      initializeApp: vi.fn(() => ({ name: '[DEFAULT]' })),
      getApps: vi.fn(() => []),
      getApp: vi.fn(() => ({ name: '[DEFAULT]' })),
    }));
    vi.doMock('firebase/auth', () => ({
      getAuth: vi.fn(() => ({
        currentUser: {
          uid: 'user-123',
          email: 'producer@studio.test',
          getIdToken: getIdTokenMock,
        },
        authStateReady: vi.fn(async () => undefined),
      })),
      GoogleAuthProvider: vi.fn(),
      signInWithPopup: vi.fn(),
      signOut: vi.fn(),
    }));
    vi.doMock('firebase/firestore', () => ({
      getFirestore: vi.fn(() => ({})),
      collection: vi.fn(),
      doc: vi.fn(),
      getDoc: vi.fn(),
      getDocFromServer: vi.fn(async () => ({ exists: () => false })),
      setDoc: vi.fn(),
      updateDoc: vi.fn(),
      getDocs: vi.fn(),
      deleteDoc: vi.fn(),
      query: vi.fn(),
      where: vi.fn(),
      serverTimestamp: vi.fn(),
      Timestamp: class {},
    }));

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: 'expired' }), { status: 401 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const { CLIENT_FIREBASE_PROJECT_ID, authorizedFetch, isJwtExpiringSoon } = await import(
      '../src/lib/firebase.js'
    );

    expect(CLIENT_FIREBASE_PROJECT_ID).toBe('focused-acolyte-b53bd');
    expect(isJwtExpiringSoon(expiringToken, 60)).toBe(true);
    expect(isJwtExpiringSoon(freshToken, 60)).toBe(false);

    const res = await authorizedFetch('/api/analyze', { method: 'POST', body: '{}' });
    expect(res.status).toBe(200);
    expect(getIdTokenMock).toHaveBeenNthCalledWith(1, false);
    expect(getIdTokenMock).toHaveBeenNthCalledWith(2, true);
    expect(getIdTokenMock).toHaveBeenNthCalledWith(3, true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
