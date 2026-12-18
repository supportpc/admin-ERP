'use client';

/**
 * Theme: light / dark / system mode, accent (primary) colour, sidebar style,
 * collapsed sidebar, table density, corner radius. Saved in localStorage.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export const ACCENTS = ['#6366f1', '#2563eb', '#0ea5e9', '#14b8a6', '#16a34a', '#f59e0b', '#f97316', '#ef4444', '#ec4899', '#8b5cf6', '#0f172a'];

const DEFAULTS = { mode: 'light', accent: '#6366f1', sidebar: 'dark', collapsed: false, density: 'comfortable', radius: 12 };
const KEY = 'nx_theme';
const ThemeContext = createContext(null);

const load = () => {
  if (typeof window === 'undefined') return DEFAULTS;
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return DEFAULTS; }
};

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(DEFAULTS);
  const [loaded, setLoaded] = useState(false);
  const [systemDark, setSystemDark] = useState(false);

  // Next.js renders on the server first → read the saved theme in the browser
  useEffect(() => { setThemeState(load()); setSystemDark(window.matchMedia('(prefers-color-scheme: dark)').matches); setLoaded(true); }, []);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const h = (e) => setSystemDark(e.matches);
    mq.addEventListener('change', h);
    return () => mq.removeEventListener('change', h);
  }, []);

  const resolvedMode = theme.mode === 'system' ? (systemDark ? 'dark' : 'light') : theme.mode;

  useEffect(() => {
    if (!loaded) return;
    const root = document.documentElement;
    root.dataset.theme = resolvedMode;
    root.dataset.sidebar = theme.sidebar;
    root.dataset.density = theme.density;
    root.style.setProperty('--primary', theme.accent);
    root.style.setProperty('--radius', `${theme.radius}px`);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme.accent);
    localStorage.setItem(KEY, JSON.stringify(theme));
  }, [theme, resolvedMode, loaded]);

  const setTheme = useCallback((patch) => setThemeState((t) => ({ ...t, ...patch })), []);
  const toggleMode = useCallback(() => setThemeState((t) => ({ ...t, mode: (t.mode === 'system' ? (systemDark ? 'dark' : 'light') : t.mode) === 'dark' ? 'light' : 'dark' })), [systemDark]);
  const resetTheme = useCallback(() => setThemeState(DEFAULTS), []);

  const value = useMemo(() => ({ theme, resolvedMode, setTheme, toggleMode, resetTheme }), [theme, resolvedMode, setTheme, toggleMode, resetTheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
