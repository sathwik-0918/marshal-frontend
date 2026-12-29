import { useAuth } from '@clerk/clerk-react';
import { aiKind, runTask } from '../lib/tasks';

const API_URL = import.meta.env.VITE_API_URL;

// Deliberately NOT wrapped in useCallback — callers only ever invoke
// this immediately inside an effect, never store it as a dependency
// that would re-trigger that effect every render.
export function useApi() {
  const { getToken } = useAuth();

  return async function apiFetch(path, options = {}) {
    async function call(extra) {
      // Read the sign-in token now, after any wake-up wait: it expires in about a minute.
      let token = null;
      try {
        token = await getToken();
      } catch {
        // No active session — proceed as an anonymous request.
      }

      const headers = { 'Content-Type': 'application/json', ...options.headers, ...extra };
      if (token) headers.Authorization = `Bearer ${token}`;

      let res;
      try {
        res = await fetch(`${API_URL}${path}`, { ...options, headers });
      } catch (err) {
        if (err.name === 'AbortError') throw err;
        throw new Error('Could not reach the server. Check your internet connection and try again.');
      }
      const data = await res.json().catch(() => null);

      if (!res.ok) {
        const error = new Error(data?.error || 'Something went wrong on our side. Please try again in a moment.');
        error.status = res.status; // so callers can branch on 403 vs other failures without string-matching messages
        throw error;
      }
      return data;
    }
    const kind = aiKind(path, options.method);
    return kind ? runTask(kind, call) : call();
  };
}
