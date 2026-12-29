import { useCallback, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useAuth, useClerk, useUser } from '@clerk/clerk-react';
import { LayoutGrid, Calendar, MessageCircle, User, Plus, LogOut, Settings } from 'lucide-react';
import NotificationBell from '../components/layout/NotificationBell';
import Brand from '../components/ui/Brand';
import Sheet from '../components/ui/Sheet';

const LINKS = [
  { to: '/app', icon: LayoutGrid, label: 'Overview' },
  { to: '/schedules', icon: Calendar, label: 'Schedules' },
];

function Tip({ children }) {
  return <span className="pointer-events-none absolute left-full z-50 ml-2 whitespace-nowrap rounded-sm border border-border bg-panel-raised px-2 py-1 text-xs text-chalk opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100">{children}</span>;
}

function Account({ onClose }) {
  const { user } = useUser();
  const { openUserProfile, signOut } = useClerk();
  const row = 'flex min-h-12 w-full items-center gap-3 rounded-lg border border-border px-4 text-sm transition hover:border-amber/70 active:scale-[0.98]';
  return (
    <Sheet title="Your account" onClose={onClose}>
      <div className="mb-4 flex items-center gap-3">
        {user?.imageUrl && <img src={user.imageUrl} alt="" className="h-12 w-12 rounded-full" />}
        <div className="min-w-0">
          <p className="truncate font-medium">{user?.fullName || 'Signed in'}</p>
          <p className="truncate text-xs text-mist">{user?.primaryEmailAddress?.emailAddress}</p>
        </div>
      </div>
      <div className="space-y-2">
        <button type="button" className={row} onClick={() => { onClose(); openUserProfile(); }}><Settings size={18} className="text-amber" /> Manage account</button>
        <button type="button" className={row} onClick={() => signOut({ redirectUrl: '/' })}><LogOut size={18} className="text-amber" /> Sign out</button>
      </div>
    </Sheet>
  );
}

export default function AppShell({ topBarContent, children, inspector, onChatClick }) {
  const { isSignedIn } = useAuth();
  const [account, setAccount] = useState(false);
  const closeAccount = useCallback(() => setAccount(false), []);

  const rail = 'group relative flex h-11 w-11 items-center justify-center rounded-sm transition hover:bg-panel hover:text-chalk hover:scale-105';
  const railLink = ({ isActive }) => `${rail} ${isActive ? 'bg-panel-raised text-amber shadow-[inset_3px_0_0_var(--color-amber)]' : 'text-mist'}`;
  const tab = ({ isActive }) => `flex min-h-11 min-w-14 flex-col items-center justify-center gap-0.5 text-[11px] ${isActive ? 'text-amber' : 'text-mist'}`;

  return (
    <div className="flex h-dvh bg-ink text-chalk">
      <nav aria-label="Main" className="hidden w-16 flex-col items-center gap-1 border-r border-border py-4 md:flex">
        <Link to={isSignedIn ? '/app' : '/'} className="mb-4 transition hover:rotate-6" aria-label="Home"><Brand /></Link>
        {isSignedIn && (
          <>
            {LINKS.map(({ to, icon: Icon, label }) => (
              <NavLink key={to} to={to} end aria-label={label} className={railLink}><Icon size={20} /><Tip>{label}</Tip></NavLink>
            ))}
            <NavLink to="/schedules/new" aria-label="New schedule" className={railLink}><Plus size={20} /><Tip>New schedule</Tip></NavLink>
          </>
        )}
        <NotificationBell />
        {isSignedIn
          ? <button type="button" aria-label="Account" onClick={() => setAccount(true)} className={`${rail} text-mist`}><User size={20} /><Tip>Account</Tip></button>
          : <Link to="/sign-in" aria-label="Sign in" className={`${rail} text-mist`}><User size={20} /><Tip>Sign in</Tip></Link>}
      </nav>

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-5">
          {topBarContent}
        </header>
        <div className="flex flex-1 overflow-hidden">
          <main className="min-w-0 flex-1 overflow-y-auto p-3 pb-28 sm:p-5 sm:pb-28 md:pb-6">
            {children}
            {/* Below lg the details sit after the content, so search stays on top. */}
            {inspector && <div className="mt-5 lg:hidden">{inspector}</div>}
          </main>
          {inspector && (
            <aside className="hidden w-80 overflow-y-auto border-l border-border p-5 lg:block">
              {inspector}
            </aside>
          )}
        </div>
      </div>

      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 flex items-end justify-around border-t border-border bg-panel pb-[calc(0.4rem+env(safe-area-inset-bottom))] pt-1.5 md:hidden">
        {isSignedIn ? (
          <>
            {LINKS.map(({ to, icon: Icon, label }) => (
              <NavLink key={to} to={to} end className={tab}><Icon size={20} />{label}</NavLink>
            ))}
            <Link to="/schedules/new" aria-label="New schedule" className="btn-glow -mt-6 flex h-14 w-14 items-center justify-center rounded-full border-4 border-ink bg-amber text-ink transition active:scale-90"><Plus size={24} /></Link>
            <NotificationBell label="Alerts" />
            <button type="button" onClick={() => setAccount(true)} className={tab({ isActive: false })}><User size={20} />Account</button>
          </>
        ) : (
          <>
            <NavLink to="/" end className={tab}><Brand size="h-5 w-5" />Home</NavLink>
            <NavLink to="/sign-in" className={tab}><User size={20} />Sign in</NavLink>
          </>
        )}
      </nav>

      {account && <Account onClose={closeAccount} />}

      {onChatClick && (
        <button
          aria-label="Open MARSHAL chat"
          onClick={onChatClick}
          className="halo fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-amber text-ink shadow-lg shadow-amber/40 transition hover:scale-110 active:scale-95 md:bottom-5 md:right-5"
        >
          <MessageCircle size={24} />
        </button>
      )}
    </div>
  );
}
