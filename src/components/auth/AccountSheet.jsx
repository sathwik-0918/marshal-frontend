import { useState } from 'react';
import { Busy } from '../ui/Busy';
import { KeyRound, Laptop, LogOut, MonitorSmartphone, Pencil } from 'lucide-react';
import Sheet from '../ui/Sheet';
import Devices from './Devices';
import { request } from '../../lib/request';
import { signedIn, signOut, useAuth } from '../../lib/auth';

const row = 'flex min-h-12 w-full items-center gap-3 rounded-lg border border-border px-4 text-sm transition hover:border-amber/70 active:scale-[0.98]';
const box = 'min-h-11 w-full rounded-lg border border-border bg-panel-raised px-3 text-sm text-chalk outline-none focus:border-amber';
const send = (path, method, body) => request(`/api/auth/${path}`, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

export default function AccountSheet({ onClose }) {
  const { user } = useAuth();
  const [open, setOpen] = useState('');
  const [form, setForm] = useState({ name: user?.name || '', current: '', password: '' });
  const [message, setMessage] = useState({ ok: true, text: '' });
  const [busy, setBusy] = useState(false);
  const set = (name) => (e) => setForm({ ...form, [name]: e.target.value });
  const toggle = (name) => { setOpen(open === name ? '' : name); setMessage({ ok: true, text: '' }); };
  const run = async (work, done) => {
    setBusy(true);
    try { await work(); setMessage({ ok: true, text: done }); } catch (err) { setMessage({ ok: false, text: err.message }); } finally { setBusy(false); }
  };

  const rename = (e) => {
    e.preventDefault();
    run(async () => signedIn((await send('me', 'PATCH', { name: form.name })).user), 'Name saved.');
  };
  const change = (e) => {
    e.preventDefault();
    run(async () => {
      await send('password', 'POST', { current: form.current, password: form.password });
      setForm((f) => ({ ...f, current: '', password: '' }));
    }, 'Password changed. Other devices have been signed out.');
  };
  const save = <button type="submit" disabled={busy} className="min-h-11 w-full rounded-lg bg-amber text-sm font-semibold text-ink disabled:opacity-60"><Busy on={Boolean(busy)} label="Saving">Save</Busy></button>;

  return (
    <Sheet title="Your account" onClose={onClose}>
      <div className="mb-4 flex items-center gap-3">
        {user?.avatarUrl
          ? <img src={user.avatarUrl} alt="" referrerPolicy="no-referrer" className="h-12 w-12 rounded-full" />
          : <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-amber text-lg font-semibold text-ink">{user?.name?.[0]?.toUpperCase()}</span>}
        <div className="min-w-0">
          <p className="truncate font-medium">{user?.name}</p>
          <p className="truncate text-xs text-mist">{user?.email}</p>
        </div>
      </div>
      <div className="space-y-2">
        <button type="button" className={row} onClick={() => toggle('name')}><Pencil size={18} className="text-amber" /> Change name</button>
        {open === 'name' && (
          <form onSubmit={rename} className="space-y-2">
            <input className={box} value={form.name} onChange={set('name')} maxLength={80} required aria-label="Your name" />
            {save}
          </form>
        )}
        <button type="button" className={row} onClick={() => toggle('password')}><KeyRound size={18} className="text-amber" /> Change password</button>
        {open === 'password' && (user?.hasPassword ? (
          <form onSubmit={change} className="space-y-2">
            <input type="password" className={box} value={form.current} onChange={set('current')} required autoComplete="current-password" placeholder="Current password" aria-label="Current password" />
            <input type="password" className={box} value={form.password} onChange={set('password')} required autoComplete="new-password" placeholder="New password" aria-label="New password" />
            {save}
          </form>
        ) : <p className="text-sm text-mist">You sign in with Google. To add a password, sign out and choose "Forgot password" on the sign-in page.</p>)}
        {message.text && <p role="status" className={`text-sm ${message.ok ? 'text-success' : 'text-critical'}`}>{message.text}</p>}
        <button type="button" className={row} aria-expanded={open === 'devices'} onClick={() => toggle('devices')}><Laptop size={18} className="text-amber" /> Signed-in devices</button>
        {open === 'devices' && <Devices />}
        <button type="button" className={row} onClick={() => signOut().catch((err) => setMessage({ ok: false, text: err.message }))}><LogOut size={18} className="text-amber" /> Sign out</button>
        <button type="button" className={row} onClick={() => window.confirm('Sign out on every phone and computer?') && signOut(true).catch((err) => setMessage({ ok: false, text: err.message }))}>
          <MonitorSmartphone size={18} className="text-amber" /> Sign out everywhere
        </button>
      </div>
    </Sheet>
  );
}
