import { env } from '../config/env'
import { createSession, type Lock } from './session'

export type { User } from './session'

// navigator.locks is missing on plain HTTP outside localhost.
const lock: Lock = (task) => (navigator.locks ? navigator.locks.request('lillink-session', task) : task())

export const { requestMagicLink, verifyMagicLink, refreshSession, logout, authFetch, request, onSessionEnd } = createSession({
  apiUrl: env.apiUrl,
  fetch: window.fetch.bind(window),
  lock,
})
