import { useEffect, useState } from 'react'
import { RotateCw } from 'lucide-react'
import CubeLoader from './CubeLoader'

// Never an endless wait: after a while a reload button appears under the cube.
export default function Loader({ text = 'Loading' }) {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 12000)
    return () => clearTimeout(timer)
  }, [])
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-8 bg-ink px-6">
      <CubeLoader size="clamp(96px, 20vmin, 220px)" theme="dark" label={text} />
      {slow && (
        <button type="button" onClick={() => window.location.reload()} title="Taking longer than usual. Reload" aria-label="This is taking longer than usual. Reload the page"
          className="rise flex h-12 w-12 items-center justify-center rounded-full border border-border text-chalk transition hover:rotate-45 hover:border-amber">
          <RotateCw size={20} />
        </button>
      )}
    </div>
  )
}
