---
description: "⛔ MANDATORY: SpacetimeAuth OIDC login, silent renew, 7-day persistent session retention, and anti-logout rules."
globs: "**/spacetimedb/**,**/pages/Auth*CallbackPage.tsx,**/auth*.ts,**/SpacetimeDBProvider.tsx,**/BackofficeProvider.tsx"
alwaysApply: false
---
# SpacetimeAuth Login, Silent Renew & Session Persistence Rules

These rules prevent sudden logouts during navigation, `refresh_token` rotation races, callback race conditions, and 401 reconnect loops. Every change touching OIDC auth or `SpacetimeDBProvider` MUST obey them.

## 1. Mandatory `UserManager` Configuration (`src/spacetimedb/auth.ts`)
- **Storage:** Both `userStore` and `stateStore` MUST use `WebStorageStateStore({ store: window.localStorage })` (never default `sessionStorage` for `stateStore`, which breaks redirects across tab restores).
- **Scopes & Renewal:**
  - `scope: 'openid profile email offline_access'`
  - `automaticSilentRenew: false` — MUST be `false` because `oidc-client-ts`'s internal `SilentRenewService` calls `manager.signinSilent()` directly, bypassing `renewAuthSession()` and its cross-tab `navigator.locks` lock (burning rotating `refresh_token`s across tabs/reloads). Proactive renewal is wired instead via `manager.events.addAccessTokenExpiring` → `renewAuthSession()`.
  - `accessTokenExpiringNotificationTimeInSeconds: 180` (renew 3 minutes before expiry, not 60s)
  - `silentRequestTimeoutInSeconds: 15`
  - `silent_redirect_uri: SPACETIMEAUTH_SILENT_REDIRECT_URI` (`/auth/silent-callback`)
- **Anti-False-Logout Flags:**
  - `monitorSession: false` — third-party cookie blocking in modern browsers otherwise triggers false `userSignedOut` events while navigating.
  - `loadUserInfo: false` — avoids failing renewals on transient `/oidc/me` errors.

## 2. Serialized Renewal — Never Call `manager.signinSilent()` Directly
SpacetimeAuth rotates single-use `refresh_token` values on every exchange. Two concurrent renewals with the same token invalidate the session with `invalid_grant`.

- ❌ **NEVER** call `manager.signinSilent()` from components, providers, or event handlers.
- ✅ **ALWAYS** call `renewAuthSession()` from `src/spacetimedb/auth.ts`, which:
  1. Deduplicates concurrent in-tab calls (`pendingSilentRenewPromise`).
  2. Acquires a cross-tab Web Lock (`navigator.locks.request('vj_oidc_silent_renew', ...)`).
  3. Re-reads `manager.getUser()` **inside the lock** — if another tab already rotated and stored a fresh token, it returns it immediately without spending the refresh token again.

## 3. Transient vs. Terminal Errors — Never Log Out on Network Hiccups
- ❌ **NEVER** call `applyOidcUser(null)` or `manager.removeUser()` inside a generic `.catch()` of `signinSilent` / `renewAuthSession` / `getUser`.
- ✅ Classify errors via `isTerminalAuthError(err)` (`invalid_grant`, `login_required`, `interaction_required`, `consent_required`, `account_selection_required`, `unauthorized_client`, `invalid_client`).
  - **Transient errors** (offline, `Failed to fetch`, timeout, 5xx): preserve the stored `User` and `refresh_token` intact so `visibilitychange` / `focus` / `online` recovers automatically.
  - **Terminal `refresh_token` rejection or missing `refresh_token`:** Avoid blocking on cross-site hidden iframes by default (SpacetimeAuth uses `SameSite=Lax` cookies and browsers block 3P iframe cookies). Preserve `vj_auth_session_meta` and return `needsTopLevelSso: true` so cold boot / 401 recovery can run a loop-guarded top-level `prompt=none` redirect to the registered `/auth/callback` (sending first-party cookies). Only clear `vj_auth_session_meta` when a top-level `prompt=none` callback authoritatively returns `login_required` (or on explicit logout).

## 4. 7-Day Minimum Retention & Automatic Cache Login
- Maintain a sliding retention window of **at least 7 days** (`AUTH_SESSION_MIN_RETENTION_DAYS = 7` in `src/spacetimedb/config.ts`) tracked in `vj_auth_session_meta` (`{ sub, startedAt, lastActiveAt }`).
- **Explicit Logout Flag (`vj_auth_explicit_logout`):**
  - `logout()` MUST call `clearLocalAuthSession({ explicit: true })`, setting `vj_auth_explicit_logout = '1'`.
  - When `hasExplicitlyLoggedOut()` is `true`, `getStoredAuthUser()` and `renewAuthSession()` MUST return `null` without attempting silent SSO.
  - Explicit login (`startSpacetimeAuthLogin` / `completeSpacetimeAuthCallback`) MUST clear `vj_auth_explicit_logout`.
- **Auto-login from cache:** On startup, if `oidc-client-ts` storage has an expired user (checking BOTH `access_token` expiry AND `id_token` JWT `exp`) — OR even no user while `hasRetainedSessionInCache()` is `true` and `!hasExplicitlyLoggedOut()` — first try serialized `refresh_token` renewal (`renewAuthSession()`), and if `needsTopLevelSso` is returned, trigger a loop-guarded top-level `prompt=none` redirect (`startSilentSsoRedirect()`) to `/auth/callback` on safe non-editor routes.

## 5. Callback Route Rules (`/auth/callback` & `/auth/silent-callback`)
- **`/auth/silent-callback`:** Early-return completely in `SpacetimeDBProvider` (ephemeral iframe).
- **`/auth/callback`:** Skip `getStoredAuthUser()` so it never races `completeSpacetimeAuthCallback()`, **but STILL register** all `manager.events`, `visibilitychange`, `focus`, `online`, and `storage` listeners. Otherwise the tab loses silent renewal protection after SPA `route()` leaves `/auth/callback`.
- **`completeSpacetimeAuthCallback()`:** Must be idempotent (deduplicated per URL) and fall back to `getStoredAuthUser()` if the user reloads `/auth/callback` after the OAuth code was already consumed.

## 6. Tab Resume & Cross-Tab Synchronization
`SpacetimeDBProvider` MUST subscribe to:
- `document` `visibilitychange` + `window` `focus` + `window` `online` → check stored user; renew if expired or within 180s of expiry; recover from cache if retained.
- `window` `storage` → sync fresh tokens when another tab rotates the OIDC user key (`getOidcUserStorageKey()`), and immediately clear in-memory state when another tab sets `AUTH_EXPLICIT_LOGOUT_KEY = '1'`.

## 7. WebSocket Stability & 401 Recovery
- Tie the WebSocket `useEffect` to `authSessionSub` (`authUser?.sub`), **never** to raw `id_token`. Keep the latest JWT in `authTokenRef.current`.
- On SpacetimeDB `onConnectError` with `isSpacetimeDBTokenAuthError(err)` (`401 Unauthorized`):
  - **Authenticated (`targetAuthToken`):** First call `renewAuthSession({ allowIframeFallback: true, force: true })` (guarded against infinite loops) and reconnect with the fresh `id_token`. Only fall back to guest if renewal returns `terminal: true`.
  - **Guest (`spacetimedb_auth_token`):** Clear the stale guest token from `localStorage` once and reconnect immediately as a fresh guest instead of looping on 401.

## 8. Mandatory Verification After Any Auth Change
Run these suites before finishing:
```bash
pnpm exec tsc --noEmit
pnpm exec vitest run test/spacetimeAuthSession.test.ts test/spacetimeAuth.test.tsx test/spacetimeConnectionRetry.test.ts
```
