import { SignIn } from '@clerk/clerk-react';
import { useLocation } from 'react-router-dom';
import AuthLayout from '../components/ui/AuthLayout';

export default function SignInPage() {
  const from = useLocation().state?.from || '/app'; // back to the page that asked for sign in
  return (
    <AuthLayout>
      <SignIn routing="path" path="/sign-in" signUpUrl="/sign-up" fallbackRedirectUrl={from}
        fallback={<p className="text-sm text-mist">Opening sign in…</p>} />
    </AuthLayout>
  );
}
