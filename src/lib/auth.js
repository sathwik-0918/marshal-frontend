// Full version: Clerk does the signing in. Same interface as the teacher version,
// so the rest of the app does not care which one is in use. The user object comes
// from our own server, because timetables know people by our id.
import { useSyncExternalStore } from 'react'
import { request } from './request'

let state = { isLoaded: false, isSignedIn: false, user: null }
const listeners = new Set()
let clerkSaysIn = false
let loading = null

const NOTE = 'marshal-signed-in'
export function remembered() {
  try { return localStorage.getItem(NOTE) === '1' } catch { return false }
}
function remember(user) {
  try { user ? localStorage.setItem(NOTE, '1') : localStorage.removeItem(NOTE) } catch { /* private mode */ }
}

function set(user) {
  remember(user)
  state = { isLoaded: true, isSignedIn: Boolean(user), user: user || null }
  listeners.forEach((listener) => listener())
}

// Keeps asking while the server starts.
export function refresh() {
  loading ||= (async () => {
    for (let wait = 1000; clerkSaysIn; wait = Math.min(wait * 2, 8000)) {
      try {
        const token = await window.Clerk?.session?.getToken()
        const { user } = await request('/api/auth/me', token ? { headers: { Authorization: `Bearer ${token}` } } : {}, { timeout: 70000 })
        if (user) { if (clerkSaysIn) set(user); break }
        console.warn('Clerk says you are signed in but the server does not. Check CLERK_SECRET_KEY in express-api/.env.')
      } catch { /* server not up yet */ }
      await new Promise((done) => setTimeout(done, wait))
    }
    loading = null
  })()
  return loading
}

export function fromClerk(signedInNow) {
  clerkSaysIn = signedInNow
  if (signedInNow) refresh()
  else set(null)
}

export const signedIn = (user) => set(user)
export const expired = () => refresh()

export async function signOut() {
  await window.Clerk?.signOut()
  set(null)
  window.location.assign('/')
}

function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useAuth = () => useSyncExternalStore(subscribe, () => state)
