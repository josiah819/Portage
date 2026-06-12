// Tiny typed fetch client. Every mutation carries the X-Portage header
// (CSRF shield) and bubbles server error messages as Error.message.

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

interface Opts {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
}

export async function api<T = { ok: true }>(path: string, opts: Opts = {}): Promise<T> {
  const res = await fetch('/api' + path, {
    method: opts.method || (opts.body !== undefined ? 'POST' : 'GET'),
    headers: {
      'X-Portage': '1',
      ...(opts.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    credentials: 'same-origin',
  })
  let data: any = null
  try {
    data = await res.json()
  } catch {
    /* non-JSON (shouldn't happen) */
  }
  if (!res.ok) throw new ApiError(res.status, data?.error || `Request failed (${res.status})`)
  return data as T
}

export const get = <T>(path: string) => api<T>(path)
export const post = <T = { ok: true }>(path: string, body?: unknown) => api<T>(path, { method: 'POST', body: body ?? {} })
export const put = <T = { ok: true }>(path: string, body?: unknown) => api<T>(path, { method: 'PUT', body: body ?? {} })
export const patch = <T = { ok: true }>(path: string, body?: unknown) => api<T>(path, { method: 'PATCH', body: body ?? {} })
export const del = <T = { ok: true }>(path: string) => api<T>(path, { method: 'DELETE' })
