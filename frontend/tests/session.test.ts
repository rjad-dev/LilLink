import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createSession, type Lock } from '../src/api/session.ts'

type Call = { url: string; authorization?: string }
type Handler = (call: Call) => Response | Promise<Response>

const user = { id: '1', email: 'a@b.co' }
const ok = (accessToken = 'new') => Response.json({ success: true, data: { accessToken, user }, error: null })
const fail = (status: number) =>
  Response.json({ success: false, data: null, error: { message: 'nope' } }, { status })

// Signed in with the token "old"; `handle` answers every request after that.
async function setup(handle: Handler) {
  const calls: Call[] = []
  let signedIn = false
  let tail: Promise<unknown> = Promise.resolve()
  const lock: Lock = (task) => {
    const result = tail.then(task)
    tail = result.catch(() => {})
    return result
  }
  const session = createSession({
    apiUrl: 'http://api',
    lock,
    fetch: async (input, init) => {
      if (!signedIn) return ok('old')
      const call = {
        url: String(input).replace('http://api', ''),
        authorization: new Headers(init?.headers).get('authorization') ?? undefined,
      }
      calls.push(call)
      return handle(call)
    },
  })
  await session.verifyMagicLink('link')
  signedIn = true
  let ended = 0
  session.onSessionEnd(() => ended++)
  const count = (url: string) => calls.filter((c) => c.url === url).length
  return { session, calls, count, ended: () => ended }
}

const expiring: Handler = ({ url, authorization }) =>
  url === '/auth/refresh' || authorization === 'Bearer new' ? ok() : fail(401)

test('retries once after refreshing', async () => {
  const { session, calls } = await setup(expiring)
  assert.equal((await session.authFetch('/me')).status, 200)
  assert.deepEqual(calls.map((c) => c.url), ['/me', '/auth/refresh', '/me'])
  assert.equal(calls[2].authorization, 'Bearer new')
})

test('concurrent 401s share one refresh', async () => {
  const { session, count } = await setup(expiring)
  await Promise.all([session.authFetch('/me'), session.authFetch('/me')])
  assert.equal(count('/auth/refresh'), 1)
})

test('late 401 reuses the newer token', async () => {
  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  const { session, count } = await setup(async (call) => {
    if (call.url === '/slow' && call.authorization === 'Bearer old') await held
    return expiring(call)
  })
  const slow = session.authFetch('/slow')
  await session.authFetch('/me')
  release()
  assert.equal((await slow).status, 200)
  assert.equal(count('/auth/refresh'), 1)
})

test('second 401 is returned', async () => {
  const { session, count } = await setup(({ url }) => (url === '/auth/refresh' ? ok() : fail(401)))
  assert.equal((await session.authFetch('/me')).status, 401)
  assert.equal(count('/me'), 2)
  assert.equal(count('/auth/refresh'), 1)
})

test('non-401 does not refresh', async () => {
  const { session, count } = await setup(() => fail(500))
  assert.equal((await session.authFetch('/me')).status, 500)
  assert.equal(count('/auth/refresh'), 0)
})

test('rejected refresh ends the session', async () => {
  const { session, calls, ended } = await setup(() => fail(401))
  await assert.rejects(session.authFetch('/me'))
  assert.equal(ended(), 1)
  await session.requestMagicLink(user.email).catch(() => {})
  assert.equal(calls.at(-1)?.authorization, undefined)
})

test('refresh failure keeps the session', async () => {
  const failures: Handler[] = [
    () => {
      throw new TypeError('offline')
    },
    () => fail(500),
    () => new Response('<html>', { status: 502 }),
  ]
  for (const failure of failures) {
    const { session, calls, ended } = await setup((call) =>
      call.url === '/auth/refresh' ? failure(call) : fail(401),
    )
    await assert.rejects(session.authFetch('/me'))
    assert.equal(ended(), 0)
    await session.authFetch('/me').catch(() => {})
    assert.equal(calls.at(-2)?.authorization, 'Bearer old')
  }
})

test('auth routes never refresh', async () => {
  const { session, count } = await setup(() => fail(401))
  await assert.rejects(session.verifyMagicLink('x'))
  await assert.rejects(session.logout())
  assert.equal(count('/auth/refresh'), 0)
})

test('logout waits for a pending refresh', async () => {
  const { session, calls } = await setup(() => ok())
  await Promise.all([session.refreshSession(), session.logout()])
  assert.deepEqual(calls.map((c) => c.url), ['/auth/refresh', '/auth/logout'])
  assert.equal(calls[1].authorization, 'Bearer new')
  await session.requestMagicLink(user.email)
  assert.equal(calls.at(-1)?.authorization, undefined)
})

test('request returns the data and strips the field prefix from errors', async () => {
  const { session } = await setup(({ url }) =>
    url === '/links'
      ? Response.json({ success: true, data: { links: [] }, error: null })
      : Response.json({ success: false, data: null, error: { message: 'body.url: A URL is required' } }, { status: 400 }),
  )
  assert.deepEqual(await session.request('/links'), { links: [] })
  await assert.rejects(session.request('/nope', { method: 'POST', body: {} }), { message: 'A URL is required' })
})

test('request refreshes after a 401 like authFetch', async () => {
  const { session, count } = await setup(({ url, authorization }) =>
    url === '/auth/refresh'
      ? ok()
      : authorization === 'Bearer new'
        ? Response.json({ success: true, data: 'done', error: null })
        : fail(401),
  )
  assert.equal(await session.request('/links'), 'done')
  assert.equal(count('/auth/refresh'), 1)
})
