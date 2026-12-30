// Is the AI assistant awake? One small store shared by the whole page.
// The free host may ignore wake-up calls made by another server, so the
// browser itself also knocks on the assistant's door.
import { load, record, save } from './timings'

const API = '' // same address as the website
const DIRECT = import.meta.env.VITE_ML_URL
const FRESH = 9 * 60 * 1000
const GIVE_UP = 5 * 60 * 1000
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))

let snapshot = { status: 'checking', since: Date.now(), woke: false }
const listeners = new Set()
const set = (patch) => { snapshot = { ...snapshot, ...patch }; listeners.forEach((f) => f()) }
export const subscribe = (f) => { listeners.add(f); return () => listeners.delete(f) }
export const getEngine = () => snapshot

let readyAt = 0
let waking = null
let busy = 0
export const hold = (n) => { busy += n }
export const touch = () => { readyAt = Date.now() }
export const doubt = () => { readyAt = 0 } // something failed: look again next time

const door = () => (DIRECT ? `${DIRECT.replace(/\/+$/, '')}/health` : load('marshal-wake'))
const knock = (url) => { if (url) fetch(url, { mode: 'no-cors', cache: 'no-store' }).catch(() => {}) }

// Same as opening the assistant's link by hand, in an invisible frame.
function visit(url) {
  if (!url || !document.body) return
  const frame = document.createElement('iframe')
  frame.src = url
  frame.title = 'Waking the assistant'
  frame.tabIndex = -1
  frame.setAttribute('aria-hidden', 'true')
  frame.setAttribute('sandbox', '')
  frame.style.display = 'none'
  document.body.appendChild(frame)
  setTimeout(() => frame.remove(), 50000)
}

async function status() {
  const stop = new AbortController()
  const timer = setTimeout(() => stop.abort(), 15000)
  try {
    const res = await fetch(`${API}/api/status`, { cache: 'no-store', signal: stop.signal })
    if (res.status === 404) return { engine: 'ready' } // older server: nothing to wait for
    return await res.json()
  } catch {
    return {}
  } finally {
    clearTimeout(timer)
  }
}

export function wake() {
  if (Date.now() - readyAt < FRESH) return Promise.resolve()
  waking ||= (async () => {
    const started = Date.now()
    if (snapshot.status !== 'ready') set({ status: 'checking', since: started })
    let knocked = 0
    let spent = 0 // only time the page was really running
    let visited = 0
    while (spent < GIVE_UP) {
      const turn = Date.now()
      if (Date.now() - knocked > 25000 && door()) { knock(door()); knocked = Date.now() }
      const body = await status()
      if (body.wakeUrl && !DIRECT && body.wakeUrl !== load('marshal-wake')) {
        save('marshal-wake', body.wakeUrl)
        knocked = 0
      }
      if (body.engine === 'ready') {
        const took = Date.now() - started
        const slept = took > 8000
        if (slept) record('wake', took)
        readyAt = Date.now()
        set({ status: 'ready', woke: slept })
        return
      }
      if (snapshot.status !== 'waking') set({ status: 'waking', since: started })
      if (Date.now() - visited > 60000 && door()) { visit(door()); visited = Date.now() }
      await sleep(4000)
      spent += Math.min(Date.now() - turn, 25000)
    }
    set({ status: 'stuck' })
    throw new Error('The assistant did not wake up. Check your internet connection and try again.')
  })().finally(() => { waking = null })
  return waking
}

export const retry = () => { readyAt = 0; set({ status: 'checking', since: Date.now() }); wake().catch(() => {}) }

// Keeps both free servers awake only while somebody is really using the page.
export function keepAwake() {
  let used = Date.now()
  const active = () => {
    const idle = Date.now() - used
    used = Date.now()
    if (idle > FRESH) wake().catch(() => {})
  }
  window.addEventListener('pointerdown', active)
  window.addEventListener('keydown', active)
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') active() })
  setInterval(() => {
    if (busy || document.visibilityState !== 'visible' || Date.now() - used > 30 * 60 * 1000) return
    readyAt = 0
    wake().catch(() => {})
  }, 8 * 60 * 1000)
}
