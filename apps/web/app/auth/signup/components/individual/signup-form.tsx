'use client';

import AuthCard from '@/components/auth/auth-card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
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
import authService from '@/services/auth.service';
import { useAuthStore } from '@/stores/auth.store';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { FcGoogle } from 'react-icons/fc';
import { MdOutlineErrorOutline } from 'react-icons/md';
import { z } from 'zod';

const formSchema = z.object({
  firstname: z.string().min(1, {
    message: 'First name is required.',
  }),
  lastname: z.string().min(1, {
    message: 'Last name is required.',
  }),
  email: z.email({
    message: 'Please enter a valid email address.',
  }),
  password: z.string().min(8, {
    message: 'Password must be at least 8 characters.',
  }),
  rememberMe: z.boolean().optional(),
});

const IndividualSignupForm = () => {
  const router = useRouter();
  const { isLoading } = useAuthStore();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      firstname: '',
      lastname: '',
      email: '',
      password: '',
      rememberMe: false,
    },
  });

  const { mutate: registerMutation, isPending } = useMutation({
    mutationFn: ({
      email,
      password,
      firstname,
      lastname,
    }: {
      email: string;
      password: string;
      firstname: string;
      lastname: string;
    }) => authService.register(email, password, firstname, lastname),
    onSuccess: (_data, variables) => {
      // Store the email for verification
      const { setTempEmailForVerification } = useAuthStore.getState();
      setTempEmailForVerification(variables.email, 'registration');
      router.push('/auth/verify-email');
    },
    onError: (error: any) => {
      console.error('Register failed:', error);
      // Extract error message from API response
      const errorMessage =
        error?.response?.data?.message ||
        error?.message ||
        'Registration failed. Please try again.';
      // Set the error on the form to trigger FormMessage display
      form.setError('root', {
        type: 'manual',
        message: errorMessage,
      });
    },
  });

  function onSubmit(values: z.infer<typeof formSchema>) {
    form.clearErrors('root'); // Clear form errors
    registerMutation({
      email: values.email,
      password: values.password,
      firstname: values.firstname,
      lastname: values.lastname,
    });
  }

  return (
    <AuthCard title='Create an account'>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className='space-y-8'>
          {form.formState.errors.root && (
            <Alert variant='destructive' className='mb-4'>
              <MdOutlineErrorOutline />
              <AlertDescription>{form.formState.errors.root.message}</AlertDescription>
            </Alert>
          )}
          <div className='flex gap-2 mb-0'>
            <FormField
              control={form.control}
              name='firstname'
              render={({ field }) => (
                <FormItem className='mb-4'>
                  <FormLabel className='text-[#E4E5E6] text-sm font-normal'>
                    First Name
                  </FormLabel>
                  <FormControl>
                    <Input
                      placeholder='First Name'
                      {...field}
                      type='text'
                      className='bg-[#ffffff14] rounded-full border-none px-6 py-4 h-max'
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name='lastname'
              render={({ field }) => (
                <FormItem className='mb-4'>
                  <FormLabel className='text-[#E4E5E6] text-sm font-normal'>
                    Last Name
                  </FormLabel>
                  <FormControl>
                    <Input
                      placeholder='Last Name'
                      {...field}
                      type='text'
                      className='bg-[#ffffff14] rounded-full border-none px-6 py-4 h-max'
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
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
              <FormItem className='mb-6'>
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
          <Button
            type='submit'
            disabled={isPending || isLoading}
            className='w-full rounded-full py-6'
          >
            {isPending || isLoading ? (
              <>
                <Spinner /> Creating account...
              </>
            ) : (
              'Create account'
            )}
          </Button>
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
        <FcGoogle className='!w-5 !h-5' /> Sign up with Google
      </RainbowButton>
      <span className='text-[#969696] text-xs font-normal text-center w-full inline-block mt-4'>
        Already have an account?
        <Link
          href='/auth/signin'
          className='bg-clip-text text-[#6C75F8] inline-block ml-1'
        >
          Sign in
        </Link>
      </span>
    </AuthCard>
  );
};

export default IndividualSignupForm;
