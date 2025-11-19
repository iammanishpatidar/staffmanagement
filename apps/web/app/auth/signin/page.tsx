'use client';

import { useAuthStore } from '@/stores/auth.store';
import { useEffect, useState } from 'react';
import { AlreadyLoggedIn } from './components/already-logged-in';
import { LoginForm } from './components/login-form';

const SignIn = () => {
  const { isAuthenticated, user } = useAuthStore();
  const [isLoginTransition, setIsLoginTransition] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) {
      setIsLoginTransition(false);
    }
  }, [isAuthenticated]);

  if (isAuthenticated && user && !isLoginTransition) {
    return <AlreadyLoggedIn />;
  }

  return <LoginForm onLoginStart={() => setIsLoginTransition(true)} />;
};

export default SignIn;
