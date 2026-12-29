import { useEffect, useState, useSyncExternalStore } from 'react'
import { getEngine, retry, subscribe } from '../lib/engine'
import { getTasks, subscribe as onTasks } from '../lib/tasks'
import { clock, estimate, left } from '../lib/timings'
import useElapsed from '../hooks/useElapsed'
import ProgressBar from './ProgressBar'

const card = 'w-64 max-w-full space-y-2 rounded-lg border bg-panel-raised p-3 text-left shadow-xl'

function Waking({ since }) {
  const elapsed = useElapsed(since)
  const expected = estimate('wake', 75000)
  if (elapsed < 2000) return null
  return (
    <div className={`${card} border-amber/60`}>
      <p className="flex items-center justify-between gap-2 text-sm font-medium text-chalk">
        <span>Waking the assistant</span><span className="tabular-nums text-amber">{clock(elapsed)}</span>
      </p>
      <ProgressBar elapsed={elapsed} expected={expected} label="Waking the assistant" />
      <p className="text-xs text-mist">{left(elapsed, expected)}. It was asleep and your visit is starting it. Feel free to look around.</p>
    </div>
  )
}

function Ready({ woke }) {
  const [fresh, setFresh] = useState(woke)
  useEffect(() => {
    const timer = setTimeout(() => setFresh(false), 7000)
    return () => clearTimeout(timer)
  }, [])
  if (fresh) return <div className={`${card} border-success/60 text-sm text-chalk`}><span className="text-success">\u25CF</span> Assistant is awake and ready</div>
  return (
    <div title="Assistant is ready" className="flex items-center gap-1.5 rounded-full border border-border bg-panel-raised px-2.5 py-1 text-xs text-mist">
      <span className="h-2 w-2 rounded-full bg-success" /><span className="sr-only sm:not-sr-only">Assistant ready</span>
    </div>
  )
}

export default function EngineStatus() {
  const { status, since, woke } = useSyncExternalStore(subscribe, getEngine)
  const busy = useSyncExternalStore(onTasks, getTasks).length > 0 // its card already shows a timer
  return (
    <div role="status" className="pointer-events-none fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] left-3 right-3 z-[60] flex md:bottom-3 md:left-[5.5rem]">
      <div className="pointer-events-auto max-w-full">
        {!busy && (status === 'checking' || status === 'waking') && <Waking since={since} />}
        {status === 'ready' && <Ready woke={woke} />}
        {status === 'stuck' && (
          <div className={`${card} border-warning/60`}>
            <p className="text-sm text-chalk">The assistant did not wake up. Check your internet connection.</p>
            <button type="button" onClick={retry} className="min-h-11 rounded-sm border border-border px-4 text-sm text-chalk hover:border-amber">Try again</button>
          </div>
        )}
      </div>
    </div>
  )
}
