import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import Links from './components/Links'
import { input, primaryButton, secondaryButton } from './ui'
import { logout, onSessionEnd, refreshSession, requestMagicLink, verifyMagicLink, type User } from './api/auth'

const linkToken =
  window.location.pathname === '/auth/verify' ? new URLSearchParams(window.location.search).get('token') : null

function App() {
  const [user, setUser] = useState<User | null>(null)
  const [token, setToken] = useState(linkToken)
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [restoring, setRestoring] = useState(!linkToken)

  useEffect(() => onSessionEnd(() => setUser(null)), [])

  // Restore the session from the refresh cookie on page load.
  useEffect(() => {
    if (linkToken) return
    refreshSession()
      .then((session) => setUser(session.user))
      .catch(() => {})
      .finally(() => setRestoring(false))
  }, [])

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setMessage('')
    try {
      await action()
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Something went wrong')
    } finally {
      setBusy(false)
    }
  }

  function leaveVerifyPage() {
    window.history.replaceState(null, '', '/')
    setToken(null)
  }

  // A click is required so that email scanners opening the link don't use it up.
  const confirm = () =>
    run(async () => {
      try {
        setUser((await verifyMagicLink(token!)).user)
      } finally {
        leaveVerifyPage()
      }
    })

  const submit = (event: FormEvent) => {
    event.preventDefault()
    run(async () => {
      await requestMagicLink(email)
      setMessage('Check your email for a login link')
    })
  }

  const signOut = () =>
    run(async () => {
      await logout()
      setUser(null)
    })

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          <h1 className="text-lg font-semibold tracking-tight">LilLink</h1>
          {user && (
            <div className="flex items-center gap-3">
              <span className="hidden text-sm text-slate-500 sm:inline">{user.email}</span>
              <button className={secondaryButton} disabled={busy} onClick={signOut}>
                Log out
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto flex max-w-2xl flex-col gap-4 px-4 py-10">
        {user ? (
          <Links />
        ) : token ? (
          <Card title="Confirm your login" text="Click below to finish signing in.">
            <button className={primaryButton} disabled={busy} onClick={confirm}>
              Confirm login
            </button>
          </Card>
        ) : restoring ? (
          <p className="py-10 text-center text-sm text-slate-500">Loading…</p>
        ) : (
          <Card title="Sign in" text="No password needed. We'll email you a link that signs you in.">
            <form className="flex flex-col gap-3 sm:flex-row" onSubmit={submit}>
              <input
                type="email"
                required
                autoFocus
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className={input}
              />
              <button className={`${primaryButton} shrink-0`} disabled={busy}>
                {busy ? 'Sending…' : 'Send magic link'}
              </button>
            </form>
          </Card>
        )}

        {message && (
          <p role="status" className="rounded-lg bg-slate-100 px-3 py-2 text-center text-sm text-slate-700">
            {message}
          </p>
        )}
      </main>
    </div>
  )
}

function Card({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <div>
        <h2 className="text-xl font-semibold">{title}</h2>
        <p className="mt-1 text-sm text-slate-500">{text}</p>
      </div>
      {children}
    </section>
  )
}

export default App
