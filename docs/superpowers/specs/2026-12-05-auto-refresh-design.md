# Automatic session refresh

**Intent:** an expired access token (15 min) is renewed without the user noticing, while the refresh token is valid.

**Goals:** an `authFetch()` helper for protected requests that attaches the token and, on 401, refreshes and retries once. Safe across concurrent calls and tabs.

**Non-goals:** backend changes, a proactive refresh timer, a placeholder `/me` call, refresh-token reuse detection.

**Approaches**
- Refresh on 401 (chosen): works after sleep and in background tabs.
- Timer before expiry: unreliable in sleeping or background tabs, and still needs the 401 fallback.

**Design (frontend only, `frontend/src/api/`)**
- Concurrent callers in one tab share one pending refresh. Across tabs, refresh runs under a `navigator.locks` lock.
- Logout takes the same lock, so a late refresh cannot sign the user back in.
- Refresh returning 401 clears the token and shows the login form. A network error or 500 only surfaces an error.
- `/magic-link`, `/verify`, `/refresh` and `/logout` never trigger a refresh.

**Left to the builder:** names, how the UI is told the session ended, how to test.
