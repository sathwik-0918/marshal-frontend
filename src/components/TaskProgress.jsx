import { useSyncExternalStore } from 'react'
import { getTasks, subscribe } from '../lib/tasks'
import { clock, estimate, left } from '../lib/timings'
import useElapsed from '../hooks/useElapsed'
import ProgressBar from './ProgressBar'

function Card({ task }) {
  const elapsed = useElapsed(task.startedAt)
  if (elapsed < 1200 && !task.waited) return null // quick answers need no card
  const waking = task.phase === 'waking'
  const expected = waking ? estimate('wake', 75000) : task.expected
  return (
    <div className="w-full max-w-[17rem] space-y-1 rounded-lg border border-amber/60 bg-panel-raised px-3 py-1.5 shadow-2xl md:pointer-events-auto md:max-w-md md:space-y-2 md:p-4">
      <p className="flex items-center justify-between gap-3 text-xs font-semibold text-chalk md:text-sm">
        <span className="truncate md:hidden">{waking ? 'Waking the assistant' : task.title}</span><span className="hidden md:inline">{task.title}</span><span className="tabular-nums text-amber">{clock(elapsed)}</span>
      </p>
      <ProgressBar elapsed={elapsed} expected={expected} done={task.done} total={task.total} label={task.title} height="clamp(48px, 7vmin, 80px)" />
      <p className="text-[10px] text-mist md:hidden">Keep this tab open.</p>
      <p className="hidden text-xs text-mist md:block">
        {waking
          ? `Waking the assistant first. Your request will start by itself. ${left(elapsed, expected)}.`
          : `${task.stage || 'Working on it'} \u00B7 ${left(elapsed, expected)}`}
      </p>
      <p className="hidden text-[11px] text-mist md:block">You can switch to another app. Just don&apos;t close this tab, and your result will be here.</p>
    </div>
  )
}

export default function TaskProgress() {
  const tasks = useSyncExternalStore(subscribe, getTasks)
  if (!tasks.length) return null
  return (
    <div role="status" className="pointer-events-none fixed inset-x-3 top-[calc(0.5rem+env(safe-area-inset-top))] z-[70] flex justify-center md:top-3">
      <Card key={tasks.at(-1).id} task={tasks.at(-1)} />
    </div>
  )
}
