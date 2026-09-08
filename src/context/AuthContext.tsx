import React, { createContext, useContext, useEffect, useState } from 'react';
import { User, onAuthStateChanged } from 'firebase/auth';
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
  signIn: () => Promise<void>;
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

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setLoading(false);
      if (currentUser) {
        try {
          const list = await getUserSavedProjects(currentUser.uid);
          setSavedProjects(list);
        } catch (err) {
          console.warn('Failed to load saved projects:', err);
        }
      } else {
        setSavedProjects([]);
      }
    });

    return () => unsubscribe();
  }, []);

  const refreshSavedProjects = async () => {
    if (!user) return;
    try {
      const list = await getUserSavedProjects(user.uid);
      setSavedProjects(list);
    } catch (err) {
      console.warn('Failed to refresh saved projects:', err);
    }
  };

  const signIn = async () => {
    try {
      const u = await signInWithGoogle();
      setUser(u);
      const list = await getUserSavedProjects(u.uid);
      setSavedProjects(list);
    } catch (err) {
      console.warn('Sign-in notice:', err);
      throw err;
    }
  };

  const handleSignOut = async () => {
    await logOut();
    setUser(null);
    setSavedProjects([]);
  };

  const saveCurrentProject = async (analysis: AnalysisResponse): Promise<string | null> => {
    if (!user) {
      // Trigger sign in first if not authenticated
      await signIn();
    }
    const currentUserId = auth.currentUser?.uid;
    if (!currentUserId) return null;

    const id = await saveProjectToFirestore(currentUserId, analysis);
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
