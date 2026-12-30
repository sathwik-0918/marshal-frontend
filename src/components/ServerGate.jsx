import { useEffect, useState } from 'react'
import { BlockCube } from './ui/Busy'
import { useLocation } from 'react-router-dom'
import { clock, estimate, left, record } from '../lib/timings'
import useElapsed from '../hooks/useElapsed'
import ProgressBar from './ProgressBar'

const HEALTH = '/api/health'

async function ping() {
  const stop = new AbortController()
  const timer = setTimeout(() => stop.abort(), 20000)
  try {
    const res = await fetch(HEALTH, { cache: 'no-store', signal: stop.signal })
    const body = await res.json()
    return body.status === 'ok' && body.mongoConnected
  } catch {
    return false
  } finally {
    clearTimeout(timer)
  }
}

function Starting({ since, onSkip }) {
  const elapsed = useElapsed(since)
  const expected = estimate('server', 60000)
  if (elapsed < 2000) return <div className="flex min-h-dvh items-center justify-center bg-ink"><BlockCube label="Opening MARSHAL" /></div>
  return (
    <div className="flex min-h-dvh items-center justify-center bg-ink px-6 pb-32 text-center">
      <div role="status" className="w-full max-w-md space-y-4">
        <h1 className="text-xl font-semibold text-chalk sm:text-2xl">Opening MARSHAL</h1>
        <p className="text-3xl tabular-nums text-amber">{clock(elapsed)}</p>
        <ProgressBar elapsed={elapsed} expected={expected} label="Opening MARSHAL" surface="var(--color-ink)" />
        <p className="text-mist">{left(elapsed, expected)}. The server rests when nobody is using it.</p>
        {elapsed > 90000 && (
          <button type="button" onClick={onSkip} className="min-h-11 rounded-lg border border-border px-4 text-sm text-chalk hover:border-amber">
            Open the app anyway
          </button>
        )}
      </div>
    </div>
  )
}

// Free hosting puts the server to sleep; this screen explains the short wait.
export default function ServerGate({ children }) {
  const [ready, setReady] = useState(false)
  const [since] = useState(() => Date.now())
  const { pathname } = useLocation()
  // Visitors see the home and sign-in pages at once; the server wakes meanwhile.
  const open = pathname === '/' || pathname.startsWith('/sign-')

  useEffect(() => {
    if (ready) return undefined
    let stopped = false
    ;(async () => {
      while (!stopped) {
        if (await ping()) {
          if (stopped) return
          const took = Date.now() - since
          if (took > 8000) record('server', took)
          setReady(true)
          return
        }
        await new Promise((done) => setTimeout(done, 3000))
      }
    })()
    return () => { stopped = true }
  }, [ready, since])

  return ready || open ? children : <Starting since={since} onSkip={() => setReady(true)} />
}
