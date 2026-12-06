import { useEffect, useState, type FormEvent } from 'react'
import { createLink, deleteLink, listLinks, type Link } from '../api/links'
import Analytics from './Analytics'
import { CheckIcon, CopyIcon, DeleteIcon, OpenIcon, StatsIcon } from './icons'
import { iconButton, input, primaryButton } from '../ui'


export default function Links() {
  const [links, setLinks] = useState<Link[]>([])
  const [url, setUrl] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(true)
  const [copied, setCopied] = useState<string | null>(null)
  const [statsFor, setStatsFor] = useState<string | null>(null)

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError('')
    try {
      await action()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong')
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    listLinks()
      .then(setLinks)
      .catch((err) => setError(err instanceof Error ? err.message : 'Something went wrong'))
      .finally(() => setBusy(false))
  }, [])

  const submit = (event: FormEvent) => {
    event.preventDefault()
    run(async () => {
      const link = await createLink(url)
      setLinks((current) => [link, ...current])
      setUrl('')
    })
  }

  const remove = (id: string) =>
    run(async () => {
      await deleteLink(id)
      setStatsFor((current) => (current === id ? null : current))
      setLinks((current) => current.filter((link) => link.id !== id))
    })

  async function copy(link: Link) {
    await navigator.clipboard.writeText(link.shortUrl)
    setCopied(link.id)
    setTimeout(() => setCopied((id) => (id === link.id ? null : id)), 1500)
  }

  return (
    <section className="flex flex-col gap-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">Shorten a link</h2>
        <p className="mt-1 text-sm text-slate-500">Paste a long URL and get a short one to share.</p>
      </div>

      <form className="flex flex-col gap-2 sm:flex-row" onSubmit={submit}>
        <input
          type="url"
          required
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://example.com/a-very-long-link"
          className={input}
        />
        <button className={`${primaryButton} shrink-0`} disabled={busy}>
          Shorten
        </button>
      </form>

      {error && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      <div>
        <h3 className="mb-2 text-sm font-medium text-slate-500">Your links{links.length > 0 && ` (${links.length})`}</h3>
        <ul className="flex flex-col gap-2">
          {links.map((link) => (
            <li
              key={link.id}
              className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm transition hover:border-slate-300"
            >
              <div className="flex items-center gap-1.5">
                <div className="mr-2 min-w-0 flex-1">
                  <a
                    href={link.shortUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="block truncate font-medium text-slate-900 underline hover:text-slate-600"
                  >
                    {link.shortUrl}
                  </a>
                  <p className="truncate text-sm text-slate-500" title={link.targetUrl}>
                    {link.targetUrl}
                  </p>
                </div>
                <button
                  className={`${iconButton} ${statsFor === link.id ? 'bg-slate-100' : ''}`}
                  aria-label="Stats"
                  title="Stats"
                  aria-expanded={statsFor === link.id}
                  onClick={() => setStatsFor(statsFor === link.id ? null : link.id)}
                >
                  <StatsIcon />
                </button>
                <button
                  className={iconButton}
                  aria-label={copied === link.id ? 'Copied' : 'Copy short link'}
                  title={copied === link.id ? 'Copied' : 'Copy short link'}
                  onClick={() => copy(link)}
                >
                  {copied === link.id ? <CheckIcon /> : <CopyIcon />}
                </button>
                <a
                  className={iconButton}
                  href={link.shortUrl}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Open short link"
                  title="Open short link"
                >
                  <OpenIcon />
                </a>
                <button
                  className={`${iconButton} hover:border-red-300 hover:bg-red-50 hover:text-red-700`}
                  aria-label="Delete"
                  title="Delete"
                  disabled={busy}
                  onClick={() => remove(link.id)}
                >
                  <DeleteIcon />
                </button>
              </div>
              {statsFor === link.id && (
                <div className="mt-3 border-t border-slate-100 pt-3">
                  <Analytics linkId={link.id} />
                </div>
              )}
            </li>
          ))}
          {busy && links.length === 0 && <li className="py-6 text-center text-sm text-slate-500">Loading…</li>}
          {!busy && links.length === 0 && (
            <li className="rounded-xl border border-dashed border-slate-300 py-8 text-center text-sm text-slate-500">
              No links yet. Your short links will show up here.
            </li>
          )}
        </ul>
      </div>
    </section>
  )
}
