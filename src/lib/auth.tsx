'use client';

import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';
import {
  login as apiLogin,
  clearSession,
  isTokenExpired,
  SESSION_EXPIRED_EVENT,
  TOKEN_KEY,
  USER_KEY,
} from './api';

export interface User {
  id: number;
  name: string;
  surname: string;
  email: string;
  photo: string;
  sous_sections: Array<{ id: number; nom: string }>;
  is_admin: boolean;
  admin_rights: string[];
}

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  loading: boolean;
  sessionExpired: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  isAuthenticated: false,
  loading: true,
  sessionExpired: false,
  login: async () => {},
  logout: () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionExpired, setSessionExpired] = useState(false);

  useEffect(() => {
    const storedUser = localStorage.getItem(USER_KEY);
    const storedToken = localStorage.getItem(TOKEN_KEY);
    if (storedToken && isTokenExpired(storedToken)) {
      clearSession();
      setSessionExpired(true);
    } else if (storedUser && storedToken) {
      try {
        setUser(JSON.parse(storedUser));
      } catch {
        clearSession();
      }
    }
    setLoading(false);
  }, []);

  // Session refusee en cours d'utilisation : on garde l'utilisateur en memoire
  // pour ne pas quitter la page et perdre un texte non enregistre. AppShell
  // affiche un bandeau, retire des qu'un autre onglet s'est reconnecte.
  useEffect(() => {
    const onExpired = () => setSessionExpired(true);
    const onStorage = (e: StorageEvent) => {
      if (e.key === TOKEN_KEY && e.newValue) setSessionExpired(false);
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const response = await apiLogin(email, password);
    // Fusionner user + sous_sections + admin_rights
    const userData: User = {
      ...response.user,
      sous_sections: response.sous_sections || [],
      is_admin: !!response.admin_rights,
      admin_rights: response.admin_rights
        ? Object.keys(response.admin_rights).filter((k) => response.admin_rights[k])
        : [],
    };
    localStorage.setItem(TOKEN_KEY, response.token);
    localStorage.setItem(USER_KEY, JSON.stringify(userData));
    setSessionExpired(false);
    setUser(userData);
  }, []);

  const logout = useCallback(() => {
    clearSession();
    setSessionExpired(false);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{
      user,
      isAuthenticated: !!user,
      loading,
      sessionExpired,
      login,
      logout,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
