'use client';

/**
 * Small adapter so the shared components can use the same router API
 * (Link, NavLink, useNavigate, useParams, useSearchParams, Navigate…)
 * on top of Next.js App Router (next/link + next/navigation).
 */
import { useCallback, useEffect, useMemo } from 'react';
import NextLink from 'next/link';
import {
  useParams as useNextParams, usePathname, useRouter, useSearchParams as useNextSearchParams,
} from 'next/navigation';

export function Link({ to, href, ...props }) {
  return <NextLink href={to ?? href} {...props} />;
}

/** Like react-router NavLink: className can be a function ({ isActive }) => string */
export function NavLink({ to, end, className, children, ...props }) {
  const pathname = usePathname() || '/';
  const isActive = end || to === '/' ? pathname === to : pathname === to || pathname.startsWith(`${to}/`);
  const cls = typeof className === 'function' ? className({ isActive }) : className;
  return <NextLink href={to} className={cls} aria-current={isActive ? 'page' : undefined} {...props}>{children}</NextLink>;
}

/** navigate('/path') · navigate('/path', { replace: true }) · navigate(-1) */
export function useNavigate() {
  const router = useRouter();
  return useCallback((to, opts = {}) => {
    if (typeof to === 'number') return router.back();
    return opts.replace ? router.replace(to) : router.push(to);
  }, [router]);
}

export function Navigate({ to, replace }) {
  const router = useRouter();
  useEffect(() => { replace ? router.replace(to) : router.push(to); }, [router, to, replace]);
  return null;
}

export function useParams() {
  return useNextParams() || {};
}

export function useLocation() {
  return { pathname: usePathname() || '/', state: null };
}

/** Returns [params, setParams] like react-router. setParams accepts URLSearchParams or a plain object. */
export function useSearchParams() {
  const sp = useNextSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const key = sp?.toString() || '';
  const params = useMemo(() => new URLSearchParams(key), [key]);
  const setParams = useCallback((next, opts = {}) => {
    const qs = (next instanceof URLSearchParams ? next : new URLSearchParams(next)).toString();
    const url = qs ? `${pathname}?${qs}` : pathname;
    opts.replace ? router.replace(url, { scroll: false }) : router.push(url, { scroll: false });
  }, [router, pathname]);
  return [params, setParams];
}
