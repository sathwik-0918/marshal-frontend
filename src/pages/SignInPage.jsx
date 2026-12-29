import { SignIn } from '@clerk/clerk-react';
import AuthLayout from '../components/ui/AuthLayout';

export default function SignInPage() {
  return (
    <AuthLayout>
      <SignIn routing="path" path="/sign-in" signUpUrl="/sign-up" fallbackRedirectUrl="/app"
        fallback={<p className="text-sm text-mist">Opening sign in…</p>} />
    </AuthLayout>
  );
}
