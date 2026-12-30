// Every slow AI request passes through here: it waits for the assistant to be
// awake, follows the server's progress, and if the phone drops the connection
// (app sent to the background) it collects the finished answer afterwards.
import { doubt, hold, touch, wake } from './engine'
import { estimate, record } from './timings'

const API = '' // same address as the website
const KINDS = {
  timetable: ['Creating your timetable', 90],
  plan: ['Creating your schedule', 45],
  import: ['Reading your file', 60],
  change: ['Working out your change', 30],
  explain: ['Finding the reason', 8],
}
const ROUTES = [
  [/\/(generate|years)\/preview$/, 'timetable'],
  [/\/generate\/(exam|structured\/[^/]+)\/preview$/, 'plan'],
  [/\/(assistant|generate\/assist|generate\/refine|report-problem)$/, 'change'],
  [/\/generate\/(why|explain)$/, 'explain'],
]
export const aiKind = (path, method) => (method === 'POST' ? ROUTES.find(([re]) => re.test(path))?.[1] : null)

let tasks = []
const listeners = new Set()
const set = (next) => { tasks = next; listeners.forEach((f) => f()) }
const update = (id, patch) => set(tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)))
export const subscribe = (f) => { listeners.add(f); return () => listeners.delete(f) }
export const getTasks = () => tasks

// Keep the screen on while working, warn before closing, and say when it is done.
let lock = null
async function holdScreen() {
  if (lock || !tasks.length || document.visibilityState !== 'visible') return
  try {
    const got = await navigator.wakeLock?.request('screen')
    if (!got) return
    if (!tasks.length || lock) { got.release(); return }
    lock = got
    got.addEventListener('release', () => { if (lock === got) lock = null })
  } catch { /* battery saver: carry on without it */ }
}
function releaseScreen() {
  lock?.release().catch(() => {})
  lock = null
}
let title = ''
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return
  if (title) { document.title = title; title = '' }
  holdScreen()
})
window.addEventListener('beforeunload', (event) => {
  if (!tasks.length) return
  event.preventDefault()
  event.returnValue = ''
})
function announce() {
  if (!document.hidden) return
  title ||= document.title
  document.title = '\u2713 Your result is ready'
  navigator.vibrate?.(200)
}

const sleep = (ms) => new Promise((done) => setTimeout(done, ms))

// Counts tries rather than clock time: phones freeze timers in the background.
async function collect(id, look, lostError) {
  let misses = 0
  for (let tries = 0; tries < 150; tries += 1) {
    await sleep(3000)
    let job
    try {
      job = await look(id)
    } catch (err) {
      if (err.status === 404) break
      continue // still offline
    }
    if (job?.state === 'done') {
      if (job.status < 400) return job.body
      throw Object.assign(new Error(job.body?.error || 'That did not work. Please try again.'), { status: job.status })
    }
    if ((!job || job.state === 'unknown') && ++misses >= 3) break
  }
  throw lostError
}

export async function runTask(kind, send, look) {
  const id = window.crypto?.randomUUID?.() || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
  const [name, seconds] = KINDS[kind]
  set([...tasks, { id, title: name, phase: 'waking', startedAt: Date.now(), expected: estimate(kind, seconds * 1000) }])
  hold(1)
  holdScreen()
  let poll
  try {
    const asked = Date.now()
    await wake()
    const began = Date.now()
    update(id, { phase: 'working', startedAt: began, waited: began - asked > 1200 })
    const stuck = new AbortController()
    let finished = 0
    poll = setInterval(async () => {
      try {
        const info = await (await fetch(`${API}/api/progress/${id}`, { cache: 'no-store' })).json()
        if (info.finished && ++finished === 4) stuck.abort() // the answer exists but never arrived
        if (info.stage) update(id, { stage: info.stage, done: info.done, total: info.total })
      } catch { /* the next look will do */ }
    }, 2500)
    let result
    try {
      result = await send({ 'X-Job-Id': id }, stuck.signal)
    } catch (err) {
      if (!err.network || !look) throw err
      update(id, { stage: 'Reconnecting to get your result' })
      result = await collect(id, look, err)
    }
    record(kind, Date.now() - began)
    touch()
    announce()
    return result
  } catch (err) {
    doubt()
    throw err
  } finally {
    clearInterval(poll)
    set(tasks.filter((t) => t.id !== id))
    hold(-1)
    if (!tasks.length) releaseScreen()
  }
}
