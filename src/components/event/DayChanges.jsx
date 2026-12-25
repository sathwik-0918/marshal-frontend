import { useEffect, useState } from 'react';
import { CalendarClock, Trash2 } from 'lucide-react';
import { useApi } from '../../hooks/useApi';

const today = () => new Date().toLocaleDateString('en-CA');
const asDate = (iso) => new Date(`${iso}T00:00:00`);
const nice = (iso) => asDate(iso).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
const meta = (e, name) => (e.metadata || []).map((m) => new RegExp(`^\\s*${name}\\s*:\\s*(.+)`, 'i').exec(m)?.[1]).find(Boolean)?.trim() || '';
const time = (slot) => (slot || '').split(' ')[1];
const sentence = (i) => {
  if (i.kind === 'removed') return `cancelled (was at ${time(i.from)})`;
  if (i.kind === 'added') return `extra class at ${time(i.to)}`;
  if (i.kind === 'moved') return `moves from ${time(i.from)} to ${time(i.to)}`;
  return `at ${time(i.to)}: ${(i.detail || []).join(', ')}`;
};

function classesOn(iso, entries, saved) {
  const day = asDate(iso).toLocaleDateString('en-US', { weekday: 'long' });
  const rows = entries.filter((e) => e.entryType === 'recurring_weekly' && e.weekday === day).map((e) => ({
    id: String(e._id), title: e.title, start: String(e.startTime).padStart(5, '0'), end: e.endTime,
    venue: e.venue, faculty: meta(e, 'faculty'), section: meta(e, 'section'),
  }));
  saved.filter((s) => s.date === iso).forEach((s, n) => s.changes.forEach((c, i) => {
    const row = rows.find((r) => r.id === c.id);
    const next = c.to && { title: c.to.title, start: c.to.start, end: c.to.end, venue: c.to.venue, faculty: c.to.faculty };
    if (!c.id) rows.push({ ...next, id: `extra-${n}-${i}`, section: c.section, note: 'Extra class' });
    else if (row && !next) Object.assign(row, { note: 'Cancelled', off: true });
    else if (row) Object.assign(row, next, { note: c.from.start !== c.to.start ? `Moved from ${c.from.start}` : 'Changed for this day' });
  }));
  return rows.sort((a, b) => a.start.localeCompare(b.start));
}

export default function DayChanges({ scheduleId, canEdit, entries = [] }) {
  const apiFetch = useApi();
  const url = `/api/schedules/${scheduleId}/day-changes`;
  const [list, setList] = useState([]);
  const [open, setOpen] = useState('');
  const [pick, setPick] = useState('');
  const load = () => apiFetch(url).then(setList).catch(() => {});

  useEffect(() => { load(); }, [scheduleId]);

  const upcoming = list.filter((c) => c.date >= today());
  const rows = open ? classesOn(open, entries, list) : [];
  const sections = [...new Set(rows.map((r) => r.section))].filter(Boolean).sort();
  const section = sections.includes(pick) ? pick : sections[0] || '';

  const remove = (id) => window.confirm('Remove this one-day change? Later changes for the same date are removed too.')
    && apiFetch(`${url}/${id}`, { method: 'DELETE' }).then(load).catch((err) => window.alert(err.message));

  return (
    <section className="rounded-md border border-border bg-panel p-4">
      <div className="flex flex-wrap items-center gap-2">
        <CalendarClock size={16} className="text-amber" />
        <h2 className="mr-auto text-sm font-semibold text-chalk">Check a date</h2>
        <button type="button" onClick={() => setOpen(today())} className="min-h-10 rounded-full border border-border px-3 text-xs text-chalk hover:border-amber">Today</button>
        <input type="date" value={open} onChange={(e) => setOpen(e.target.value)} aria-label="Choose a date"
          className="min-h-10 rounded-sm border border-border bg-panel-raised px-2 text-sm text-chalk [color-scheme:dark]" />
      </div>

      {!!upcoming.length && (
        <div className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-2 2xl:grid-cols-3">
          {upcoming.map((c) => (
            <div key={c._id} className="rounded-md border border-amber/50 bg-amber/10 p-3">
              <div className="mb-1 flex items-center justify-between gap-2">
                <button type="button" onClick={() => setOpen(c.date)} className="text-left text-sm font-medium text-amber underline-offset-2 hover:underline">{nice(c.date)}</button>
                {canEdit && <button type="button" onClick={() => remove(c._id)} aria-label="Remove this change" className="p-2 text-mist hover:text-critical"><Trash2 size={15} /></button>}
              </div>
              {c.items?.map((i, n) => <p key={n} className="break-words text-xs text-chalk">{i.title}{i.section ? ` (${i.section})` : ''}: {sentence(i)}</p>)}
              {c.outdated && <p className="mt-1 text-[11px] text-warning">The weekly timetable changed after this was made. Please check it.</p>}
            </div>
          ))}
        </div>
      )}

      {open && (
        <div className="mt-4">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <p className="mr-auto text-sm font-medium text-chalk">{nice(open)}</p>
            {sections.length > 1 && sections.map((s) => (
              <button key={s} type="button" onClick={() => setPick(s)} className={`min-h-9 rounded-full border px-3 text-xs ${s === section ? 'border-amber text-amber' : 'border-border text-mist'}`}>Section {s}</button>
            ))}
            <button type="button" onClick={() => setOpen('')} className="text-xs text-mist hover:text-chalk">Close</button>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {rows.filter((r) => !r.section || r.section === section).map((r) => (
              <div key={r.id} className={`rounded-md border p-3 ${r.note ? 'border-amber bg-amber/10' : 'border-border bg-panel-raised'}`}>
                <p className="text-xs text-mist">{r.start} - {r.end}</p>
                <p className={`break-words text-sm font-medium text-chalk ${r.off ? 'line-through opacity-50' : ''}`}>{r.title}</p>
                <p className="text-xs text-mist">{[r.faculty, r.venue].filter(Boolean).join(' · ')}</p>
                {r.note && <p className="mt-1 text-[11px] font-semibold text-amber">{r.note}</p>}
              </div>
            ))}
          </div>
          {!rows.length && <p className="text-xs text-mist">No classes on this day.</p>}
        </div>
      )}
    </section>
  );
}