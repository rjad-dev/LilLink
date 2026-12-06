export type User = { id: string; email: string }
type Session = { accessToken: string; user: User }

// Runs one task at a time, across tabs where the browser supports it.
export type Lock = <T>(task: () => Promise<T>) => Promise<T>

class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

export function createSession(deps: { apiUrl: string; fetch: typeof fetch; lock: Lock }) {
  // Kept in memory only, so it is not readable from storage.
  let accessToken: string | null = null
  // Refresh tokens are single use, so concurrent callers must share one request.
  let pending: Promise<Session> | null = null
  const endListeners = new Set<() => void>()

  function send(path: string, init: RequestInit = {}) {
    const headers = new Headers(init.headers)
    if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`)
    return deps.fetch(`${deps.apiUrl}${path}`, { ...init, headers, credentials: 'include' })
  }

  // Returns the data of a successful API response and throws an ApiError otherwise.
  async function unwrap<T>(res: Response): Promise<T> {
    const json = await res.json()
    // The API names the invalid field ("body.url: ..."), which users do not need to see.
    if (!json.success) throw new ApiError(json.error.message.replace(/^(body|query|params)\.[\w.]+: /, ''), res.status)
    return json.data
  }

  // For the auth routes. These never trigger a refresh.
  async function post<T>(path: string, body: unknown = {}): Promise<T> {
    const res = await send(`/auth${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    return unwrap<T>(res)
  }

  function keepToken(session: Session) {
    accessToken = session.accessToken
    return session
  }

  function refreshSession() {
    pending ??= deps
      .lock(() =>
        post<Session>('/refresh').then(keepToken, (err) => {
          if (err instanceof ApiError && err.status === 401) {
            accessToken = null
            endListeners.forEach((listener) => listener())
          }
          throw err
        }),
      )
      .finally(() => (pending = null))
    return pending
  }

  // For protected routes: on a 401, refreshes the session and retries once.
  async function authFetch(path: string, init?: RequestInit) {
    const sentToken = accessToken
    const res = await send(path, init)
    if (res.status !== 401) return res

    // Another request may have refreshed while this one was in flight.
    if (accessToken === sentToken) await refreshSession()
    return send(path, init)
  }

  return {
    requestMagicLink: (email: string) => post('/magic-link', { email }),
    verifyMagicLink: (token: string) => post<Session>('/verify', { token }).then(keepToken),
    refreshSession,

    // Locked so that a refresh in flight cannot sign the user back in afterwards.
    logout: () =>
      deps.lock(async () => {
        await post('/logout')
        accessToken = null
      }),

    authFetch,

    // authFetch for JSON routes: returns the response data, or throws the API's error message.
    async request<T>(path: string, { method = 'GET', body }: { method?: string; body?: unknown } = {}) {
      const res = await authFetch(path, {
        method,
        ...(body !== undefined && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
      })
      return unwrap<T>(res)
    },

    onSessionEnd(listener: () => void) {
      endListeners.add(listener)
      return () => void endListeners.delete(listener)
    },
  }
}
