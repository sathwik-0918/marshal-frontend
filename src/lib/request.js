// One place for every server call: a time limit, and plain messages instead of technical ones.
const lost = () => Object.assign(new Error('The connection dropped. Check your internet and try again.'), { network: true })

export async function request(url, options = {}, { signal, timeout = 90000 } = {}) {
  const stop = new AbortController()
  const abort = () => stop.abort()
  const timer = setTimeout(abort, timeout)
  signal?.addEventListener('abort', abort)
  if (signal?.aborted) abort()
  let res
  let data = null
  try {
    // The server only accepts changes that carry this header, which other websites cannot add.
    res = await fetch(url, { ...options, headers: { ...options.headers, 'X-Marshal': '1' }, signal: stop.signal })
    const json = res.headers.get('content-type')?.includes('json')
    if (json) data = await res.json().catch((err) => { if (res.ok) throw err; return null })
  } catch {
    throw lost() // offline, timed out, or the phone paused the page
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', abort)
  }
  if (res.ok) return data
  const error = new Error(data?.error || 'Something went wrong on our side. Please try again in a moment.')
  error.status = res.status
  error.network = !data && res.status >= 502
  throw error
}
