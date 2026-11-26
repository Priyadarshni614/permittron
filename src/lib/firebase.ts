import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  User,
  Auth,
} from 'firebase/auth';
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocFromServer,
  setDoc,
  updateDoc,
  getDocs,
  deleteDoc,
  query,
  where,
  serverTimestamp,
  Timestamp,
  Firestore,
} from 'firebase/firestore';
import firebaseConfigData from '../../firebase-applet-config.json';
import { AnalysisResponse } from '../types.js';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
  };
}

let app: FirebaseApp;
if (getApps().length === 0) {
  app = initializeApp({
    apiKey: firebaseConfigData.apiKey,
    authDomain: firebaseConfigData.authDomain,
    projectId: firebaseConfigData.projectId,
    storageBucket: firebaseConfigData.storageBucket,
    messagingSenderId: firebaseConfigData.messagingSenderId,
    appId: firebaseConfigData.appId,
  });
} else {
  app = getApp();
}

export const CLIENT_FIREBASE_PROJECT_ID: string = firebaseConfigData.projectId;
export const auth: Auth = getAuth(app);
export const db: Firestore = firebaseConfigData.firestoreDatabaseId
  ? getFirestore(app, firebaseConfigData.firestoreDatabaseId)
  : getFirestore(app);
export const googleProvider = new GoogleAuthProvider();

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
    },
  };
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firestore offline check: check network or Firebase project configuration.');
    }
  }
}
void testConnection();

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (
    val &&
    typeof val === 'object' &&
    'toDate' in val &&
    typeof (val as { toDate: unknown }).toDate === 'function'
  ) {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof val === 'string' && val.trim()) {
    return val;
  }
  return new Date().toISOString();
}

function sanitizeFirestoreId(rawId: string, prefix: string): string {
  const cleaned = rawId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);
  return cleaned || `${prefix}-${Date.now()}`;
}

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

/**
 * Checks whether a JWT is missing a valid `exp` claim or expires within `bufferSeconds`.
 */
export function isJwtExpiringSoon(token: string, bufferSeconds = 60): boolean {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return true;
    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const jsonPayload =
      typeof atob === 'function'
        ? atob(padded)
        : Buffer.from(padded, 'base64').toString('utf8');
    const payload = JSON.parse(jsonPayload) as { exp?: unknown };
    if (typeof payload.exp !== 'number') return true;
    const nowSeconds = Math.floor(Date.now() / 1000);
    return payload.exp - nowSeconds <= bufferSeconds;
  } catch {
    return true;
  }
}

/**
 * Returns a fresh Firebase ID token for the current authenticated user, or null if signed out.
 * Awaits `authStateReady()` to avoid race conditions during session hydration and forces a
 * refresh via `getIdToken(true)` if the cached token is missing or expiring within 60 seconds.
 */
export async function getAuthToken(forceRefresh = false): Promise<string | null> {
  if (typeof auth.authStateReady === 'function') {
    await auth.authStateReady();
  }
  const currentUser = auth.currentUser;
  if (!currentUser) return null;
  if (forceRefresh) {
    return currentUser.getIdToken(true);
  }
  const token = await currentUser.getIdToken(false);
  if (!token || isJwtExpiringSoon(token, 60)) {
    return currentUser.getIdToken(true);
  }
  return token;
}

/**
 * Performs an authenticated fetch to protected backend endpoints, attaching
 * a valid Firebase Bearer ID token. Automatically retries once with a forced
 * `getIdToken(true)` refresh if the server responds with HTTP 401.
 */
export async function authorizedFetch(
  input: RequestInfo | URL,
  init: RequestInit = {}
): Promise<Response> {
  const token = await getAuthToken(false);
  if (!token) {
    throw new Error('AUTH_REQUIRED');
  }

  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);

  const response = await fetch(input, { ...init, headers });
  if (response.status === 401) {
    const refreshedToken = await getAuthToken(true);
    if (refreshedToken) {
      headers.set('Authorization', `Bearer ${refreshedToken}`);
      return fetch(input, { ...init, headers });
    }
  }
  return response;
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  try {
    const userDocRef = doc(db, 'users', result.user.uid);
    const existing = await getDoc(userDocRef);
    const baseProfile = {
      email: result.user.email || '',
      displayName: (result.user.displayName || '').slice(0, 150),
      photoURL: (result.user.photoURL || '').slice(0, 2048),
      updatedAt: serverTimestamp(),
    };

    if (existing.exists()) {
      await updateDoc(userDocRef, baseProfile);
    } else {
      await setDoc(userDocRef, {
        ...baseProfile,
        createdAt: serverTimestamp(),
      });
    }
  } catch (err) {
    console.warn('Firestore user profile sync error:', err instanceof Error ? err.message : err);
  }
  return result.user;
}

export async function logOut(): Promise<void> {
  await signOut(auth);
}

export interface SavedProjectRecord {
  id: string;
  userId: string;
  title: string;
  location: string;
  jurisdiction: string;
  analysisData: AnalysisResponse;
  createdAt: string;
  updatedAt: string;
}

export async function saveProjectToFirestore(
  userId: string,
  analysisData: AnalysisResponse
): Promise<string> {
  const projectId = sanitizeFirestoreId(analysisData.id || `perm-${Date.now()}`, 'perm');
  const path = `savedProjects/${projectId}`;
  const docRef = doc(db, 'savedProjects', projectId);

  const locationStr = (
    analysisData.location.formatted_name ||
    analysisData.input.location ||
    'Filming Location'
  )
    .trim()
    .slice(0, 300);
  const titleStr = `${analysisData.input.shootType || 'Film'} - ${locationStr}`.slice(0, 300);
  const jurisdictionStr = (analysisData.jurisdictions[0]?.name || 'Municipal Film Bureau')
    .trim()
    .slice(0, 250);

  const payload = {
    id: projectId,
    userId,
    title: titleStr || 'Saved Film Production',
    location: locationStr || 'Filming Location',
    jurisdiction: jurisdictionStr,
    analysisData: stripUndefinedDeep(analysisData),
    updatedAt: serverTimestamp(),
  };

  try {
    let exists = false;
    try {
      const existing = await getDoc(docRef);
      exists = existing.exists();
    } catch {
      exists = false;
    }

    if (exists) {
      await updateDoc(docRef, payload);
    } else {
      await setDoc(docRef, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
    return projectId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function getUserSavedProjects(userId: string): Promise<SavedProjectRecord[]> {
  try {
    const col = collection(db, 'savedProjects');
    const q = query(col, where('userId', '==', userId));
    const snap = await getDocs(q);
    const projects: SavedProjectRecord[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      projects.push({
        id: String(data.id || docSnap.id),
        userId: String(data.userId || userId),
        title: String(data.title || 'Untitled Project'),
        location: String(data.location || ''),
        jurisdiction: String(data.jurisdiction || ''),
        analysisData: data.analysisData as AnalysisResponse,
        createdAt: toIsoString(data.createdAt),
        updatedAt: toIsoString(data.updatedAt),
      });
    });
    return projects.sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'savedProjects');
  }
}

export async function deleteSavedProjectFromFirestore(projectId: string): Promise<void> {
  const safeId = sanitizeFirestoreId(projectId, 'perm');
  const path = `savedProjects/${safeId}`;
  try {
    const docRef = doc(db, 'savedProjects', safeId);
    await deleteDoc(docRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export interface ChatSessionRecord {
  id: string;
  userId: string;
  title: string;
  modelUsed: string;
  messages: Array<{
    role: 'user' | 'model';
    content: string;
    timestamp: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export async function saveChatSessionToFirestore(
  userId: string,
  session: ChatSessionRecord
): Promise<void> {
  const safeId = sanitizeFirestoreId(session.id, 'chat');
  const path = `chatSessions/${safeId}`;
  const docRef = doc(db, 'chatSessions', safeId);

  const payload = {
    id: safeId,
    userId,
    title: (session.title.trim() || 'Permitting Counsel Chat').slice(0, 250),
    modelUsed: (session.modelUsed.trim() || 'gemini-4-hydrogen').slice(0, 100),
    messages: stripUndefinedDeep(session.messages.slice(-100)),
    updatedAt: serverTimestamp(),
  };

  try {
    let exists = false;
    try {
      const existing = await getDoc(docRef);
      exists = existing.exists();
    } catch {
      exists = false;
    }

    if (exists) {
      await updateDoc(docRef, payload);
    } else {
      await setDoc(docRef, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function getUserChatSessions(userId: string): Promise<ChatSessionRecord[]> {
  try {
    const col = collection(db, 'chatSessions');
    const q = query(col, where('userId', '==', userId));
    const snap = await getDocs(q);
    const sessions: ChatSessionRecord[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      sessions.push({
        id: String(data.id || docSnap.id),
        userId: String(data.userId || userId),
        title: String(data.title || 'Chat Session'),
        modelUsed: String(data.modelUsed || 'gemini-4-hydrogen'),
        messages: Array.isArray(data.messages) ? data.messages : [],
        createdAt: toIsoString(data.createdAt),
        updatedAt: toIsoString(data.updatedAt),
      });
    });
    return sessions.sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'chatSessions');
  }
}
