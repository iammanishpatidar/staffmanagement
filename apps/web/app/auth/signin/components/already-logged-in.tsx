'use client';

import AuthCard from '@/components/auth/auth-card';
import { Button } from '@/components/ui/button';
import { CardContent } from '@/components/ui/card';
import { useAuthStore } from '@/stores/auth.store';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export function AlreadyLoggedIn() {
  const router = useRouter();
  const { user, logout } = useAuthStore();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleGoToDashboard = () => {
    router.push('/dashboard');
  };

  const handleLoginWithAnotherAccount = async () => {
    setIsLoggingOut(true);
    try {
      await logout();
    } catch (error) {
      console.error('Logout failed:', error);
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <AuthCard
      title='Already logged in'
      description='Looks like you are already logged in as:'
    >
      <CardContent className='p-0'>
        <div className='space-y-6'>
          <div className='text-center'>
            <p className='text-[#E4E5E6] text-base mb-2'>
              Looks like you are already logged in as:
            </p>
            <p className='text-[#D1D0EE] text-lg font-medium'>{user?.email}</p>
          </div>

          <div className='space-y-3'>
            <Button
              onClick={handleGoToDashboard}
              className='w-full rounded-full text-base font-normal'
              style={{
                background: 'linear-gradient(180deg, #7B5CFF 0%, #3BB8FF 100%)',
              }}
            >
              Go to Dashboard
            </Button>

            <Button
              onClick={handleLoginWithAnotherAccount}
              disabled={isLoggingOut}
              variant='outline'
              className='w-full rounded-full text-base font-normal bg-transparent border-[#675CFF] text-[#D1D0EE] hover:bg-[#ffffff14]'
            >
              {isLoggingOut ? 'Logging out...' : 'Login with another account'}
            </Button>
          </div>
        </div>
      </CardContent>
    </AuthCard>
  );
}
