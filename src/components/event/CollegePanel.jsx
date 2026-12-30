import { useEffect, useState } from 'react';
import { BlockCube } from '../ui/Busy';
import { Check, Copy, X } from 'lucide-react';
import Button from '../primitives/Button';
import { useApi } from '../../hooks/useApi';

const card = 'space-y-3 rounded-lg border border-border bg-panel-raised/40 p-4';
const field = 'min-w-0 flex-1 rounded-md border border-border bg-panel-raised px-3 py-2 text-base text-chalk outline-none focus:border-amber sm:text-sm';
const chip = (on) => `min-h-9 rounded-full border px-3 text-xs transition disabled:opacity-40 ${on ? 'border-amber bg-amber text-ink' : 'border-border text-mist hover:border-amber'}`;

export default function CollegePanel({ scheduleId, onClose, onChanged }) {
  const apiFetch = useApi();
  const url = `/api/schedules/${scheduleId}/college`;
  const [data, setData] = useState(null);
  const [email, setEmail] = useState('');
  const [newYears, setNewYears] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');

  const load = async () => setData(await apiFetch(url));

  useEffect(() => {
    load().catch((err) => setError(err.message));
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [scheduleId]); // eslint-disable-line react-hooks/exhaustive-deps

  async function run(work, done = '') {
    setBusy(true);
    setError('');
    setNote('');
    try {
      await work();
      await load();
      setNote(done);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  const send = (path, method, body) => apiFetch(path, { method, body: JSON.stringify(body) });

  const link = data && `${window.location.origin}/events/${scheduleId}${data.visibility === 'public' ? '' : `?code=${data.accessCode}`}`;
  const needsCode = data && data.visibility !== 'public' && !data.accessCode;
  const linkedIds = data?.timetables.filter((t) => t.linked).map((t) => t._id) || [];
  const excluded = data?.shared.filter((s) => !s.on).map((s) => s.key) || [];
  const saveLinks = (ids, notShared) => run(async () => {
    await send(`${url}/links`, 'PUT', { ids, notShared });
    onChanged?.();
  }, 'Saved.');
  const toggle = (list, value) => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

  return (
    <div role="dialog" aria-label="Share and college settings" className="fixed inset-y-0 right-0 z-50 flex w-full flex-col border-l border-border bg-panel shadow-2xl sm:max-w-lg 2xl:max-w-2xl">
      <header className="flex items-center border-b border-border px-4 py-3">
        <h2 className="mr-auto text-sm font-semibold text-chalk">Share and college settings</h2>
        <button type="button" onClick={onClose} aria-label="Close" className="p-2 text-mist hover:text-chalk"><X size={18} /></button>
      </header>
      <div className="flex-1 space-y-4 overflow-y-auto p-4" aria-live="polite">
        {!data && !error && <BlockCube label="Opening settings" />}
        {error && <p role="alert" className="text-sm text-critical">{error}</p>}
        {note && <p className="text-sm text-success">{note}</p>}
        {data && (
          <>
            <section className={card}>
              <h3 className="text-sm font-semibold text-chalk">Link for students</h3>
              <p className="text-xs text-mist">Anyone with this link can view and search the timetable. They cannot change it.</p>
              {needsCode
                ? <Button variant="secondary" size="sm" disabled={busy || !data.isOwner} onClick={() => run(() => send(`${url}/new-code`, 'POST', {}))}>Create the link</Button>
                : (
                  <div className="flex gap-2">
                    <input readOnly value={link} aria-label="Student link" className={field} onFocus={(e) => e.target.select()} />
                    <Button variant="primary" size="sm" onClick={async () => {
                      try { await navigator.clipboard.writeText(link); setNote('Link copied.'); }
                      catch { setError('Select the link and copy it.'); }
                    }}><Copy size={14} />Copy</Button>
                  </div>
                )}
              {data.isOwner && data.visibility !== 'public' && !needsCode && (
                <button type="button" disabled={busy} className="text-xs text-mist underline underline-offset-2 hover:text-critical"
                  onClick={() => window.confirm('The old link will stop working. Make a new one?') && run(() => send(`${url}/new-code`, 'POST', {}), 'New link created.')}>Stop the old link and make a new one</button>
              )}
            </section>

            <section className={card}>
              <h3 className="text-sm font-semibold text-chalk">Year coordinators</h3>
              <p className="text-xs text-mist">A manager with years selected can change only those years. With none selected, they can change everything.</p>
              {data.members.map((m) => (
                <div key={m.userId} className="flex flex-wrap items-center gap-2">
                  <span className="mr-auto min-w-0 truncate text-sm text-chalk" title={m.email}>{m.name || m.email} <span className="text-xs text-mist">· {m.role}</span></span>
                  {m.role === 'manager' && data.years.map((y) => (
                    <button key={y} type="button" aria-pressed={m.years.includes(y)} disabled={busy || !data.isOwner} className={chip(m.years.includes(y))}
                      onClick={() => run(() => send(`${url}/members/${m.userId}`, 'PATCH', { years: toggle(m.years, y) }))}>Year {y}</button>
                  ))}
                </div>
              ))}
              {data.isOwner && (
                <form className="flex flex-wrap items-center gap-2 border-t border-border pt-3" onSubmit={(e) => {
                  e.preventDefault();
                  run(async () => {
                    await send(`/api/schedules/${scheduleId}/members`, 'POST', { email, role: 'manager', years: newYears });
                    setEmail('');
                    setNewYears([]);
                  }, 'Added. If they have not signed in yet, they will appear here once they do, with these years.');
                }}>
                  {data.years.length > 0 && (
                    <div className="flex w-full flex-wrap items-center gap-2">
                      <span className="text-xs text-mist">New coordinator can edit:</span>
                      {data.years.map((y) => (
                        <button key={y} type="button" aria-pressed={newYears.includes(y)} className={chip(newYears.includes(y))}
                          onClick={() => setNewYears(toggle(newYears, y))}>Year {y}</button>
                      ))}
                      {!newYears.length && <span className="text-xs text-warning">everything</span>}
                    </div>
                  )}
                  <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="coordinator@college.edu" aria-label="Coordinator email" className={field} />
                  <Button type="submit" variant="secondary" size="sm" disabled={busy}>Add manager</Button>
                </form>
              )}
            </section>

            <section className={card}>
              <h3 className="text-sm font-semibold text-chalk">Departments that share teachers or labs</h3>
              <p className="text-xs text-mist">Connect them and MARSHAL will not book a shared teacher or lab twice.</p>
              {!data.timetables.length && <p className="text-xs text-mist">You have no other timetables to connect yet.</p>}
              {data.timetables.map((t) => (
                <label key={t._id} className="flex min-h-9 items-center gap-2 text-sm text-chalk">
                  <input type="checkbox" checked={t.linked} disabled={busy || !data.isOwner} onChange={() => saveLinks(toggle(linkedIds, t._id), excluded)} />
                  <span className="min-w-0 break-words">{t.name}</span>
                </label>
              ))}
              {data.through?.length > 0 && (
                <p className="text-xs text-mist">Also counted, because they are connected through these: <span className="text-chalk">{data.through.join(', ')}</span>.</p>
              )}
              {data.shared.length > 0 && (
                <>
                  <p className="text-xs text-mist">These names appear in both. Keep selected only the ones that are really the same person or room.</p>
                  <div className="flex flex-wrap gap-2">
                    {data.shared.map((s) => (
                      <button key={s.key} type="button" aria-pressed={s.on} disabled={busy || !data.isOwner} className={chip(s.on)}
                        onClick={() => saveLinks(linkedIds, toggle(excluded, s.key))}>{s.on && <Check size={12} className="mr-1 inline" />}{s.name}</button>
                    ))}
                  </div>
                </>
              )}
              {data.clashes.length > 0 && (
                <div className="rounded-md border border-warning/50 p-3">
                  <p className="text-xs font-semibold text-warning">Already double-booked</p>
                  {data.clashes.map((c) => <p key={c} className="text-xs text-chalk">{c}</p>)}
                  <p className="mt-1 text-xs text-mist">Use Ask MARSHAL to move one of them.</p>
                </div>
              )}
              {linkedIds.length > 0 && !data.clashes.length && <p className="text-xs text-success">No double-bookings between these departments.</p>}
            </section>
          </>
        )}
      </div>
    </div>
  );
}
