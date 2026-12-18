import { Suspense } from 'react';
import Providers from './providers.jsx';
import '@/styles/tailwind.css';

export const metadata = {
  title: 'Nexus Admin · ERP · CRM · CMS',
  description: 'Nexus – ERP, CRM, HRM, Inventory, CMS and Mail admin panel',
  icons: { icon: '/favicon.svg' },
};

export const viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#6366f1' };

// Applies the saved theme before React loads → no white flash in dark mode
const themeScript = `try{var t=JSON.parse(localStorage.getItem('nx_theme')||'{}');var m=t.mode==='system'?(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):(t.mode||'light');var r=document.documentElement;r.dataset.theme=m;if(t.sidebar)r.dataset.sidebar=t.sidebar;if(t.density)r.dataset.density=t.density;if(t.accent)r.style.setProperty('--primary',t.accent);if(t.radius)r.style.setProperty('--radius',t.radius+'px');}catch(e){}`;

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
      </head>
      {/* suppressHydrationWarning: browser extensions (ColorZilla, Grammarly…) add attributes to <body> */}
      <body suppressHydrationWarning>
        <Providers>
          <Suspense fallback={null}>{children}</Suspense>
        </Providers>
      </body>
    </html>
  );
}
