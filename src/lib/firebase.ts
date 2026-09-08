import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  User,
  Auth,
} from 'firebase/auth';
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  getDocs,
  deleteDoc,
  query,
  where,
  orderBy,
  Firestore,
} from 'firebase/firestore';
import firebaseConfigData from '../../firebase-applet-config.json';
import { AnalysisResponse } from '../types.js';

// Initialize Firebase App singleton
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

export const auth: Auth = getAuth(app);
export const db: Firestore = getFirestore(
  app,
  firebaseConfigData.firestoreDatabaseId || undefined
);
export const googleProvider = new GoogleAuthProvider();

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  // Store or update user in users collection
  try {
    const userDocRef = doc(db, 'users', result.user.uid);
    await setDoc(
      userDocRef,
      {
        email: result.user.email || '',
        displayName: result.user.displayName || '',
        photoURL: result.user.photoURL || '',
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch (err) {
    console.warn('Firestore user profile sync error:', err);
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
  const projectId = analysisData.id || `perm-${Date.now()}`;
  const docRef = doc(db, 'savedProjects', projectId);
  const now = new Date().toISOString();

  const record: SavedProjectRecord = {
    id: projectId,
    userId,
    title: `${analysisData.input.shootType} - ${analysisData.location.formatted_name || analysisData.input.location}`,
    location: analysisData.location.formatted_name || analysisData.input.location,
    jurisdiction: analysisData.jurisdictions[0]?.name || 'Municipal Film Bureau',
    analysisData,
    createdAt: analysisData.timestamp || now,
    updatedAt: now,
  };

  await setDoc(docRef, record);
  return projectId;
}

export async function getUserSavedProjects(userId: string): Promise<SavedProjectRecord[]> {
  const col = collection(db, 'savedProjects');
  const q = query(col, where('userId', '==', userId));
  const snap = await getDocs(q);
  const projects: SavedProjectRecord[] = [];
  snap.forEach((docSnap) => {
    projects.push(docSnap.data() as SavedProjectRecord);
  });
  // Sort descending by updatedAt
  return projects.sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

export async function deleteSavedProjectFromFirestore(projectId: string): Promise<void> {
  const docRef = doc(db, 'savedProjects', projectId);
  await deleteDoc(docRef);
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
  const docRef = doc(db, 'chatSessions', session.id);
  await setDoc(docRef, { ...session, userId, updatedAt: new Date().toISOString() }, { merge: true });
}

export async function getUserChatSessions(userId: string): Promise<ChatSessionRecord[]> {
  const col = collection(db, 'chatSessions');
  const q = query(col, where('userId', '==', userId));
  const snap = await getDocs(q);
  const sessions: ChatSessionRecord[] = [];
  snap.forEach((docSnap) => {
    sessions.push(docSnap.data() as ChatSessionRecord);
  });
  return sessions.sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}
