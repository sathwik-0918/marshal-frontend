import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../lib/auth';
import Loader from '../ui/Loader';

// Nothing behind this renders until we know who is signed in.
export default function ProtectedRoute() {
  const { isLoaded, isSignedIn } = useAuth();
  const { pathname, search } = useLocation();

  if (!isLoaded) return <Loader text="Checking your sign-in…" />;
  // Remember where they were going, to return there after signing in.
  if (!isSignedIn) return <Navigate to="/sign-in" replace state={{ from: pathname + search }} />;
  return <Outlet />;
}
