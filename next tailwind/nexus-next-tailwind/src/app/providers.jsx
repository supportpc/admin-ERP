'use client';

import { ThemeProvider } from '@/context/ThemeContext.jsx';
import { ToastProvider } from '@/context/ToastContext.jsx';
import { AuthProvider } from '@/context/AuthContext.jsx';

export default function Providers({ children }) {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>{children}</AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
