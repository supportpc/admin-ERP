'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../api/index.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  // Next.js renders on the server first → read the saved login in the browser
  useEffect(() => {
    try { setUser(JSON.parse(localStorage.getItem('nx_user'))); } catch { setUser(null); }
    setReady(true);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('nx_token');
    localStorage.removeItem('nx_user');
    setUser(null);
  }, []);

  // The API client fires this event on any 401 response
  useEffect(() => {
    window.addEventListener('auth:logout', logout);
    return () => window.removeEventListener('auth:logout', logout);
  }, [logout]);

  const login = useCallback(async (email, password) => {
    const { token, user: u } = await api.login(email, password);
    localStorage.setItem('nx_token', token);
    localStorage.setItem('nx_user', JSON.stringify(u));
    setUser(u);
    return u;
  }, []);

  const updateUser = useCallback((u) => {
    localStorage.setItem('nx_user', JSON.stringify(u));
    setUser(u);
  }, []);

  const value = useMemo(() => ({ user, ready, login, logout, updateUser }), [user, ready, login, logout, updateUser]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
