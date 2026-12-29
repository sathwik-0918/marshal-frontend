import { useAuth } from '@clerk/clerk-react';
import { request } from '../lib/request';
import { aiKind, runTask } from '../lib/tasks';

const API_URL = import.meta.env.VITE_API_URL;

// Deliberately NOT wrapped in useCallback — callers only ever invoke
// this immediately inside an effect, never store it as a dependency
// that would re-trigger that effect every render.
export function useApi() {
  const { getToken } = useAuth();

  return async function apiFetch(path, options = {}) {
    const { timeout, signal, ...rest } = options;
    async function send(to, init, extra, limits) {
      // Read the sign-in token now, after any wake-up wait: it expires in about a minute.
      const token = await getToken().catch(() => null);
      const headers = { 'Content-Type': 'application/json', ...init.headers, ...extra };
      if (token) headers.Authorization = `Bearer ${token}`;
      return request(`${API_URL}${to}`, { ...init, headers }, limits);
    }

    const kind = aiKind(path, rest.method);
    if (kind) {
      return runTask(
        kind,
        (extra, abort) => send(path, rest, extra, { signal: abort, timeout: 8 * 60000 }),
        (id) => send(`/api/jobs/${id}`, {}, {}, { timeout: 30000 }),
      );
    }
    const quick = !rest.method || rest.method === 'GET';
    return send(path, rest, {}, { signal, timeout: timeout || (quick ? 90000 : 300000) });
  };
}
