// How long things really took on this device, so the timers get better with use.
export function load(key) {
  try { return localStorage.getItem(key) } catch { return null }
}
export function save(key, value) {
  try { localStorage.setItem(key, value) } catch { /* private window: estimates just stay default */ }
}
export const estimate = (kind, fallback) => Number(load(`marshal-time-${kind}`)) || fallback
export function record(kind, ms) {
  const old = Number(load(`marshal-time-${kind}`))
  save(`marshal-time-${kind}`, Math.round(old ? old * 0.6 + ms * 0.4 : ms))
}

export const clock = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`

export function left(elapsed, expected) {
  const s = Math.round((expected - elapsed) / 1000)
  if (s <= 0) return 'Taking a little longer than usual, still working'
  if (s < 8) return 'Almost there'
  return s < 60 ? `About ${Math.ceil(s / 5) * 5} seconds left` : `About ${Math.ceil(s / 60)} min left`
}
