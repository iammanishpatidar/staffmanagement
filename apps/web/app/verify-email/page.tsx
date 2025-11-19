import { redirect } from 'next/navigation';

export default function VerifyEmailRedirect() {
  redirect('/auth/verify-email');
}
