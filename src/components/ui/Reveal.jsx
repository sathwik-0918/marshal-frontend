import { useEffect, useRef, useState } from 'react'

// Content glides in as it is scrolled to.
export default function Reveal({ children, delay = 0, className = '' }) {
  const ref = useRef(null)
  const [seen, setSeen] = useState(() => !('IntersectionObserver' in window))
  useEffect(() => {
    if (seen) return undefined
    const watch = new IntersectionObserver(([entry]) => entry.isIntersecting && setSeen(true), { rootMargin: '0px 0px -40px' })
    watch.observe(ref.current)
    return () => watch.disconnect()
  }, [seen])
  return (
    <div ref={ref} style={{ transitionDelay: `${delay}ms` }}
      className={`transition duration-700 ${seen ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0'} ${className}`}>
      {children}
    </div>
  )
}
