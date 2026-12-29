// Every slow AI request passes through here: it waits for the assistant to be
// awake, then follows the server's progress until the answer arrives.
import { doubt, hold, touch, wake } from './engine'
import { estimate, record } from './timings'

const API = import.meta.env.VITE_API_URL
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

export async function runTask(kind, send) {
  const id = window.crypto?.randomUUID?.() || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
  const [title, seconds] = KINDS[kind]
  set([...tasks, { id, title, phase: 'waking', startedAt: Date.now(), expected: estimate(kind, seconds * 1000) }])
  hold(1)
  let poll
  try {
    const asked = Date.now()
    await wake()
    const began = Date.now()
    update(id, { phase: 'working', startedAt: began, waited: began - asked > 1200 })
    poll = setInterval(async () => {
      try {
        const info = await (await fetch(`${API}/api/progress/${id}`, { cache: 'no-store' })).json()
        if (info.stage) update(id, info)
      } catch { /* the next look will do */ }
    }, 2500)
    const result = await send({ 'X-Job-Id': id })
    record(kind, Date.now() - began)
    touch()
    return result
  } catch (err) {
    doubt()
    throw err
  } finally {
    clearInterval(poll)
    set(tasks.filter((t) => t.id !== id))
    hold(-1)
  }
}
