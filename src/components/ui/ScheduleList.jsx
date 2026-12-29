import { Link } from 'react-router-dom'
import { ArrowRight, CalendarDays, MapPin, Plus } from 'lucide-react'
import StatusBadge from '../primitives/StatusBadge'
import { spot } from '../../utils/spot'

// Schedule.status uses a different vocabulary than the badge, so translate it.
const BADGE = { live: 'in_progress', draft: 'scheduled', completed: 'completed', archived: 'cancelled' }
const TONE = {
  tournament: 'var(--color-cat-tournament)', fest: 'var(--color-cat-fest)', campaign: 'var(--color-cat-campaign)',
  personal: 'var(--color-cat-personal)', project: 'var(--color-info)', meeting: 'var(--color-success)',
}
const day = (value) => new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })

function Card({ s, index }) {
  const tone = TONE[s.category] || 'var(--color-amber)'
  return (
    <Link to={`/events/${s._id}`} onPointerMove={spot} style={{ '--i': Math.min(index, 8) }}
      className="rise spotlight group flex min-w-0 flex-col rounded-lg border border-border bg-panel p-4 transition hover:-translate-y-1 hover:border-amber/60 hover:shadow-xl active:scale-[0.98]">
      <div className="flex items-center justify-between gap-2">
        <span className="flex h-10 w-10 items-center justify-center rounded-md" style={{ color: tone, background: `color-mix(in srgb, ${tone} 16%, transparent)` }}><CalendarDays size={20} /></span>
        <StatusBadge status={BADGE[s.status] ?? 'scheduled'} />
      </div>
      <h3 className="mt-3 break-words text-base font-semibold">{s.name}</h3>
      <p className="mt-1 flex items-center gap-1.5 text-sm text-mist"><MapPin size={13} className="shrink-0" /><span className="truncate">{s.location || 'No location set'}</span></p>
      <p className="mt-auto flex items-center justify-between pt-4 text-xs text-mist">
        <span>{s.startDate ? `${day(s.startDate)}${s.endDate ? ` – ${day(s.endDate)}` : ''}` : 'No dates yet'}</span>
        <span className="flex items-center gap-1 text-amber">Open <ArrowRight size={14} className="transition group-hover:translate-x-1" /></span>
      </p>
    </Link>
  )
}

const grid = 'grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4'

export default function ScheduleList({ status, list, retry, empty = 'No timetables yet. Your first one takes a few minutes.' }) {
  if (status === 'loading') {
    return <div className={grid} aria-label="Loading your schedules">{[0, 1, 2].map((i) => <div key={i} className="h-40 animate-pulse rounded-lg border border-border bg-panel" />)}</div>
  }
  if (status === 'error') {
    return (
      <div className="rounded-lg border border-critical/40 bg-panel p-5 text-sm">
        <p>We couldn&apos;t load your schedules. Check your internet connection.</p>
        <button type="button" onClick={retry} className="mt-3 min-h-11 rounded-sm border border-border px-4 hover:border-amber">Try again</button>
      </div>
    )
  }
  if (!list.length) {
    return (
      <div className="rounded-lg border border-dashed border-border p-8 text-center">
        <p className="text-sm text-mist">{empty}</p>
        <Link to="/schedules/new" className="btn-glow mt-4 inline-flex min-h-11 items-center gap-2 rounded-sm bg-amber px-5 text-sm font-medium text-ink"><Plus size={16} /> Create a timetable</Link>
      </div>
    )
  }
  return <div className={grid}>{list.map((s, i) => <Card key={s._id} s={s} index={i} />)}</div>
}
