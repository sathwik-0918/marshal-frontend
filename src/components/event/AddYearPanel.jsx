import { useState } from 'react';
import { X, Trash2 } from 'lucide-react';
import GenerateTimetablePanel from './GenerateTimetablePanel';
import { useApi } from '../../hooks/useApi';

const NAMES = { 1: '1st year', 2: '2nd year', 3: '3rd year', 4: '4th year' };
const field = 'min-h-11 rounded-sm border border-border bg-panel-raised px-3 text-sm text-chalk';

export default function AddYearPanel({ scheduleId, entries, isOwner, onClose, onChanged }) {
  const apiFetch = useApi();
  const used = [...new Set(entries.flatMap((e) => e.metadata || []).map((m) => /^\s*section\s*:\s*([1-4])-/i.exec(m)?.[1]).filter(Boolean))].sort();
  const [current, setCurrent] = useState('');
  const [year, setYear] = useState('');
  const [error, setError] = useState('');
  const ready = year && !used.includes(year) && (used.length || (current && current !== year));

  const remove = (y) => window.confirm(`Remove all ${NAMES[y]} classes?`)
    && apiFetch(`/api/schedules/${scheduleId}/years/${y}`, { method: 'DELETE' }).then(onChanged).catch((e) => setError(e.message));
  const pick = (label, value, set, skip) => (
    <label className="flex flex-col gap-1 text-xs text-mist">{label}
      <select value={value} onChange={(e) => set(e.target.value)} className={field}>
        <option value="">Choose</option>
        {Object.keys(NAMES).filter((y) => !skip.includes(y)).map((y) => <option key={y} value={y}>{NAMES[y]}</option>)}
      </select>
    </label>
  );

  return (
    <div role="dialog" aria-label="Add a year" className="fixed inset-0 z-50 overflow-y-auto bg-ink p-3 sm:p-6">
      <div className="mx-auto max-w-5xl space-y-4">
        <header className="flex items-center gap-2">
          <h2 className="mr-auto text-lg font-semibold text-chalk">Add a year</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="p-2 text-mist hover:text-chalk"><X size={20} /></button>
        </header>
        <p className="text-sm text-mist">The new year is planned around the teachers and rooms already in use. Existing classes stay where they are.</p>
        {used.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {used.map((y) => (
              <span key={y} className="flex items-center gap-2 rounded-full border border-border px-3 py-1 text-xs text-chalk">
                {NAMES[y]} added
                {isOwner && used.length > 1 && <button type="button" onClick={() => remove(y)} aria-label={`Remove ${NAMES[y]}`} className="text-mist hover:text-critical"><Trash2 size={13} /></button>}
              </span>
            ))}
          </div>
        )}
        <div className="flex flex-wrap gap-3">
          {!used.length && pick('Which year is the current timetable?', current, setCurrent, [])}
          {pick('Year to add', year, setYear, [...used, current])}
        </div>
        {error && <p className="text-sm text-critical">{error}</p>}
        {ready ? (
          <GenerateTimetablePanel key={`${year}-${current}`} api={`/api/schedules/${scheduleId}/years`}
            extra={{ year, currentYear: current }} onCreated={() => { onChanged(); onClose(); }} />
        ) : null}
      </div>
    </div>
  );
}