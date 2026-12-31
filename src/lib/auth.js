// Who is signed in. The sign-in itself lives in a cookie the page cannot read.
import { useSyncExternalStore } from 'react'
import { request } from './request'

let state = { isLoaded: false, isSignedIn: false, user: null }
const listeners = new Set()
const channel = 'BroadcastChannel' in window ? new BroadcastChannel('marshal-auth') : null
let loading = null

// Only a note that this browser signed in before, so opening the site can go straight in.
// It grants nothing: the server still checks the cookie.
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

// Keeps trying while the server wakes, so a slow start never looks like being signed out.
export function refresh() {
  loading ||= (async () => {
    for (let wait = 1000; ; wait = Math.min(wait * 2, 8000)) {
      try {
        set((await request('/api/auth/me', {}, { timeout: 70000 })).user)
        break
      } catch {
        await new Promise((done) => setTimeout(done, wait))
      }
    }
    loading = null
  })()
  return loading
}

// Call after signing in or out, so other open tabs follow.
export function signedIn(user) {
  set(user)
  channel?.postMessage('changed')
}
export const expired = () => state.isSignedIn && signedIn(null)

export async function signOut(everywhere = false) {
  await request(`/api/auth/${everywhere ? 'logout-all' : 'logout'}`, { method: 'POST' })
  signedIn(null)
  window.location.assign('/') // clears everything the previous person had on screen
}

if (channel) channel.onmessage = () => refresh()

function subscribe(listener) {
  listeners.add(listener)
  if (!state.isLoaded) refresh()
  return () => listeners.delete(listener)
}

export const useAuth = () => useSyncExternalStore(subscribe, () => state)
