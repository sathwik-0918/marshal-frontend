import { expired } from '../lib/auth';
import { request } from '../lib/request';
import { aiKind, runTask } from '../lib/tasks';

// Deliberately NOT wrapped in useCallback — callers only ever invoke
// this immediately inside an effect, never store it as a dependency
// that would re-trigger that effect every render.
export function useApi() {
  return async function apiFetch(path, options = {}) {
    const { timeout, signal, ...rest } = options;
    async function send(to, init, extra, limits) {
      const headers = { 'Content-Type': 'application/json', ...init.headers, ...extra };
      try {
        return await request(to, { ...init, headers }, limits);
      } catch (err) {
        if (err.status === 401) expired(); // the sign-in ran out: show the sign-in page
        throw err;
      }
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
