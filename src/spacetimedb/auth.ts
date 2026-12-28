import { User, UserManager, WebStorageStateStore } from 'oidc-client-ts';
import {
    SPACETIMEAUTH_AUTHORITY,
    SPACETIMEAUTH_CLIENT_ID,
    SPACETIMEAUTH_POST_LOGOUT_REDIRECT_URI,
    SPACETIMEAUTH_REDIRECT_URI,
    SPACETIMEAUTH_SILENT_REDIRECT_URI,
    isSpacetimeAuthConfigured,
} from './config';
import {
    AUTH_EXPLICIT_LOGOUT_KEY,
    AUTH_RENEW_LEAD_TIME_SECONDS,
    AUTH_SESSION_META_KEY,
    AUTH_SILENT_SSO_ATTEMPTED_KEY,
    AUTH_SILENT_SSO_PENDING_KEY,
    clearExplicitLogoutFlag,
    clearPendingGuestClaim,
    clearPendingSilentSso,
    clearPersistedSessionMeta,
    clearSilentSsoAttempted,
    generateClaimSecret,
    getIdTokenRemainingSeconds,
    getJwtExpirationSeconds,
    getOidcUserStorageKey,
    hasAttemptedSilentSso,
    hasExplicitlyLoggedOut,
    hasPotentialStoredAuthSession,
    hasRetainedSessionInCache,
    isSafeRouteForSilentSsoRedirect,
    markSilentSsoAttempted,
    readPendingGuestClaim,
    readPendingSilentSso,
    readPersistedSessionMeta,
    sanitizeReturnTo,
    savePendingGuestClaim,
    savePendingSilentSso,
    setExplicitLogoutFlag,
    type AuthUserInfo,
    type PendingGuestClaim,
    type PendingSilentSso,
    type PersistedSessionMeta,
} from './authStorage';

export {
    AUTH_EXPLICIT_LOGOUT_KEY,
    AUTH_RENEW_LEAD_TIME_SECONDS,
    AUTH_SESSION_META_KEY,
    AUTH_SILENT_SSO_ATTEMPTED_KEY,
    AUTH_SILENT_SSO_PENDING_KEY,
    clearExplicitLogoutFlag,
    clearPendingGuestClaim,
    clearPendingSilentSso,
    clearPersistedSessionMeta,
    clearSilentSsoAttempted,
    generateClaimSecret,
    getIdTokenRemainingSeconds,
    getJwtExpirationSeconds,
    getOidcUserStorageKey,
    hasAttemptedSilentSso,
    hasExplicitlyLoggedOut,
    hasPotentialStoredAuthSession,
    hasRetainedSessionInCache,
    isSafeRouteForSilentSsoRedirect,
    markSilentSsoAttempted,
    readPendingGuestClaim,
    readPendingSilentSso,
    readPersistedSessionMeta,
    sanitizeReturnTo,
    savePendingGuestClaim,
    savePendingSilentSso,
    setExplicitLogoutFlag,
    type AuthUserInfo,
    type PendingGuestClaim,
    type PendingSilentSso,
    type PersistedSessionMeta,
};

export interface RenewSessionResult {
    user: User | null;
    /** True only when the IdP definitively rejected the token/session (e.g. invalid_grant / login_required). */
    terminal: boolean;
    /**
     * True when refresh_token is unavailable, expired, or terminally rejected, so a
     * top-level `prompt=none` SSO redirect (which sends first-party SameSite=Lax cookies)
     * can silently restore the session without asking the user to click "Iniciar sesión".
     */
    needsTopLevelSso?: boolean;
}

export interface AuthCallbackResult {
    user: User | null;
    returnTo: string;
    silentSsoFailed?: boolean;
}

const AUTH_RENEW_LOCK_NAME = 'vj_oidc_silent_renew';

let userManagerSingleton: UserManager | null = null;
let pendingSilentRenewPromise: Promise<RenewSessionResult> | null = null;
let pendingCallbackUrl: string | null = null;
let pendingCallbackPromise: Promise<AuthCallbackResult> | null = null;

export function recordSessionActivity(user: User | null, now = Date.now()): void {
    if (typeof window === 'undefined' || !user?.profile?.sub) return;
    const sub = String(user.profile.sub).trim();
    if (!sub) return;
    try {
        const existing = readPersistedSessionMeta();
        const startedAt =
            existing && existing.sub === sub && existing.startedAt > 0
                ? existing.startedAt
                : now;
        const next: PersistedSessionMeta = {
            sub,
            startedAt,
            lastActiveAt: now,
        };
        window.localStorage.setItem(AUTH_SESSION_META_KEY, JSON.stringify(next));
        window.localStorage.removeItem(AUTH_EXPLICIT_LOGOUT_KEY);
    } catch {
        /* ignore storage quota errors */
    }
}

/**
 * Distinguishes terminal OAuth/OIDC rejections (revoked refresh token, IdP login required)
 * from transient failures (offline, DNS/network hiccup, timeout, 5xx) so we NEVER destroy
 * a valid 7-day cached session during temporary connectivity drops.
 */
export function isTerminalAuthError(err: unknown): boolean {
    if (!err) return false;
    const record = err as { error?: unknown; message?: unknown; name?: unknown; status?: unknown };
    const code = typeof record.error === 'string' ? record.error.toLowerCase() : '';
    const message = typeof record.message === 'string' ? record.message.toLowerCase() : String(err).toLowerCase();

    const terminalCodes = [
        'invalid_grant',
        'login_required',
        'interaction_required',
        'consent_required',
        'account_selection_required',
        'unauthorized_client',
        'invalid_client',
    ];

    if (terminalCodes.includes(code)) return true;
    return terminalCodes.some((c) => message.includes(c));
}

async function withCrossTabRenewLock<T>(task: () => Promise<T>): Promise<T> {
    if (
        typeof navigator !== 'undefined' &&
        navigator.locks &&
        typeof navigator.locks.request === 'function'
    ) {
        return navigator.locks.request(AUTH_RENEW_LOCK_NAME, task);
    }
    return task();
}

/**
 * Computes the effective remaining lifetime (seconds) taking both `access_token` (`expires_in`)
 * and the JWT `id_token` `exp` claim into account, because SpacetimeDB authenticates with `id_token`.
 */
export function getEffectiveTokenRemainingSeconds(user: User | null): number | null {
    if (!user) return null;
    const accessRemaining =
        typeof user.expires_in === 'number' && Number.isFinite(user.expires_in)
            ? user.expires_in
            : null;
    const idTokenRemaining = getIdTokenRemainingSeconds(user.id_token);

    if (accessRemaining !== null && idTokenRemaining !== null) {
        return Math.min(accessRemaining, idTokenRemaining);
    }
    return idTokenRemaining ?? accessRemaining;
}

export function isUserFresh(user: User | null, minSecondsRemaining = 0): user is User {
    if (!user || user.expired || !user.id_token) return false;
    const effectiveRemaining = getEffectiveTokenRemainingSeconds(user);
    if (effectiveRemaining !== null) {
        return effectiveRemaining > minSecondsRemaining;
    }
    return true;
}

export function getUserManager(): UserManager | null {
    if (typeof window === 'undefined' || !isSpacetimeAuthConfigured) {
        return null;
    }
    if (!userManagerSingleton) {
        const storage = new WebStorageStateStore({ store: window.localStorage });
        userManagerSingleton = new UserManager({
            authority: SPACETIMEAUTH_AUTHORITY,
            client_id: SPACETIMEAUTH_CLIENT_ID,
            redirect_uri: SPACETIMEAUTH_REDIRECT_URI,
            silent_redirect_uri: SPACETIMEAUTH_SILENT_REDIRECT_URI,
            post_logout_redirect_uri: SPACETIMEAUTH_POST_LOGOUT_REDIRECT_URI,
            response_type: 'code',
            scope: 'openid profile email offline_access',
            // Keep automaticSilentRenew disabled: oidc-client-ts's internal SilentRenewService
            // calls manager.signinSilent() directly, bypassing renewAuthSession() and its
            // cross-tab Web Lock — which causes single-use rotating refresh_token collisions.
            // Proactive renewal is wired via manager.events.addAccessTokenExpiring -> renewAuthSession().
            automaticSilentRenew: false,
            accessTokenExpiringNotificationTimeInSeconds: AUTH_RENEW_LEAD_TIME_SECONDS,
            silentRequestTimeoutInSeconds: 15,
            monitorSession: false,
            loadUserInfo: false,
            userStore: storage,
            stateStore: storage,
        });
    }
    return userManagerSingleton;
}

/**
 * Serialized (in-tab + cross-tab) silent token renewal.
 *
 * - Re-checks storage inside the Web Lock so rotating refresh tokens are never spent twice
 *   by concurrent tabs or overlapping expiring/expired events.
 * - Uses refresh_token grant directly; avoids launching cross-site hidden iframes by default
 *   (SpacetimeAuth cookies are SameSite=Lax and browsers block 3P iframe cookies).
 * - Signals `needsTopLevelSso: true` when refresh_token is missing or rejected so cold boot
 *   can transparently recover via a top-level `prompt=none` redirect to `/auth/callback`.
 * - Preserves the stored session on transient network/timeout errors instead of logging out.
 */
export async function renewAuthSession(options?: {
    allowIframeFallback?: boolean;
    force?: boolean;
}): Promise<RenewSessionResult> {
    if (pendingSilentRenewPromise) {
        return pendingSilentRenewPromise;
    }

    const manager = getUserManager();
    if (!manager) return { user: null, terminal: false };
    if (hasExplicitlyLoggedOut()) return { user: null, terminal: true };

    const allowIframeFallback = options?.allowIframeFallback ?? false;
    const force = options?.force ?? false;

    pendingSilentRenewPromise = withCrossTabRenewLock<RenewSessionResult>(async () => {
        if (hasExplicitlyLoggedOut()) {
            return { user: null, terminal: true };
        }

        // Re-read inside the cross-tab lock: another tab may have just rotated & stored a fresh token.
        let existing: User | null = null;
        try {
            existing = await manager.getUser();
        } catch {
            existing = null;
        }

        if (!force && isUserFresh(existing, AUTH_RENEW_LEAD_TIME_SECONDS)) {
            recordSessionActivity(existing);
            return { user: existing, terminal: false };
        }

        const hadRefreshToken =
            typeof existing?.refresh_token === 'string' &&
            existing.refresh_token.trim().length > 0;

        // Without a refresh_token, oidc-client-ts's signinSilent() immediately opens a hidden
        // cross-site iframe to silent_redirect_uri, which fails with SameSite=Lax / 3P cookie
        // blocking or unregistered silent_redirect_uri. Signal top-level SSO recovery instead.
        if (!hadRefreshToken && !allowIframeFallback) {
            return { user: null, terminal: false, needsTopLevelSso: true };
        }

        try {
            const renewed = await manager.signinSilent();
            if (isUserFresh(renewed)) {
                recordSessionActivity(renewed);
                clearSilentSsoAttempted();
                return { user: renewed, terminal: false };
            }
            return { user: null, terminal: false, needsTopLevelSso: true };
        } catch (primaryErr) {
            const primaryTerminal = isTerminalAuthError(primaryErr);

            // Optional iframe SSO fallback when explicitly opted in.
            if (primaryTerminal && hadRefreshToken && allowIframeFallback) {
                try {
                    const ssoUser = await manager.signinSilent({ forceIframeAuth: true });
                    if (isUserFresh(ssoUser)) {
                        recordSessionActivity(ssoUser);
                        clearSilentSsoAttempted();
                        return { user: ssoUser, terminal: false };
                    }
                } catch (iframeErr) {
                    if (!isTerminalAuthError(iframeErr)) {
                        // Iframe timed out or failed transiently; do not wipe state.
                        return { user: null, terminal: false, needsTopLevelSso: true };
                    }
                }
            }

            if (primaryTerminal) {
                // Remove the rejected OIDC user so we never retry a spent refresh_token,
                // but preserve `vj_auth_session_meta` (7-day marker) so top-level `prompt=none`
                // SSO can still check the browser's first-party IdP cookie and auto-recover.
                try {
                    await manager.removeUser();
                } catch {
                    /* ignore */
                }
                return { user: null, terminal: true, needsTopLevelSso: true };
            }

            // Transient error (network/offline/timeout): keep refresh_token intact for next retry.
            return { user: null, terminal: false, needsTopLevelSso: false };
        }
    }).finally(() => {
        pendingSilentRenewPromise = null;
    });

    return pendingSilentRenewPromise;
}

/**
 * Initiates a loop-guarded top-level `prompt=none` OIDC authorization redirect using the
 * registered `/auth/callback` URI. Because it is a top-level navigation, the browser sends
 * first-party / `SameSite=Lax` SpacetimeAuth cookies and transparently returns a fresh token
 * without showing any login UI or requiring the user to click "Iniciar sesión".
 *
 * Returns `true` if the redirect was triggered.
 */
export async function startSilentSsoRedirect(returnTo?: string): Promise<boolean> {
    if (typeof window === 'undefined') return false;
    const manager = getUserManager();
    if (!manager) return false;
    if (hasExplicitlyLoggedOut()) return false;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
    if (hasAttemptedSilentSso()) return false;

    const currentPath = window.location.pathname;
    if (!isSafeRouteForSilentSsoRedirect(currentPath)) return false;

    const targetReturnTo = sanitizeReturnTo(
        returnTo ?? `${window.location.pathname}${window.location.search}`
    );

    markSilentSsoAttempted();
    savePendingSilentSso(targetReturnTo);

    try {
        await manager.signinRedirect({
            prompt: 'none',
            state: {
                returnTo: targetReturnTo,
                silentSso: true,
            },
        });
        return true;
    } catch {
        clearPendingSilentSso();
        return false;
    }
}

export interface GetStoredAuthUserOptions {
    allowIframeFallback?: boolean;
    allowTopLevelSso?: boolean;
}

/**
 * Loads the persisted OIDC session on startup / navigation:
 * 1. Respects explicit user logout (no auto-login after clicking "Cerrar sesión").
 * 2. Returns valid cached session immediately and kicks off proactive background renewal if expiring soon.
 * 3. Renews expired cached sessions automatically via refresh_token.
 * 4. When refresh_token is unavailable/rejected while the 7-day cache marker (or expired OIDC user)
 *    exists and `allowTopLevelSso` is true, transparently performs a loop-guarded top-level
 *    `prompt=none` SSO redirect to `/auth/callback` to reuse the browser's active IdP cookie.
 */
export async function getStoredAuthUser(
    options?: GetStoredAuthUserOptions
): Promise<User | null> {
    const manager = getUserManager();
    if (!manager) return null;
    if (hasExplicitlyLoggedOut()) return null;

    const allowIframeFallback = options?.allowIframeFallback ?? false;
    const allowTopLevelSso = options?.allowTopLevelSso ?? false;

    try {
        const user = await manager.getUser();

        if (user && isUserFresh(user)) {
            recordSessionActivity(user);
            const remaining = getEffectiveTokenRemainingSeconds(user);
            if (remaining !== null && remaining <= AUTH_RENEW_LEAD_TIME_SECONDS) {
                void renewAuthSession({ allowIframeFallback });
            }
            return user;
        }

        if (user || hasRetainedSessionInCache()) {
            const result = await renewAuthSession({ allowIframeFallback });
            if (result.user) {
                return result.user;
            }
            if (allowTopLevelSso && result.needsTopLevelSso) {
                await startSilentSsoRedirect();
            }
            return null;
        }

        return null;
    } catch {
        return null;
    }
}

export function extractAuthUserInfo(user: User | null): AuthUserInfo | null {
    if (!isUserFresh(user) || !user.profile) return null;

    const profile = user.profile as Record<string, unknown>;
    const sub = typeof profile.sub === 'string' ? profile.sub.trim() : '';
    if (!sub) return null;

    const givenName = typeof profile.given_name === 'string' ? profile.given_name.trim() : '';
    const familyName = typeof profile.family_name === 'string' ? profile.family_name.trim() : '';
    const nickname = typeof profile.nickname === 'string' ? profile.nickname.trim() : '';
    const preferredUsername =
        typeof profile.preferred_username === 'string' ? profile.preferred_username.trim() : '';

    const fullName = [givenName, familyName].filter(Boolean).join(' ').trim();
    const nameCandidates = [profile.name, fullName, preferredUsername, nickname];
    const name =
        nameCandidates.find((v): v is string => typeof v === 'string' && v.trim().length > 0)?.trim() ?? '';
    const email = typeof profile.email === 'string' ? profile.email.trim() : '';
    const picture = typeof profile.picture === 'string' ? profile.picture.trim() : '';

    let roles: string[] = [];
    if (Array.isArray(profile.roles)) {
        roles = profile.roles
            .filter((r): r is string => typeof r === 'string')
            .map((r) => r.trim())
            .filter(Boolean);
    } else if (typeof profile.role === 'string' && profile.role.trim()) {
        roles = [profile.role.trim()];
    }

    return { sub, name, givenName, familyName, nickname, preferredUsername, email, picture, roles };
}

export async function startSpacetimeAuthLogin(returnTo?: string): Promise<void> {
    const manager = getUserManager();
    if (!manager) {
        throw new Error('SpacetimeAuth no está configurado (falta VITE_SPACETIMEAUTH_CLIENT_ID).');
    }
    clearExplicitLogoutFlag();
    clearSilentSsoAttempted();
    clearPendingSilentSso();
    await manager.signinRedirect({
        state: {
            returnTo: sanitizeReturnTo(returnTo),
        },
    });
}

export async function completeSpacetimeAuthCallback(): Promise<AuthCallbackResult> {
    const manager = getUserManager();
    if (!manager) {
        throw new Error('SpacetimeAuth no está configurado.');
    }

    const currentUrl = typeof window !== 'undefined' ? window.location.href : '';
    if (pendingCallbackPromise && pendingCallbackUrl === currentUrl) {
        return pendingCallbackPromise;
    }

    pendingCallbackUrl = currentUrl;
    pendingCallbackPromise = (async (): Promise<AuthCallbackResult> => {
        const pendingSilentSso = readPendingSilentSso();
        clearPendingSilentSso();
        try {
            const user = await manager.signinRedirectCallback();
            clearExplicitLogoutFlag();
            clearSilentSsoAttempted();
            recordSessionActivity(user);
            const state = user.state as { returnTo?: unknown } | null | undefined;
            const claim = readPendingGuestClaim();
            const returnTo = sanitizeReturnTo(
                state?.returnTo ?? pendingSilentSso?.returnTo ?? claim?.returnTo ?? '/'
            );
            return { user, returnTo };
        } catch (err) {
            const errState = (
                err as { state?: { returnTo?: unknown; silentSso?: unknown } | null } | null
            )?.state;
            const isSilentSsoCallback =
                errState?.silentSso === true || Boolean(pendingSilentSso);

            // Top-level `prompt=none` authoritatively confirmed (with first-party cookies)
            // that no IdP session is active: clear stale retained metadata silently and return
            // the user to their original page without showing an error screen or looping.
            if (isSilentSsoCallback && isTerminalAuthError(err)) {
                try {
                    await manager.removeUser();
                } catch {
                    /* ignore */
                }
                clearPersistedSessionMeta();
                const returnTo = sanitizeReturnTo(
                    errState?.returnTo ?? pendingSilentSso?.returnTo ?? '/'
                );
                return { user: null, returnTo, silentSsoFailed: true };
            }

            // If the callback page is reloaded after the authorization code was already consumed,
            // recover gracefully when a valid session already exists in localStorage.
            const existing = await getStoredAuthUser({ allowTopLevelSso: false });
            if (existing) {
                return { user: existing, returnTo: '/' };
            }
            throw err;
        } finally {
            pendingCallbackPromise = null;
            pendingCallbackUrl = null;
        }
    })();

    return pendingCallbackPromise;
}

export async function clearLocalAuthSession(options?: { explicit?: boolean }): Promise<void> {
    const explicit = options?.explicit ?? true;
    clearPersistedSessionMeta();
    clearPendingSilentSso();
    clearSilentSsoAttempted();
    if (explicit) {
        setExplicitLogoutFlag();
    }
    const manager = getUserManager();
    if (!manager) return;
    await manager.removeUser();
}
