import { SignUp } from '@clerk/clerk-react';
import { useLocation } from 'react-router-dom';
import AuthLayout from '../components/ui/AuthLayout';

export default function SignUpPage() {
  const from = useLocation().state?.from || '/app'; // back to the page that asked for sign up
  return (
    <AuthLayout>
      <SignUp routing="path" path="/sign-up" signInUrl="/sign-in" fallbackRedirectUrl={from}
        fallback={<p className="text-sm text-mist">Opening sign up…</p>} />
    </AuthLayout>
  );
}
