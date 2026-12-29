import { useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { useApi } from '../../hooks/useApi';
import { buildIndex, search, statusOf, freeAt, weekdayOf } from '../../utils/timetableSearch';

const TONE = { busy: ['bg-amber', 'border-amber/60'], free: ['bg-success', 'border-border'], changed: ['bg-warning', 'border-warning/60'] };

function Card({ entity, iso, minute, entries, saved }) {
  const [open, setOpen] = useState(false);
  const s = statusOf(entity, iso, minute, entries, saved);
  const [dot, edge] = TONE[s.tone];
  const about = (r) => [entity.type !== 'Section' && r.section && `Section ${r.section}`,
    entity.type !== 'Teacher' && r.faculty, entity.type !== 'Room' && r.venue].filter(Boolean).join(' · ');

  return (
    <article className={`min-w-0 rounded-md border bg-panel-raised p-3 ${edge}`}>
      <div className="flex items-start justify-between gap-2">
        <h3 className="break-words text-sm font-semibold text-chalk">{entity.name}{entity.only && ` · Section ${entity.only}`}</h3>
        <span className="shrink-0 rounded-full border border-border px-2 text-[11px] text-mist">{entity.type}</span>
      </div>
      <p className="mt-2 flex items-center gap-2 text-sm text-chalk"><span className={`h-2 w-2 shrink-0 rounded-full ${dot}`} />{s.headline}</p>
      {s.current.map((r) => (
        <div key={r.id} className="mt-1 pl-4 text-xs">
          <p className="break-words text-chalk">{r.title} · until {r.end}</p>
          <p className="break-words text-mist">{about(r)}</p>
        </div>
      ))}
      {s.clash && <p className="mt-1 text-xs text-warning">Listed in two places at this time. Please check the timetable.</p>}
      {s.notes.map((n) => <p key={n} className="mt-1 text-xs text-warning">{n}</p>)}
      {s.next && <p className="mt-2 break-words text-xs text-mist">Next: {s.nextDay} {s.next.start} · {s.next.title}{about(s.next) && ` · ${about(s.next)}`}</p>}
      {!!s.day.length && (
        <button type="button" onClick={() => setOpen(!open)} className="mt-1 min-h-9 text-xs text-amber hover:underline">
          {open ? 'Hide' : 'Show'} the whole day
        </button>
      )}
      {open && (
        <ul className="space-y-1 text-xs">
          {s.day.map((r) => <li key={r.id} className="break-words text-mist"><span className="text-chalk">{r.start}-{r.end} {r.title}</span> {about(r)}</li>)}
        </ul>
      )}
    </article>
  );
}

export default function TimetableSearch({ scheduleId, entries, accessCode, refreshKey }) {
  const apiFetch = useApi();
  const [saved, setSaved] = useState([]);
  const [query, setQuery] = useState('');
  const [free, setFree] = useState('');
  const [at, setAt] = useState('');
  const [picking, setPicking] = useState(false);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const code = accessCode ? `?accessCode=${encodeURIComponent(accessCode)}` : '';
    apiFetch(`/api/schedules/${scheduleId}/day-changes${code}`).then(setSaved).catch(() => {});
  }, [scheduleId, accessCode, refreshKey]);
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  const when = at ? new Date(at) : now;
  const iso = when.toLocaleDateString('en-CA');
  const minute = when.getHours() * 60 + when.getMinutes();
  const clock = when.toTimeString().slice(0, 5);
  const index = useMemo(() => buildIndex(entries, saved), [entries, saved]);
  const results = query.trim() ? search(index, query) : [];
  const freeList = free ? freeAt(index, free, iso, minute, entries, saved) : [];

  return (
    <section aria-label="Search the timetable" className="rounded-lg border border-amber/40 bg-linear-to-b from-amber/10 to-panel p-3 shadow-lg shadow-amber/5 sm:p-4">
      <label className="relative block">
        <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-amber" />
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search the timetable"
          placeholder="Search teacher, subject, room, section"
          className="min-h-12 w-full rounded-full border border-border bg-panel-raised pl-11 pr-4 text-base text-chalk outline-none transition focus:border-amber focus:shadow-[0_0_0_4px_rgb(227_167_46/0.18)]" />
      </label>

      <div className="mt-2 grid grid-cols-3 gap-2 sm:flex sm:flex-wrap sm:items-center">
        {[['Teacher', 'Free teachers'], ['Room', 'Empty rooms']].map(([type, label]) => (
          <button key={type} type="button" onClick={() => setFree(free === type ? '' : type)} aria-pressed={free === type}
            className={`min-h-10 rounded-full border px-3 text-xs transition active:scale-95 ${free === type ? 'border-amber bg-amber/15 text-amber' : 'border-border text-chalk hover:border-amber/60'}`}>{label}</button>
        ))}
        <button type="button" onClick={() => { setPicking(!picking); setAt('') }} aria-pressed={picking}
          className={`min-h-10 rounded-full border px-3 text-xs transition active:scale-95 ${picking ? 'border-amber bg-amber/15 text-amber' : 'border-border text-chalk hover:border-amber/60'}`}>Other time</button>
        <span className="col-span-3 flex items-center gap-1.5 text-xs text-mist sm:ml-auto">
          <span className={`h-2 w-2 rounded-full ${at ? 'bg-warning' : 'animate-pulse bg-success'}`} />
          {at ? 'Showing' : 'Live'} · {weekdayOf(iso)} {clock}
        </span>
      </div>
      {picking && (
        <input type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} aria-label="Check another day and time"
          className="mt-2 min-h-11 w-full rounded-sm border border-border bg-panel-raised px-2 text-sm text-chalk [color-scheme:dark] sm:w-64" />
      )}

      {free && (
        <div className="mt-3 flex flex-wrap gap-2">
          {freeList.map((name) => (
            <button key={name} type="button" onClick={() => { setQuery(name); setFree(''); }}
              className="min-h-9 rounded-full bg-success/15 px-3 text-xs text-chalk">{name}</button>
          ))}
          {!freeList.length && <p className="text-xs text-mist">None at this time.</p>}
        </div>
      )}

      {!!query.trim() && (results.length ? (
        <div className="mt-3 grid grid-cols-1 items-start gap-2 md:grid-cols-2 2xl:grid-cols-4">
          {results.map((e) => <Card key={`${e.type}-${e.name}`} entity={e} iso={iso} minute={minute} entries={entries} saved={saved} />)}
        </div>
      ) : <p className="mt-3 text-sm text-mist">Nothing matches “{query}”. Try a teacher, subject, room or section, like “section A”.</p>)}

      {(results.length > 0 || free) && (
        <p className="mt-3 text-[11px] text-mist">This follows the timetable. It can't tell whether someone is on campus; a recorded absence shows here.</p>
      )}
    </section>
  );
}