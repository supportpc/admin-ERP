'use client';

// Every page inside (panel) needs login and gets the sidebar + topbar layout.
import Layout from '@/components/layout/Layout.jsx';
import { PageLoader } from '@/components/ui.jsx';
import { useAuth } from '@/context/AuthContext.jsx';
import { Navigate } from '@/lib/router';
import { useMounted } from '@/utils/hooks.js';

export default function PanelLayout({ children }) {
  const { user, ready } = useAuth();
  const mounted = useMounted();
  if (!mounted || !ready) return <PageLoader />;
  if (!user) return <Navigate to="/login" replace />;
  return <Layout>{children}</Layout>;
}
