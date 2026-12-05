import { useEffect, useState, type FormEvent } from 'react'
import { logout, onSessionEnd, refreshSession, requestMagicLink, verifyMagicLink, type User } from './api/auth'

const linkToken =
  window.location.pathname === '/auth/verify' ? new URLSearchParams(window.location.search).get('token') : null

const button = 'rounded bg-slate-800 px-4 py-2 text-white disabled:opacity-50'

function App() {
  const [user, setUser] = useState<User | null>(null)
  const [token, setToken] = useState(linkToken)
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(!linkToken)

  useEffect(() => onSessionEnd(() => setUser(null)), [])

  // Restore the session from the refresh cookie on page load.
  useEffect(() => {
    if (linkToken) return
    refreshSession()
      .then((session) => setUser(session.user))
      .catch(() => {})
      .finally(() => setBusy(false))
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
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-50">
      <h1 className="text-3xl font-semibold text-slate-800">LilLink</h1>

      {user ? (
        <>
          <p>Signed in as {user.email}</p>
          <button className={button} disabled={busy} onClick={signOut}>
            Log out
          </button>
        </>
      ) : token ? (
        <button className={button} disabled={busy} onClick={confirm}>
          Confirm login
        </button>
      ) : (
        <form className="flex gap-2" onSubmit={submit}>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="rounded border border-slate-300 px-3 py-2"
          />
          <button className={button} disabled={busy}>
            Send magic link
          </button>
        </form>
      )}

      {message && <p role="status">{message}</p>}
    </div>
  )
}

export default App
