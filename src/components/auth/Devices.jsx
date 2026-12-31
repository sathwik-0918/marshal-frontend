import { useCallback, useEffect, useState } from 'react';
import { Monitor, Smartphone } from 'lucide-react';
import { InlineCube } from '../ui/Busy';
import { request } from '../../lib/request';
import { expired } from '../../lib/auth';
import { deviceOf } from '../../utils/device';

const when = (date) => {
  const minutes = Math.round((Date.now() - new Date(date).getTime()) / 60000);
  if (minutes < 90) return 'active recently';
  if (minutes < 36 * 60) return `active ${Math.round(minutes / 60)} hours ago`;
  return `last active ${new Date(date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}`;
};

// Every phone and computer signed in to this account, each with its own way out.
export default function Devices() {
  const [list, setList] = useState(null);
  const [error, setError] = useState('');
  const [leaving, setLeaving] = useState('');

  const load = useCallback(() => request('/api/auth/sessions')
    .then((data) => { setList(data.sessions); setError(''); })
    .catch((err) => (err.status === 401 ? expired() : setError(err.message))), []);
  useEffect(() => { load(); }, [load]);

  async function remove(item) {
    const name = deviceOf(item.agent).name;
    if (!window.confirm(item.current ? 'Sign out on this device?' : `Sign out "${name}"?`)) return;
    setLeaving(item.id);
    try {
      await request(`/api/auth/sessions/${item.id}`, { method: 'DELETE' });
      if (item.current) { expired(); window.location.assign('/'); return; }
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setLeaving('');
    }
  }

  return (
    <div className="space-y-2">
      {error && <p role="alert" className="text-sm text-critical">{error} <button type="button" onClick={load} className="min-h-8 underline">Try again</button></p>}
      {!list && !error && <p className="flex justify-center py-3"><InlineCube label="Looking for your devices" /></p>}
      {list?.map((item) => {
        const { name, phone } = deviceOf(item.agent);
        const Icon = phone ? Smartphone : Monitor;
        return (
          <div key={item.id} className="rise flex items-center gap-3 rounded-lg border border-border bg-panel-raised px-3 py-2">
            <Icon size={20} className="shrink-0 text-amber" />
            <div className="min-w-0 flex-1">
              <p className="break-words text-sm">{name}</p>
              <p className="text-xs text-mist">{item.current ? <span className="text-success">This device</span> : when(item.lastSeenAt)} · signed in {new Date(item.signedInAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</p>
            </div>
            <button type="button" disabled={Boolean(leaving)} onClick={() => remove(item)} className="min-h-10 shrink-0 rounded-md border border-border px-3 text-xs hover:border-critical hover:text-critical disabled:opacity-60">
              {leaving === item.id ? 'Signing out' : 'Sign out'}
            </button>
          </div>
        );
      })}
    </div>
  );
}
