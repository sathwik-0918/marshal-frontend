import { useEffect } from 'react';
import { useAuth } from '@clerk/clerk-react';
import { fromClerk } from '../../lib/auth';

// Tells the app what Clerk knows.
export default function ClerkBridge() {
  const { isLoaded, isSignedIn } = useAuth();
  useEffect(() => { if (isLoaded) fromClerk(Boolean(isSignedIn)); }, [isLoaded, isSignedIn]);
  return null;
}
