import { useMemo } from 'react'
import TimetableGrid from './TimetableGrid'
import { timetableChecks } from '../../utils/timetableChecks'

// Shown before saving, so a wrong period is caught here and not by a class waiting in a room.
export default function TimetableCheck({ entries, onShow }) {
  const issues = useMemo(() => timetableChecks(entries), [entries])
  const shaped = useMemo(() => entries.map((e, i) => ({
    _id: `preview-${i}`, title: e.title, weekday: e.weekday, startTime: e.start_time, endTime: e.end_time, venue: e.venue, metadata: e.metadata,
  })), [entries])
  if (!issues) return null
  return (
    <section className="rise mb-5 space-y-3">
      <div>
        <h2 className="text-sm font-semibold text-chalk">Compare this with your original before creating</h2>
        <p className="text-xs text-mist">Check each day and section. Tap a class to see it bigger.</p>
      </div>
      <div className="min-w-0"><TimetableGrid entries={shaped} /></div>
      {issues.length === 0 ? (
        <p className="rounded-lg border border-success/40 bg-success/10 px-3 py-2 text-xs text-chalk">No clashes or empty periods found. This cannot tell whether a class is in the wrong period, so still compare.</p>
      ) : (
        <details open={issues.length <= 8} className="rounded-lg border border-warning/40 bg-warning/10 px-3 py-2">
          <summary className="min-h-8 cursor-pointer text-sm text-chalk">{issues.length} thing{issues.length === 1 ? '' : 's'} to check</summary>
          <ul className="mt-2 max-h-60 space-y-1 overflow-y-auto">
            {issues.map((issue) => (
              <li key={issue.text} className="flex items-start justify-between gap-2 text-xs text-mist">
                <span className="min-w-0 break-words py-1">{issue.text}</span>
                {issue.index !== undefined && <button type="button" onClick={() => onShow(issue.index)} className="min-h-8 shrink-0 rounded-sm border border-border px-2 text-chalk hover:border-amber">Show</button>}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}
