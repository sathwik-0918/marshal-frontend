import { useEffect, useState, useSyncExternalStore } from 'react'
import { getEngine, retry, subscribe } from '../lib/engine'
import { getTasks, subscribe as onTasks } from '../lib/tasks'
import { clock, estimate, left } from '../lib/timings'
import useElapsed from '../hooks/useElapsed'
import ProgressBar from './ProgressBar'

// Small on phones and at the top, so it never covers the chat box.
const card = 'w-52 max-w-full space-y-1 rounded-lg border bg-panel-raised px-2.5 py-1.5 text-left shadow-xl md:w-64 md:space-y-2 md:p-3'

function Waking({ since }) {
  const elapsed = useElapsed(since)
  const expected = estimate('wake', 75000)
  if (elapsed < 2000) return null
  return (
    <div className={`${card} border-amber/60`}>
      <p className="flex items-center justify-between gap-2 text-xs font-medium text-chalk md:text-sm">
        <span>Waking the assistant</span><span className="tabular-nums text-amber">{clock(elapsed)}</span>
      </p>
      <ProgressBar elapsed={elapsed} expected={expected} label="Waking the assistant" height="clamp(48px, 7vmin, 80px)" />
      <p className="hidden text-xs text-mist md:block">{left(elapsed, expected)}. It was asleep and your visit is starting it. Feel free to look around.</p>
    </div>
  )
}

function Ready({ woke }) {
  const [fresh, setFresh] = useState(woke)
  useEffect(() => {
    const timer = setTimeout(() => setFresh(false), 7000)
    return () => clearTimeout(timer)
  }, [])
  if (fresh) return <div className={`${card} border-success/60 text-xs text-chalk md:text-sm`}><span className="text-success">{'\u25CF'}</span> Assistant is awake and ready</div>
  return (
    <div title="Assistant is ready" className="hidden items-center gap-1.5 rounded-full border border-border bg-panel-raised px-2.5 py-1 text-xs text-mist md:flex">
      <span className="h-2 w-2 rounded-full bg-success" /><span>Assistant ready</span>
    </div>
  )
}

export default function EngineStatus() {
  const { status, since, woke } = useSyncExternalStore(subscribe, getEngine)
  const busy = useSyncExternalStore(onTasks, getTasks).length > 0 // its card already shows a timer
  return (
    <div role="status" className="pointer-events-none fixed left-3 right-3 top-[calc(0.5rem+env(safe-area-inset-top))] z-[60] flex justify-center md:bottom-3 md:left-[5.5rem] md:top-auto md:justify-start">
      <div className={`max-w-full ${status === 'stuck' ? 'pointer-events-auto' : 'md:pointer-events-auto'} ${busy ? 'max-md:hidden' : ''}`}>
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
