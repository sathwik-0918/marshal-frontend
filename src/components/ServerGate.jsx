import { useEffect, useState } from 'react'

const HEALTH = `${import.meta.env.VITE_API_URL}/api/health`
const KEEP_EVERY = 10 * 60 * 1000
const IDLE_AFTER = 30 * 60 * 1000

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

// Free hosting puts the server to sleep when nobody is using it. This screen
// explains the wait, then keeps the server awake while the page is being used.
export default function ServerGate({ children }) {
  const [ready, setReady] = useState(false)
  const [seconds, setSeconds] = useState(0)

  useEffect(() => {
    if (ready) return undefined
    let stopped = false
    const clock = setInterval(() => setSeconds((s) => s + 1), 1000)
    ;(async () => {
      while (!stopped) {
        if (await ping()) { if (!stopped) setReady(true); return }
        await new Promise((done) => setTimeout(done, 3000))
      }
    })()
    return () => { stopped = true; clearInterval(clock) }
  }, [ready])

  useEffect(() => {
    if (!ready) return undefined
    let lastUsed = Date.now()
    const used = () => { lastUsed = Date.now() }
    window.addEventListener('pointerdown', used)
    window.addEventListener('keydown', used)
    const timer = setInterval(() => {
      // A forgotten open tab must not use up the month's free server hours.
      if (document.visibilityState === 'visible' && Date.now() - lastUsed < IDLE_AFTER) ping()
    }, KEEP_EVERY)
    return () => {
      clearInterval(timer)
      window.removeEventListener('pointerdown', used)
      window.removeEventListener('keydown', used)
    }
  }, [ready])

  if (ready) return children
  if (seconds < 2) return <div className="min-h-dvh bg-ink" />

  return (
    <div className="flex min-h-dvh items-center justify-center bg-ink px-6 text-center">
      <div role="status" className="w-full max-w-md space-y-4">
        <div className="mx-auto h-12 w-12 animate-spin rounded-full border-4 border-border border-t-amber motion-reduce:animate-none" />
        <h1 className="text-xl font-semibold text-chalk sm:text-2xl">Starting MARSHAL</h1>
        <p className="text-mist">
          The server rests when nobody is using it. Waking it usually takes about a minute.
        </p>
        <p className="text-sm text-mist" aria-hidden="true">{seconds} seconds</p>
        {seconds > 90 && (
          <>
            <p className="text-sm text-warning">
              This is taking longer than usual. Check your internet connection. We are still trying.
            </p>
            <button
              type="button"
              onClick={() => setReady(true)}
              className="min-h-11 rounded-lg border border-border px-4 text-sm text-chalk hover:border-amber"
            >
              Open the app anyway
            </button>
          </>
        )}
      </div>
    </div>
  )
}
