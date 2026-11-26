import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { User, onIdTokenChanged } from 'firebase/auth';
import {
  auth,
  signInWithGoogle,
  logOut,
  getUserSavedProjects,
  saveProjectToFirestore,
  deleteSavedProjectFromFirestore,
  SavedProjectRecord,
} from '../lib/firebase.js';
import { AnalysisResponse } from '../types.js';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  signIn: () => Promise<User>;
  ensureSignedIn: () => Promise<User>;
  signOut: () => Promise<void>;
  savedProjects: SavedProjectRecord[];
  refreshSavedProjects: () => Promise<void>;
  saveCurrentProject: (analysis: AnalysisResponse) => Promise<string | null>;
  deleteProject: (projectId: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [savedProjects, setSavedProjects] = useState<SavedProjectRecord[]>([]);
  const loadedUidRef = useRef<string | null>(null);

  useEffect(() => {
    const unsubscribe = onIdTokenChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setLoading(false);
      if (currentUser) {
        if (loadedUidRef.current !== currentUser.uid) {
          loadedUidRef.current = currentUser.uid;
          try {
            const list = await getUserSavedProjects(currentUser.uid);
            setSavedProjects(list);
          } catch (err) {
            console.warn('Failed to load saved projects:', err);
          }
        }
      } else {
        loadedUidRef.current = null;
        setSavedProjects([]);
      }
    });

    return () => unsubscribe();
  }, []);

  const refreshSavedProjects = async () => {
    if (typeof auth.authStateReady === 'function') {
      await auth.authStateReady();
    }
    const current = auth.currentUser;
    if (!current) return;
    try {
      const list = await getUserSavedProjects(current.uid);
      setSavedProjects(list);
    } catch (err) {
      console.warn('Failed to refresh saved projects:', err);
    }
  };

  const signIn = async (): Promise<User> => {
    const u = await signInWithGoogle();
    setUser(u);
    loadedUidRef.current = u.uid;
    try {
      const list = await getUserSavedProjects(u.uid);
      setSavedProjects(list);
    } catch (err) {
      console.warn('Failed to load saved projects after sign-in:', err);
    }
    return u;
  };

  const ensureSignedIn = async (): Promise<User> => {
    if (typeof auth.authStateReady === 'function') {
      await auth.authStateReady();
    }
    if (auth.currentUser) {
      return auth.currentUser;
    }
    return signIn();
  };

  const handleSignOut = async () => {
    await logOut();
    setUser(null);
    setSavedProjects([]);
  };

  const saveCurrentProject = async (analysis: AnalysisResponse): Promise<string | null> => {
    const activeUser = await ensureSignedIn();
    const id = await saveProjectToFirestore(activeUser.uid, analysis);
    await refreshSavedProjects();
    return id;
  };

  const deleteProject = async (projectId: string) => {
    await deleteSavedProjectFromFirestore(projectId);
    setSavedProjects((prev) => prev.filter((p) => p.id !== projectId));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        signIn,
        ensureSignedIn,
        signOut: handleSignOut,
        savedProjects,
        refreshSavedProjects,
        saveCurrentProject,
        deleteProject,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
