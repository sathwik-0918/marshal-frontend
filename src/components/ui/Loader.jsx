import { useEffect, useState } from 'react'

// Never an endless spinner: after a while it says so and offers a way out.
export default function Loader({ text = 'Loading…' }) {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 12000)
    return () => clearTimeout(timer)
  }, [])
  return (
    <div role="status" className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-ink px-6 text-center text-sm text-mist">
      <div className="grid grid-cols-2 gap-1.5">
        {[0, 1, 3, 2].map((i) => <span key={i} className="h-4 w-4 animate-pulse rounded-[4px] bg-amber" style={{ animationDelay: `${i * 180}ms` }} />)}
      </div>
      <p>{slow ? 'This is taking longer than usual.' : text}</p>
      {slow && <button type="button" onClick={() => window.location.reload()} className="min-h-11 rounded-lg border border-border px-5 text-chalk hover:border-amber">Reload</button>}
    </div>
  )
}
