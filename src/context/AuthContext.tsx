import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, setStoredToken } from '../lib/api';
import type { UserProfile } from '../types';

interface AuthContextValue {
  userData: UserProfile | null;
  loadingAuth: boolean;
  setUserData: React.Dispatch<React.SetStateAction<UserProfile | null>>;
  refreshUser: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<UserProfile>;
  registerWithEmail: (name: string, email: string, password: string) => Promise<UserProfile>;
  loginDemo: () => Promise<UserProfile>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [userData, setUserData] = useState<UserProfile | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const res = await api.get<UserProfile>('/api/user/current-user');
      setUserData(res.data);
    } catch {
      setUserData(null);
    } finally {
      setLoadingAuth(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const loginWithEmail = useCallback(async (email: string, password: string) => {
    const res = await api.post<{ user: UserProfile; token: string }>('/api/auth/login', {
      email,
      password,
    });
    setStoredToken(res.data.token);
    setUserData(res.data.user);
    return res.data.user;
  }, []);

  const registerWithEmail = useCallback(async (name: string, email: string, password: string) => {
    const res = await api.post<{ user: UserProfile; token: string }>('/api/auth/register', {
      name,
      email,
      password,
    });
    setStoredToken(res.data.token);
    setUserData(res.data.user);
    return res.data.user;
  }, []);

  const loginDemo = useCallback(async () => {
    const res = await api.post<{ user: UserProfile; token: string }>('/api/auth/demo');
    setStoredToken(res.data.token);
    setUserData(res.data.user);
    return res.data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.get('/api/auth/logout');
    } catch {
      // Proceed with local sign-out even if request fails
    }
    setStoredToken(null);
    setUserData(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        userData,
        loadingAuth,
        setUserData,
        refreshUser,
        loginWithEmail,
        registerWithEmail,
        loginDemo,
        logout,
      }}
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
