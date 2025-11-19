'use client';

import AuthCard from '@/components/auth/auth-card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormMessage,
} from '@/components/ui/form';
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSeparator,
  InputOTPSlot,
} from '@/components/ui/input-otp';
import { Spinner } from '@/components/ui/spinner';
import authService from '@/services/auth.service';
import { useAuthStore } from '@/stores/auth.store';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { MdOutlineErrorOutline, MdOutlineMarkEmailRead } from 'react-icons/md';
import { z } from 'zod';

const formSchema = z.object({
  pin: z
    .string()
    .min(6, {
      message: 'PIN must be 6 digits.',
    })
    .regex(/^\d{6}$/, {
      message: 'PIN must be exactly 6 digits.',
    }),
});

const VerifyEmail = () => {
  const router = useRouter();
  const {
    isLoading,
    tempEmailForVerification,
    verificationSource,
    clearTempEmailForVerification,
    isEmailVerificationRequired,
  } = useAuthStore();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      pin: '',
    },
  });

  const { mutate: verifyEmailMutation, isPending } = useMutation({
    mutationFn: ({ email, pin }: { email: string; pin: string }) =>
      authService.verifyEmail(email, pin),
    onSuccess: () => {
      // Clear the temporary email after successful verification
      clearTempEmailForVerification();
      router.push('/auth/signin');
    },
    onError: (error: any) => {
      console.error('Email verification failed:', error);
      // Extract error message from API response
      const errorMessage =
        error?.response?.data?.message ||
        error?.message ||
        'Email verification failed. Please try again.';
      // Set the error on the form to trigger FormMessage display
      form.setError('root', {
        type: 'manual',
        message: errorMessage,
      });
    },
  });

  const { mutate: requestOtpMutation, isPending: isRequestingOtp } = useMutation({
    mutationFn: ({ email }: { email: string }) =>
      authService.requestOtp(email, 'email_verification'),
    onSuccess: () => {
      console.log('OTP requested successfully');
    },
    onError: (error: any) => {
      console.error('Failed to request OTP:', error);
      // Don't show error to user, just log it
      const errorMessage =
        error?.response?.data?.message ||
        error?.message ||
        'Failed to request OTP. Please try again.';
      form.setError('root', {
        type: 'manual',
        message: errorMessage,
      });
    },
  });

  function onSubmit(values: z.infer<typeof formSchema>) {
    if (!tempEmailForVerification) {
      form.setError('root', {
        type: 'manual',
        message: 'No email found for verification. Please try signing up again.',
      });
      return;
    }

    form.clearErrors('root'); // Clear form errors
    verifyEmailMutation({
      email: tempEmailForVerification,
      pin: values.pin,
    });
  }

  // Redirect if no email is available for verification
  useEffect(() => {
    if (!tempEmailForVerification) {
      router.push('/auth/signin');
    }
  }, [tempEmailForVerification, router]);

  // Automatically request OTP when component mounts and email is available
  // Only request OTP if the user came from login flow (not registration)
  useEffect(() => {
    if (
      tempEmailForVerification &&
      isEmailVerificationRequired() &&
      verificationSource === 'login'
    ) {
      requestOtpMutation({ email: tempEmailForVerification });
    }
  }, [
    tempEmailForVerification,
    isEmailVerificationRequired,
    verificationSource,
    requestOtpMutation,
  ]);

  return (
    <AuthCard>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className='space-y-8'>
          {form.formState.errors.root && (
            <Alert variant='destructive' className='mb-4 bg-[#ffffff14] border-none'>
              <MdOutlineErrorOutline />
              <AlertDescription>{form.formState.errors.root.message}</AlertDescription>
            </Alert>
          )}
          <div className='flex flex-col items-center gap-2'>
            <MdOutlineMarkEmailRead className='text-[#6C75F8] w-16 h-16' />
            <h1 className='text-[#E4E5E6] text-2xl font-bold'>Check your inbox</h1>
            <p className='text-[#E4E5E6] text-sm'>
              We&apos;ve sent a 6-digit verification code to your email
            </p>
            <p className='text-[#E4E5E6] text-sm'>
              Please enter the code below to continue.
            </p>
          </div>

          <FormField
            control={form.control}
            name='pin'
            render={({ field }) => (
              <FormItem className='mb-6'>
                <FormControl>
                  <InputOTP
                    maxLength={6}
                    value={field.value}
                    onChange={field.onChange}
                    className='justify-center'
                  >
                    <InputOTPGroup className='gap-2'>
                      {Array.from({ length: 3 }, (_, index) => (
                        <InputOTPSlot
                          key={index}
                          index={index}
                          className='bg-[#ffffff14] border-none w-12 h-12 text-center text-lg tracking-widest focus-visible:ring-0 focus-visible:ring-offset-0'
                        />
                      ))}
                    </InputOTPGroup>
                    <InputOTPSeparator />
                    <InputOTPGroup className='gap-2'>
                      {Array.from({ length: 3 }, (_, index) => (
                        <InputOTPSlot
                          key={index + 3}
                          index={index + 3}
                          className='bg-[#ffffff14] border-none w-12 h-12 text-center text-lg tracking-widest focus-visible:ring-0 focus-visible:ring-offset-0'
                        />
                      ))}
                    </InputOTPGroup>
                  </InputOTP>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <Button
            type='submit'
            disabled={isPending || isLoading}
            className='w-full rounded-full py-6'
          >
            {isPending || isLoading ? (
              <>
                <Spinner /> Verifying email...
              </>
            ) : (
              'Verify email'
            )}
          </Button>

          {verificationSource === 'login' && (
            <div className='flex items-center justify-center gap-2 mb-2'>
              <p className='text-[#969696] text-xs'>Didn&apos;t receive the code?</p>
              <Button
                type='button'
                variant='link'
                size='sm'
                disabled={isRequestingOtp}
                onClick={() => {
                  if (tempEmailForVerification) {
                    requestOtpMutation({ email: tempEmailForVerification });
                  }
                }}
                className='text-[#6C75F8] text-xs px-0'
              >
                {isRequestingOtp ? 'Sending...' : 'Resend OTP'}
              </Button>
            </div>
          )}
          <div className='flex items-center justify-center'>
            <Button
              type='button'
              variant='link'
              size='sm'
              onClick={() => {
                router.push(
                  verificationSource === 'login' ? '/auth/signin' : '/auth/signup',
                );
              }}
              className='text-xs'
            >
              Change email address
            </Button>
          </div>
        </form>
      </Form>
    </AuthCard>
  );
};

export default VerifyEmail;
