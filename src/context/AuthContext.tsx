import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { apiRequest, setAuthToken } from '../api.ts';
import { auth, googleAuthProvider } from '../lib/firebase.ts';
import type { Department, PublicUser } from '../types.ts';

interface AuthContextValue {
  user: PublicUser | null;
  assignedDepartment: Department | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<PublicUser>;
  loginWithGoogle: () => Promise<PublicUser>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [assignedDepartment, setAssignedDepartment] = useState<Department | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshMe = useCallback(async () => {
    try {
      const data = await apiRequest<{
        user: PublicUser;
        assignedDepartment: Department | null;
      }>('/api/auth/me');
      setUser(data.user);
      setAssignedDepartment(data.assignedDepartment);
    } catch {
      setUser(null);
      setAssignedDepartment(null);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        try {
          const idToken = await firebaseUser.getIdToken();
          setAuthToken(idToken);
          const data = await apiRequest<{
            user: PublicUser;
            assignedDepartment: Department | null;
          }>('/api/auth/google', { method: 'POST' });
          setUser(data.user);
          setAssignedDepartment(data.assignedDepartment);
        } catch {
          setAuthToken(null);
          setUser(null);
          setAssignedDepartment(null);
        }
      } else {
        // Check if staff httpOnly cookie session is active
        await refreshMe();
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, [refreshMe]);

  const login = useCallback(async (username: string, password: string) => {
    const data = await apiRequest<{
      user: PublicUser;
      assignedDepartment: Department | null;
      token: string;
    }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    setAuthToken(data.token);
    setUser(data.user);
    setAssignedDepartment(data.assignedDepartment);
    return data.user;
  }, []);

  const loginWithGoogle = useCallback(async () => {
    const credential = await signInWithPopup(auth, googleAuthProvider);
    const idToken = await credential.user.getIdToken();
    setAuthToken(idToken);
    const data = await apiRequest<{
      user: PublicUser;
      assignedDepartment: Department | null;
    }>('/api/auth/google', { method: 'POST' });
    setUser(data.user);
    setAssignedDepartment(data.assignedDepartment);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await signOut(auth);
    } catch {
      // Ignore Firebase signOut error
    }
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignore logout network error
    }
    setAuthToken(null);
    setUser(null);
    setAssignedDepartment(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, assignedDepartment, loading, login, loginWithGoogle, logout, refreshMe }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
