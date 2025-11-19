'use client';

import AppLayout from '@/components/AppLayout';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import LightRays from './bg/light-rays';

interface LayoutWrapperProps {
  children: React.ReactNode;
  publicPaths?: string[];
}

// Unified Auth Layout Component (integrated)
function AuthLayoutContent({ children }: { children: React.ReactNode }) {
  return (
    <div className='relative h-screen w-screen overflow-hidden bg-[#070c13]'>
      <LightRays
        raysOrigin='left'
        raysColor='#343bf9'
        raysSpeed={1}
        lightSpread={0.5}
        rayLength={1.9}
        followMouse={true}
        mouseInfluence={1}
        noiseAmount={0}
        distortion={0}
        className='absolute inset-0 w-full h-full z-0'
        fadeDistance={2}
        saturation={1}
      />

      <div className='absolute top-4 left-4 flex items-center gap-2 z-10'>
        <div className='flex items-center justify-center w-[34px] h-[34px] rounded-lg bg-[#ffffff33]'>
          <Image
            src='/assets/logos/brand-logo.svg'
            alt='NxtEdgeAI'
            width={15}
            height={15}
          />
        </div>
        <span className='text-[22px] font-bold'>NxtEdgeAI</span>
      </div>

      <div className='absolute inset-0 flex items-center justify-center z-20'>
        <div className='relative z-30'>{children}</div>
      </div>
    </div>
  );
}

export function LayoutWrapper({
  children,
  publicPaths = [
    '/',
    '/auth/signin',
    '/auth/signup',
    '/auth/forgot-password',
    '/auth/verify-email',
  ],
}: LayoutWrapperProps) {
  const pathname = usePathname();

  const isPublicPath = publicPaths.some((path) => {
    if (path === '/') {
      return pathname === '/';
    }
    return pathname === path || pathname.startsWith(path);
  });

  // For auth/public pages, render with AuthLayout
  if (isPublicPath) {
    return <AuthLayoutContent>{children}</AuthLayoutContent>;
  }

  // For authenticated/protected pages, render with AppLayout (sidebar + header)
  return <AppLayout>{children}</AppLayout>;
}
