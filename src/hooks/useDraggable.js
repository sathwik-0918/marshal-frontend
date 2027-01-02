import { useCallback } from 'react'

const EDGE = 4
const within = (v, low, high) => Math.min(Math.max(v, low), Math.max(low, high))

// Lets a floating box be dragged anywhere on screen, by mouse, finger or arrow keys.
// The place is remembered, and the box is always pulled back inside the screen.
export default function useDraggable(key) {
  return useCallback((node) => {
    if (!node) return undefined
    const store = `marshal-box-${key}`
    let want = { x: 0, y: 0 } // where the person put it
    let at = { x: 0, y: 0 } // where it is, after keeping it on screen
    let drag = null
    try {
      const saved = JSON.parse(localStorage.getItem(store))
      if (Number.isFinite(saved?.x) && Number.isFinite(saved?.y)) want = saved
    } catch { /* private mode or nothing saved */ }

    const place = () => {
      const box = node.getBoundingClientRect()
      if (!box.width) return
      const left = box.left - at.x
      const top = box.top - at.y
      at = {
        x: within(want.x, EDGE - left, window.innerWidth - EDGE - box.width - left),
        y: within(want.y, EDGE - top, window.innerHeight - EDGE - box.height - top),
      }
      node.style.translate = `${at.x}px ${at.y}px`
    }
    const save = () => {
      want = at
      try { localStorage.setItem(store, JSON.stringify(at)) } catch { /* not saved */ }
    }
    const down = (e) => {
      if (e.button || e.target.closest('button, a, input, select, textarea')) return
      drag = { x: e.clientX - at.x, y: e.clientY - at.y }
      node.setPointerCapture(e.pointerId)
      node.style.cursor = 'grabbing'
    }
    const move = (e) => {
      if (!drag) return
      want = { x: e.clientX - drag.x, y: e.clientY - drag.y }
      place()
    }
    const up = () => {
      if (!drag) return
      drag = null
      node.style.cursor = 'grab'
      save()
    }
    const arrows = (e) => {
      const step = { ArrowLeft: [-16, 0], ArrowRight: [16, 0], ArrowUp: [0, -16], ArrowDown: [0, 16] }[e.key]
      if (!step || e.target !== node) return
      e.preventDefault()
      want = { x: at.x + step[0], y: at.y + step[1] }
      place()
      save()
    }

    node.tabIndex = 0
    node.title = 'Drag to move this box'
    Object.assign(node.style, { cursor: 'grab', touchAction: 'none', userSelect: 'none' })
    place()
    const events = { pointerdown: down, pointermove: move, pointerup: up, pointercancel: up, keydown: arrows }
    Object.entries(events).forEach(([name, f]) => node.addEventListener(name, f))
    window.addEventListener('resize', place)
    const sized = new ResizeObserver(place) // the box grows and shrinks as the work goes on
    sized.observe(node)
    return () => {
      Object.entries(events).forEach(([name, f]) => node.removeEventListener(name, f))
      window.removeEventListener('resize', place)
      sized.disconnect()
    }
  }, [key])
}
