import { useClerk } from '@clerk/clerk-react';
import { LogOut, UserCog } from 'lucide-react';
import Sheet from '../ui/Sheet';
import { signOut, useAuth } from '../../lib/auth';

const row = 'flex min-h-12 w-full items-center gap-3 rounded-lg border border-border px-4 text-sm transition hover:border-amber/70 active:scale-[0.98]';

// Full version: name, password and signed-in devices are managed by Clerk.
export default function AccountSheet({ onClose }) {
  const { user } = useAuth();
  const clerk = useClerk();
  return (
    <Sheet title="Your account" onClose={onClose}>
      <p className="truncate text-sm font-semibold">{user?.name}</p>
      <p className="mb-4 truncate text-xs text-mist">{user?.email}</p>
      <div className="space-y-2">
        <button type="button" className={row} onClick={() => { onClose(); clerk.openUserProfile(); }}><UserCog size={18} className="text-amber" /> Manage account and devices</button>
        <button type="button" className={row} onClick={() => signOut()}><LogOut size={18} className="text-amber" /> Sign out</button>
      </div>
    </Sheet>
  );
}
