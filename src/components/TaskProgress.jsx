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
    <div className="pointer-events-auto w-full max-w-md space-y-2 rounded-lg border border-amber/60 bg-panel-raised p-4 shadow-2xl">
      <p className="flex items-center justify-between gap-3 text-sm font-semibold text-chalk">
        <span>{task.title}</span><span className="tabular-nums text-amber">{clock(elapsed)}</span>
      </p>
      <ProgressBar elapsed={elapsed} expected={expected} done={task.done} total={task.total} label={task.title} />
      <p className="text-xs text-mist">
        {waking
          ? `Waking the assistant first. Your request will start by itself. ${left(elapsed, expected)}.`
          : `${task.stage || 'Working on it'} \u00B7 ${left(elapsed, expected)}`}
      </p>
      <p className="text-[11px] text-mist">You can switch to another app. Just don&apos;t close this tab, and your result will be here.</p>
    </div>
  )
}

export default function TaskProgress() {
  const tasks = useSyncExternalStore(subscribe, getTasks)
  if (!tasks.length) return null
  return (
    <div role="status" className="pointer-events-none fixed inset-x-3 top-3 z-[70] flex justify-center">
      <Card key={tasks.at(-1).id} task={tasks.at(-1)} />
    </div>
  )
}
