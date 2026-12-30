import { Trash2, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { facultyOf, hasFaculty } from '../../utils/teacherNames';

export default function ReferenceEntryRow({ entry, onRemove, id, problems = [], onTeachers }) {
  const isRecurring = entry.entry_type === 'recurring_weekly';
  const hasErrors = (entry.errors || []).length > 0;
  const valid = entry.valid !== false && !hasErrors && !problems.length;

  return (
    <div id={id} className={`rounded-sm border p-2 text-sm ${valid ? 'border-border' : 'border-critical/50'}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="mt-0.5 shrink-0">
          {valid ? <CheckCircle2 size={14} className="text-success" /> : <AlertTriangle size={14} className="text-critical" />}
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-medium">{entry.title}</p>
          <p className="text-xs text-mist">
            {isRecurring
              ? `Every ${entry.weekday || '?'}${entry.start_time ? `, ${entry.start_time}-${entry.end_time || '?'}` : ''}`
              : `${entry.start_date || '?'} to ${entry.end_date || '?'}`}
            {entry.venue && ` · ${entry.venue}`}
          </p>
          {entry.description && <p className="text-xs text-mist mt-1">{entry.description}</p>}
          {entry.metadata?.length > 0 && <p className="text-[11px] text-mist mt-0.5">{entry.metadata.filter((m) => !onTeachers || !/^\s*faculty\s*:/i.test(m)).join(' · ')}</p>}
          {onTeachers && hasFaculty(entry) && (
            <label className="mt-1 flex items-center gap-2 text-[11px] text-mist">
              Teachers
              <input value={facultyOf(entry)} onChange={(e) => onTeachers(e.target.value)}
                className={`min-h-9 w-full min-w-0 rounded-sm border bg-panel-raised px-2 text-base text-chalk sm:text-sm ${problems.length ? 'border-critical' : 'border-border'}`} />
            </label>
          )}
          {problems.map((text) => <p key={text} className="mt-1 text-[11px] text-critical">{text}</p>)}
          {(entry.errors || []).map((e, i) => <p key={i} className="mt-1 text-[11px] text-critical">{e}</p>)}
          {(entry.warnings || []).map((w, i) => <p key={i} className="mt-1 text-[11px] text-warning">{w}</p>)}
        </div>
        <button onClick={onRemove} aria-label="Remove" className="shrink-0 text-mist hover:text-critical">
          <Trash2 size={14} />
        </button>
      </div>
    </div>
  );
}