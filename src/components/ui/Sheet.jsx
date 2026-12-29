import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'

// Slides up from the bottom on phones and in from the right on larger screens.
export default function Sheet({ title, onClose, children }) {
  const panel = useRef(null)
  useEffect(() => {
    const before = document.activeElement
    panel.current?.focus()
    return () => before?.focus?.()
  }, [])
  useEffect(() => {
    const key = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [onClose])

  return createPortal(
    <div className="fixed inset-0 z-[65] flex items-end justify-center bg-black/60 sm:items-stretch sm:justify-end" onClick={onClose}>
      <div ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}
        className="sheet max-h-[85dvh] w-full overflow-y-auto rounded-t-2xl border border-border bg-panel p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] text-chalk outline-none sm:max-h-none sm:w-96 sm:rounded-none sm:rounded-l-2xl">
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-border sm:hidden" />
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="flex h-11 w-11 items-center justify-center rounded-full text-mist hover:bg-panel-raised hover:text-chalk"><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  )
}
