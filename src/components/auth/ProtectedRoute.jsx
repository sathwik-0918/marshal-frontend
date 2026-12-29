import { useAuth } from '@clerk/clerk-react';
import { Navigate, Outlet } from 'react-router-dom';
import Loader from '../ui/Loader';

/**
 * Wraps protected routes. Nothing behind this renders until Clerk
 * confirms sign-in state — showing a loading state during that check
 * instead of flashing protected content then yanking it away.
 */
export default function ProtectedRoute() {
  const { isLoaded, isSignedIn } = useAuth();

  if (!isLoaded) return <Loader text="Checking your sign-in…" />;

  if (!isSignedIn) {
    return <Navigate to="/sign-in" replace />;
  }

  return <Outlet />;
}