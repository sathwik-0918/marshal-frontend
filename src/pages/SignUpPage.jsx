import { SignUp } from '@clerk/clerk-react';
import AuthLayout from '../components/ui/AuthLayout';

export default function SignUpPage() {
  return (
    <AuthLayout>
      <SignUp routing="path" path="/sign-up" signInUrl="/sign-in" fallbackRedirectUrl="/app"
        fallback={<p className="text-sm text-mist">Opening sign up…</p>} />
    </AuthLayout>
  );
}
