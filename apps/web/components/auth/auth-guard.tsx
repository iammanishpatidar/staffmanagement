'use client';

import { useAuthStore } from '@/stores/auth.store';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

interface AuthGuardProps {
  children: React.ReactNode;
  publicPaths?: string[];
  redirectTo?: string;
}

export function AuthGuard({
  children,
  publicPaths = [
    '/auth/signin',
    '/auth/signup',
    '/auth/forgot-password',
    '/auth/verify-email',
  ],
  redirectTo = '/auth/signin',
}: AuthGuardProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { isAuthenticated, user } = useAuthStore();
  const [isChecking, setIsChecking] = useState(true);

  const isPublicPath = publicPaths.some((path) => {
    if (path === '/') {
      return pathname === '/';
    }
    return pathname === path || pathname.startsWith(path);
  });

  useEffect(() => {
    // Allow some time for auth state to hydrate
    const timer = setTimeout(() => {
      setIsChecking(false);
    }, 100);

    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (isChecking) return;

    if (isPublicPath) {
      // If user is authenticated and on public path (except signin), redirect to dashboard
      if (isAuthenticated && user && pathname !== '/auth/signin') {
        router.push('/dashboard');
        return;
      }
    } else {
      // If user is not authenticated and on protected path, redirect to signin
      if (!isAuthenticated || !user) {
        router.push(redirectTo);
        return;
      }
    }
  }, [isAuthenticated, user, isChecking, isPublicPath, router, redirectTo, pathname]);

  // If on public path and user is authenticated, don't render children (will redirect)
  // Exception: Allow rendering on signin page for "already logged in" component
  if (isPublicPath && isAuthenticated && user && pathname !== '/auth/signin') {
    return null;
  }

  // If on protected path and user is not authenticated, don't render children (will redirect)
  if (!isPublicPath && (!isAuthenticated || !user)) {
    return null;
  }

  return <>{children}</>;
}
