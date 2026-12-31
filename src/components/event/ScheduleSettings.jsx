import { useState } from 'react';
import { Globe, Lock, Trash2 } from 'lucide-react';
import Sheet from '../ui/Sheet';
import { Busy } from '../ui/Busy';
import { useApi } from '../../hooks/useApi';

const CHOICES = [
  { value: 'private', icon: Lock, title: 'Private', text: 'Only you and the people you add.' },
  { value: 'public', icon: Globe, title: 'Public', text: 'Everyone on MARSHAL can find and view it, with teacher names.' },
];

// For the owner: who can see the timetable, and deleting it.
export default function ScheduleSettings({ schedule, onClose, onChanged, onDeleted }) {
  const apiFetch = useApi();
  const [visibility, setVisibility] = useState(schedule.visibility || 'private');
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  async function run(what, work) {
    setBusy(what);
    setError('');
    try {
      await work();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy('');
    }
  }
  const choose = (value) => value !== visibility && run(value, async () => {
    const saved = await apiFetch(`/api/schedules/${schedule._id}`, { method: 'PATCH', body: JSON.stringify({ visibility: value }) });
    setVisibility(saved.visibility);
    onChanged?.(saved);
  });
  const remove = () => run('delete', async () => {
    await apiFetch(`/api/schedules/${schedule._id}`, { method: 'DELETE' });
    onDeleted();
  });

  return (
    <Sheet title="Timetable settings" onClose={onClose}>
      <p className="mb-4 break-words text-sm font-semibold">{schedule.name}</p>
      <p className="mb-2 text-xs text-mist">Who can see it</p>
      <div className="space-y-2">
        {CHOICES.map(({ value, icon: Icon, title, text }) => (
          <button key={value} type="button" disabled={Boolean(busy)} aria-pressed={visibility === value} onClick={() => choose(value)}
            className={`flex w-full items-center gap-3 rounded-lg border p-3 text-left transition active:scale-[0.98] disabled:opacity-60 ${visibility === value ? 'border-amber bg-amber/10' : 'border-border hover:border-amber/50'}`}>
            <Icon size={18} className="shrink-0 text-amber" />
            <span className="min-w-0"><span className="block text-sm">{title}{busy === value && ' · saving'}</span><span className="block text-xs text-mist">{text}</span></span>
          </button>
        ))}
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-critical">{error}</p>}
      <div className="mt-6 border-t border-border pt-4">
        {sure ? (
          <div className="rise space-y-3 rounded-lg border border-critical/50 bg-critical/10 p-3">
            <p className="text-sm">This removes the timetable, its classes, people and history for everyone. It cannot be undone.</p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" disabled={Boolean(busy)} onClick={() => setSure(false)} className="min-h-11 rounded-lg border border-border text-sm hover:border-amber disabled:opacity-60">Keep it</button>
              <button type="button" disabled={Boolean(busy)} onClick={remove} className="min-h-11 rounded-lg bg-critical text-sm font-semibold text-white disabled:opacity-60"><Busy on={busy === 'delete'} label="Deleting">Delete forever</Busy></button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => setSure(true)} className="flex min-h-12 w-full items-center gap-3 rounded-lg border border-border px-4 text-sm text-critical transition hover:border-critical active:scale-[0.98]">
            <Trash2 size={18} /> Delete this timetable
          </button>
        )}
      </div>
    </Sheet>
  );
}
