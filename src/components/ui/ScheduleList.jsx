import { useState } from 'react'
import { Link } from 'react-router-dom'
import { BlockCube } from './Busy'
import { ArrowRight, CalendarDays, EllipsisVertical, Globe, MapPin, Plus } from 'lucide-react'
import ScheduleSettings from '../event/ScheduleSettings'
import { useAuth } from '../../lib/auth'
import StatusBadge from '../primitives/StatusBadge'
import { spot } from '../../utils/spot'

// Schedule.status uses a different vocabulary than the badge, so translate it.
const BADGE = { live: 'in_progress', draft: 'scheduled', completed: 'completed', archived: 'cancelled' }
const TONE = {
  tournament: 'var(--color-cat-tournament)', fest: 'var(--color-cat-fest)', campaign: 'var(--color-cat-campaign)',
  personal: 'var(--color-cat-personal)', project: 'var(--color-info)', meeting: 'var(--color-success)',
}
const day = (value) => new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })

function Card({ s, index, menu, label }) {
  const tone = TONE[s.category] || 'var(--color-amber)'
  return (
    <Link to={`/events/${s._id}`} onPointerMove={spot} style={{ '--i': Math.min(index, 8) }}
      className="rise spotlight group flex min-w-0 flex-col rounded-lg border border-border bg-panel p-4 transition hover:border-amber/60 hover:shadow-xl active:scale-[0.98]">
      <div className="flex items-center justify-between gap-2">
        <span className="flex h-10 w-10 items-center justify-center rounded-md" style={{ color: tone, background: `color-mix(in srgb, ${tone} 16%, transparent)` }}><CalendarDays size={20} /></span>
        <span className={`flex items-center gap-2 ${menu ? 'mr-9' : ''}`}>
          {s.visibility === 'public' && <span title="Public: everyone can view it" className="text-info"><Globe size={15} aria-label="Public" /></span>}
          {label && <span className="rounded-full bg-amber/15 px-2 py-0.5 text-[11px] text-amber">{label}</span>}
          <StatusBadge status={BADGE[s.status] ?? 'scheduled'} />
        </span>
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

export default function ScheduleList({ status, list, retry, empty = 'No timetables yet. Your first one takes a few minutes.', create = true, tag = false }) {
  const { user } = useAuth()
  const [editing, setEditing] = useState(null)
  const [changed, setChanged] = useState(false)
  const roleIn = (s) => user && s.members?.find((m) => m.userId === user.id)?.role
  const owns = (s) => roleIn(s) === 'owner'
  // Public timetables of others arrive without a member list, so they get no label.
  const labelOf = (s) => (tag && roleIn(s) ? (owns(s) ? 'Yours' : 'Shared with you') : '')
  const close = () => {
    setEditing(null)
    if (changed) retry() // reload only when something really changed
    setChanged(false)
  }
  if (status === 'loading') {
    return <BlockCube label="Loading your schedules" className="py-16" />
  }
  if (status === 'error') {
    return (
      <div className="rounded-lg border border-critical/40 bg-panel p-5 text-sm">
        <p>We couldn&apos;t load the schedules. Check your internet connection.</p>
        <button type="button" onClick={retry} className="mt-3 min-h-11 rounded-sm border border-border px-4 hover:border-amber">Try again</button>
      </div>
    )
  }
  if (!list.length) {
    return (
      <div className="rounded-lg border border-dashed border-border p-8 text-center">
        <p className="text-sm text-mist">{empty}</p>
        {create && <Link to="/schedules/new" className="btn-glow mt-4 inline-flex min-h-11 items-center gap-2 rounded-sm bg-amber px-5 text-sm font-medium text-ink"><Plus size={16} /> Create a timetable</Link>}
      </div>
    )
  }
  return (
    <>
      <div className={grid}>
        {list.map((s, i) => (
          <div key={s._id} className="relative flex min-w-0 transition-transform hover:-translate-y-1 [&>a]:flex-1">
            <Card s={s} index={i} menu={owns(s)} label={labelOf(s)} />
            {owns(s) && (
              <button type="button" onClick={() => setEditing(s)} aria-label={`Settings and delete for ${s.name}`} title="Settings and delete"
                className="absolute right-2 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full text-mist hover:bg-panel-raised hover:text-chalk">
                <EllipsisVertical size={18} />
              </button>
            )}
          </div>
        ))}
      </div>
      {editing && <ScheduleSettings schedule={editing} onClose={close} onChanged={() => setChanged(true)} onDeleted={() => { setEditing(null); setChanged(false); retry() }} />}
    </>
  )
}
