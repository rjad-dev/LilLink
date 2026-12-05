# Automatic Session Refresh Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Renew an expired access token without the user noticing.

**Architecture:** Session logic moves into a dependency-free factory, `session.ts`, so Node can test it with a fake `fetch` and lock. `auth.ts` stays the public entry point and wires in the real ones.

**Tech Stack:** React 19, TypeScript, Web Locks, `node:test` (Node 22.19, no new dependencies).

**Spec:** `docs/superpowers/specs/2026-12-05-auto-refresh-design.md`

## Global Constraints

- Frontend only. No backend changes, no new dependencies, no refresh timer, no placeholder `/me` call.
- The access token stays in memory only.
- `/magic-link`, `/verify`, `/refresh`, `/logout` never trigger a refresh.
- Do not commit: the existing auth work is uncommitted and no commit was requested.
- Paths below are relative to `frontend/`.

## Review Focus

1. A 401 that arrives after another request already refreshed: retry with the new token, no second refresh.
2. The retry also returns 401: return it, no loop.
3. Logout during a refresh: the user ends signed out.
4. Refresh fails with a network error, 500 or non-JSON body: stay signed in and surface an error.
5. No `navigator.locks` (plain HTTP on a non-localhost host): refresh still works.

---

### Task 1: Session logic

**Files:**
- Create: `src/api/session.ts` (no imports; `erasableSyntaxOnly` applies)
- Test: `tests/session.test.ts`

**Interfaces (Produces):**

```ts
export type User = { id: string; email: string }
export type Lock = <T>(task: () => Promise<T>) => Promise<T>
export function createSession(deps: { apiUrl: string; fetch: typeof fetch; lock: Lock }): {
  requestMagicLink(email: string): Promise<unknown>
  verifyMagicLink(token: string): Promise<{ accessToken: string; user: User }>
  refreshSession(): Promise<{ accessToken: string; user: User }>
  logout(): Promise<void>
  authFetch(path: string, init?: RequestInit): Promise<Response>  // path is relative to apiUrl
  onSessionEnd(listener: () => void): () => void                  // returns unsubscribe
}
```

Behavior:
- Every request uses `credentials: 'include'` and sends the Bearer token when one is held.
- `authFetch` on 401: if the held token differs from the one it sent, retry; otherwise `refreshSession()` then retry. One retry only. A failed refresh rejects `authFetch`.
- `refreshSession` shares one pending promise and runs its request inside `lock`. On a 401 it clears the token and calls the listeners, then rejects. Any other failure only rejects.
- `logout` runs inside `lock`, and clears the token on success.

- [ ] **Step 1: Write the failing tests**

Helpers in the test file: a fake `fetch` that records `{ url, authorization }` and answers from a per-test handler; a promise-chain `lock` that serializes tasks.

| Test | Assertions |
|---|---|
| `retries once after refreshing` | `/me` 401 then 200: status 200; calls are `/me`, `/auth/refresh`, `/me`; retry sends `Bearer new` |
| `concurrent 401s share one refresh` | two `authFetch` calls: exactly 1 refresh |
| `late 401 reuses the newer token` | second call's 401 is released after the first finished: exactly 1 refresh |
| `second 401 is returned` | `/me` always 401: status 401; 2 `/me` calls, 1 refresh |
| `non-401 does not refresh` | `/me` 500: 0 refreshes |
| `rejected refresh ends the session` | refresh 401: rejects; listener called once; next request has no `authorization` |
| `refresh failure keeps the session` | for a thrown `TypeError`, a JSON 500 and an HTML 502: rejects; listener not called; next request still sends the old token |
| `auth routes never refresh` | `/auth/verify` and `/auth/logout` answering 401: 0 refreshes |
| `logout waits for a pending refresh` | start refresh, then logout: logout request comes second and sends `Bearer new`; afterwards no `authorization` is sent |

- [ ] **Step 2: Verify they fail**

Run: `node --experimental-strip-types --test tests/session.test.ts`
Expected: FAIL, cannot find `../src/api/session.ts`

- [ ] **Step 3: Implement `createSession`** with the signature and behavior above.

- [ ] **Step 4: Verify they pass**

Run: same command. Expected: 9 tests pass, 0 fail.

### Task 2: Wire it into the app

**Files:**
- Modify: `src/api/auth.ts` (whole file), `src/App.tsx` (session effect), `package.json` (scripts)

**Interfaces:** Consumes `createSession`. `auth.ts` re-exports `User` and the six functions, so existing imports keep working.

- [ ] **Step 1: Rewrite `auth.ts`** to call `createSession` once with `env.apiUrl`, `window.fetch` bound to `window`, and a lock using `navigator.locks.request('lillink-session', task)`, or `task()` directly when `navigator.locks` is undefined.
- [ ] **Step 2: In `App.tsx`**, add an effect that subscribes `onSessionEnd(() => setUser(null))` and returns the unsubscribe.
- [ ] **Step 3: Add** `"test": "node --experimental-strip-types --test tests/*.test.ts"` to `package.json`.
- [ ] **Step 4: Verify**

Run: `npm test && npm run build && npm run lint`
Expected: 9 tests pass, build succeeds, no new lint warnings.

The no-`navigator.locks` fallback (Review Focus 5) lives in this wiring and has no automated test; check it by reading the code.
