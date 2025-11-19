'use client';

import AuthCard from '@/components/auth/auth-card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { RainbowButton } from '@/components/ui/rainbow-button';
import { Separator } from '@/components/ui/separator';
import { Spinner } from '@/components/ui/spinner';
import { useAuthStore } from '@/stores/auth.store';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { FcGoogle } from 'react-icons/fc';
import { MdOutlineErrorOutline } from 'react-icons/md';
import { z } from 'zod';

const formSchema = z.object({
  email: z.email({
    message: 'Please enter a valid email address.',
  }),
  password: z.string().min(8, {
    message: 'Password must be at least 8 characters.',
  }),
  rememberMe: z.boolean().optional(),
});

interface LoginFormProps {
  onLoginStart?: () => void;
}

export function LoginForm({ onLoginStart }: LoginFormProps) {
  const router = useRouter();
  const { login, isLoading } = useAuthStore();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      email: '',
      password: '',
      rememberMe: false,
    },
  });

  // Clear any existing temporary email when component mounts
  useEffect(() => {
    const { clearTempEmailForVerification } = useAuthStore.getState();
    clearTempEmailForVerification();
  }, []);

  const { mutate: loginMutation, isPending } = useMutation({
    mutationFn: ({
      email,
      password,
      rememberMe,
    }: {
      email: string;
      password: string;
      rememberMe?: boolean;
    }) => login(email, password, rememberMe),
    onSuccess: () => {
      router.push('/dashboard');
    },
    onError: (error: any, variables) => {
      console.error('Login failed:', error);

      // Extract error message from API response
      const errorMessage =
        error?.response?.data?.message ||
        error?.message ||
        'Login failed. Please try again.';

      // Check if the error is about email verification
      if (
        errorMessage === 'Please verify your email before logging in' ||
        errorMessage.includes('verify your email') ||
        errorMessage.includes('email verification')
      ) {
        // Store the email for verification and redirect
        const { setTempEmailForVerification } = useAuthStore.getState();
        if (variables?.email) {
          setTempEmailForVerification(variables.email, 'login');
          router.push('/auth/verify-email');
        }
        return;
      }

      // Set the error on the form to trigger FormMessage display
      form.setError('root', {
        type: 'manual',
        message: errorMessage,
      });
    },
  });

  function onSubmit(values: z.infer<typeof formSchema>) {
    onLoginStart?.(); // Signal that login process is starting
    form.clearErrors('root'); // Clear form errors
    loginMutation({
      email: values.email,
      password: values.password,
      rememberMe: values.rememberMe,
    });
  }

  return (
    <AuthCard title='Sign In' description='Smarter prep starts here'>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className='space-y-8'>
          {form.formState.errors.root && (
            <Alert variant='destructive' className='mb-4'>
              <MdOutlineErrorOutline />
              <AlertDescription>{form.formState.errors.root.message}</AlertDescription>
            </Alert>
          )}
          <FormField
            control={form.control}
            name='email'
            render={({ field }) => (
              <FormItem className='mb-4'>
                <FormLabel className='text-[#E4E5E6] text-sm font-normal'>
                  Email
                </FormLabel>
                <FormControl>
                  <Input
                    placeholder='email@gmail.com'
                    {...field}
                    type='email'
                    className='bg-[#ffffff14] rounded-full border-none px-6 py-4 h-max'
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name='password'
            render={({ field }) => (
              <FormItem className='mb-2'>
                <FormLabel className='text-[#E4E5E6] text-sm font-normal'>
                  Password
                </FormLabel>
                <FormControl>
                  <Input
                    placeholder='At least 8 characters'
                    {...field}
                    type='password'
                    className='bg-[#ffffff14] rounded-full border-none px-6 py-4 h-max'
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <div className='flex flex-col gap-4 items-end justify-between'>
            <div className='w-full flex justify-between items-center'>
              <FormField
                control={form.control}
                name='rememberMe'
                render={({ field }) => (
                  <FormItem className='flex flex-row items-center space-x-2 space-y-0'>
                    <FormControl>
                      <Checkbox
                        checked={field.value}
                        onCheckedChange={field.onChange}
                        className='dark:data-[state=checked]:bg-[#9d85ff41] dark:data-[state=checked]:border-[#9d85ff41]'
                      />
                    </FormControl>
                    <FormLabel className='text-xs font-medium text-[#969696] cursor-pointer'>
                      Keep me logged in
                    </FormLabel>
                  </FormItem>
                )}
              />
              <Link
                href='/auth/forgot-password'
                className='w-max h-max text-[#6C75F8] text-xs font-normal hover:no-underline px-0 py-2'
              >
                Forgot Password?
              </Link>
            </div>
            <Button
              type='submit'
              disabled={isPending || isLoading}
              className='w-full rounded-full py-6'
            >
              {isPending || isLoading ? (
                <>
                  <Spinner /> Signing in...
                </>
              ) : (
                'Sign in'
              )}
            </Button>
          </div>
        </form>
      </Form>
      <div className='flex items-center justify-center w-full gap-4 mt-3'>
        <Separator className='flex-1' />
        <p className='text-[#969696] m-0 whitespace-nowrap text-sm'>OR</p>
        <Separator className='flex-1' />
      </div>
      <RainbowButton
        type='button'
        variant='outline'
        className='w-full rounded-full mt-3 px-6 py-4 h-max text-white bg-[#ffffff14]'
      >
        <FcGoogle className='!w-5 !h-5' /> Sign in with Google
      </RainbowButton>
      <span className='text-[#969696] text-xs font-normal text-center w-full inline-block mt-4'>
        New here?
        <Link
          href='/auth/signup'
          className='bg-clip-text text-[#6C75F8] inline-block ml-1'
        >
          Create your account
        </Link>
      </span>
    </AuthCard>
  );
}
