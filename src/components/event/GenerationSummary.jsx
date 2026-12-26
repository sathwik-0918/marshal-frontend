import { useState } from 'react';
import { AlertTriangle, ClipboardCheck } from 'lucide-react';

const list = (items) => items.slice(0, 6).map((s) => `${s.subject_name}${s.section ? ` (${s.section})` : ''}`).join(', ')
  + (items.length > 6 ? ` and ${items.length - 6} more` : '');

export default function GenerationSummary({ data }) {
  const [open, setOpen] = useState(null);
  const { spec, section_summary: sections = [], extraction_notes: notes = [] } = data;
  if (!spec?.sessions?.length) return null;

  const { period_start_times: times = [], period_length_minutes: length } = spec.day_structure;
  const load = {};
  spec.sessions.forEach((s) => (s.faculty || []).forEach((name) => {
    load[name] = (load[name] || 0) + Math.ceil(s.duration_minutes / length) * s.weekly_count;
  }));
  const noRoom = spec.sessions.filter((s) => s.session_kind === 'lab' && !s.venue);
  const noTeacher = spec.sessions.filter((s) => s.session_kind !== 'special' && !s.faculty?.length);
  const warnings = [
    ...notes,
    noRoom.length > 0 && `No lab room is named for ${list(noRoom)}, so two sections could end up in the same lab.`,
    noTeacher.length > 0 && `No teacher is named for ${list(noTeacher)}.`,
  ].filter(Boolean);

  return (
    <section className="mt-4 rounded-md border border-border bg-panel p-4">
      <div className="flex flex-wrap items-center gap-2">
        <ClipboardCheck size={16} className="text-amber" />
        <h3 className="mr-auto text-sm font-semibold text-chalk">What MARSHAL understood</h3>
        <span className="text-xs text-mist">{spec.working_days.length} days · {times.length} periods of {length} min</span>
      </div>

      {warnings.length > 0 && (
        <ul className="mt-3 space-y-1 rounded-md border border-warning/50 bg-warning/10 p-3">
          {warnings.map((w) => <li key={w} className="flex gap-2 text-xs text-chalk"><AlertTriangle size={14} className="shrink-0 text-warning" />{w}</li>)}
        </ul>
      )}

      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {sections.map((s) => (
          <button key={s.section} type="button" onClick={() => setOpen(open === s.section ? null : s.section)} aria-expanded={open === s.section}
            className={`rounded-md border p-3 text-left ${open === s.section ? 'border-amber' : 'border-border hover:border-amber/50'} bg-panel-raised`}>
            <p className="text-sm font-medium text-chalk">{s.section ? `Section ${s.section}` : 'Timetable'}</p>
            <p className="text-xs text-mist">{s.subjects} subjects · {s.periods} of {s.supply} periods</p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-border">
              <div className={`h-full ${s.periods > s.supply ? 'bg-critical' : 'bg-amber'}`} style={{ width: `${Math.min(100, (s.periods / s.supply) * 100)}%` }} />
            </div>
          </button>
        ))}
      </div>

      {open !== null && (
        <ul className="mt-3 divide-y divide-border">
          {spec.sessions.filter((s) => (s.section || '') === open).map((s, i) => (
            <li key={i} className="py-2 text-xs">
              <p className="text-sm text-chalk">{s.subject_name} · {s.weekly_count} a week · {s.duration_minutes} min</p>
              <p className="break-words text-mist">
                {[s.faculty?.join(', ') || 'No teacher', s.venue,
                  s.max_same_day_minutes ? `up to ${s.max_same_day_minutes} min a day` : `up to ${s.duration_minutes * 2} min a day (standard, none stated)`,
                ].filter(Boolean).join(' · ')}
              </p>
            </li>
          ))}
        </ul>
      )}

      <details className="mt-3">
        <summary className="cursor-pointer text-xs text-amber">Teacher workload (periods a week)</summary>
        <div className="mt-2 flex flex-wrap gap-2">
          {Object.entries(load).sort((a, b) => b[1] - a[1]).map(([name, n]) => (
            <span key={name} className="rounded-full border border-border px-3 py-1 text-xs text-chalk">{name}: {n}</span>
          ))}
        </div>
      </details>
    </section>
  );
}