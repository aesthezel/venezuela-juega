import { User, UserManager, WebStorageStateStore } from 'oidc-client-ts';
import {
    AUTH_SESSION_MIN_RETENTION_MS,
    SPACETIMEAUTH_AUTHORITY,
    SPACETIMEAUTH_CLIENT_ID,
    SPACETIMEAUTH_POST_LOGOUT_REDIRECT_URI,
    SPACETIMEAUTH_REDIRECT_URI,
    SPACETIMEAUTH_SILENT_REDIRECT_URI,
    isSpacetimeAuthConfigured,
} from './config';

export interface AuthUserInfo {
    sub: string;
    name: string;
    givenName: string;
    familyName: string;
    nickname: string;
    preferredUsername: string;
    email: string;
    picture: string;
    roles: string[];
}

export interface PendingGuestClaim {
    guestIdentity: string;
    claimSecret: string;
    returnTo: string;
}

export interface PersistedSessionMeta {
    sub: string;
    startedAt: number;
    lastActiveAt: number;
}

export interface RenewSessionResult {
    user: User | null;
    /** True only when the IdP definitively rejected the session (e.g. invalid_grant / login_required). */
    terminal: boolean;
}

const PENDING_GUEST_CLAIM_KEY = 'vj_pending_guest_claim';
export const AUTH_SESSION_META_KEY = 'vj_auth_session_meta';
export const AUTH_EXPLICIT_LOGOUT_KEY = 'vj_auth_explicit_logout';
export const AUTH_RENEW_LEAD_TIME_SECONDS = 180;
const AUTH_RENEW_LOCK_NAME = 'vj_oidc_silent_renew';
const DEFAULT_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;

let userManagerSingleton: UserManager | null = null;
let pendingSilentRenewPromise: Promise<RenewSessionResult> | null = null;
let pendingCallbackUrl: string | null = null;
let pendingCallbackPromise: Promise<{ user: User; returnTo: string }> | null = null;

function getRetentionWindowMs(): number {
    return typeof AUTH_SESSION_MIN_RETENTION_MS === 'number' &&
        Number.isFinite(AUTH_SESSION_MIN_RETENTION_MS) &&
        AUTH_SESSION_MIN_RETENTION_MS > 0
        ? AUTH_SESSION_MIN_RETENTION_MS
        : DEFAULT_RETENTION_MS;
}

function sanitizeReturnTo(raw: unknown): string {
    if (typeof raw !== 'string') return '/';
    const trimmed = raw.trim();
    if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return '/';
    if (trimmed.startsWith('/auth/callback') || trimmed.startsWith('/auth/silent-callback')) {
        return '/';
    }
    return trimmed;
}

export function getOidcUserStorageKey(): string {
    return `oidc.user:${SPACETIMEAUTH_AUTHORITY}:${SPACETIMEAUTH_CLIENT_ID}`;
}

export function hasExplicitlyLoggedOut(): boolean {
    if (typeof window === 'undefined') return false;
    try {
        return window.localStorage.getItem(AUTH_EXPLICIT_LOGOUT_KEY) === '1';
    } catch {
        return false;
    }
}

export function setExplicitLogoutFlag(): void {
    if (typeof window === 'undefined') return;
    try {
        window.localStorage.setItem(AUTH_EXPLICIT_LOGOUT_KEY, '1');
    } catch {
        /* ignore storage quota errors */
    }
}

export function clearExplicitLogoutFlag(): void {
    if (typeof window === 'undefined') return;
    try {
        window.localStorage.removeItem(AUTH_EXPLICIT_LOGOUT_KEY);
    } catch {
        /* ignore */
    }
}

export function readPersistedSessionMeta(): PersistedSessionMeta | null {
    if (typeof window === 'undefined') return null;
    try {
        const raw = window.localStorage.getItem(AUTH_SESSION_META_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw) as Partial<PersistedSessionMeta>;
        if (
            typeof parsed.sub === 'string' &&
            parsed.sub.trim().length > 0 &&
            typeof parsed.startedAt === 'number' &&
            Number.isFinite(parsed.startedAt) &&
            typeof parsed.lastActiveAt === 'number' &&
            Number.isFinite(parsed.lastActiveAt)
        ) {
            return {
                sub: parsed.sub.trim(),
                startedAt: parsed.startedAt,
                lastActiveAt: parsed.lastActiveAt,
            };
        }
    } catch {
        /* ignore malformed metadata */
    }
    return null;
}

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

export function clearPersistedSessionMeta(): void {
    if (typeof window === 'undefined') return;
    try {
        window.localStorage.removeItem(AUTH_SESSION_META_KEY);
    } catch {
        /* ignore */
    }
}

/**
 * Returns true if the browser still holds a remembered session within the 7-day
 * sliding retention window (and the user has not explicitly logged out).
 */
export function hasRetainedSessionInCache(now = Date.now()): boolean {
    if (hasExplicitlyLoggedOut()) return false;
    const meta = readPersistedSessionMeta();
    if (!meta) return false;
    return now - meta.lastActiveAt <= getRetentionWindowMs();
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

function isUserFresh(user: User | null, minSecondsRemaining = 0): user is User {
    if (!user || user.expired || !user.id_token) return false;
    if (minSecondsRemaining > 0 && typeof user.expires_in === 'number') {
        return user.expires_in > minSecondsRemaining;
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
            automaticSilentRenew: true,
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
 * - Uses refresh_token grant first; if the refresh token itself is terminally rejected,
 *   attempts one silent iframe SSO recovery using the browser's cached IdP session.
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

    const allowIframeFallback = options?.allowIframeFallback ?? true;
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

        try {
            const renewed = await manager.signinSilent();
            if (isUserFresh(renewed)) {
                recordSessionActivity(renewed);
                return { user: renewed, terminal: false };
            }
            return { user: null, terminal: false };
        } catch (primaryErr) {
            const primaryTerminal = isTerminalAuthError(primaryErr);

            // If refresh_token grant was terminally rejected (e.g. rotated/expired), try one
            // silent iframe SSO check so browsers with an active IdP cookie auto-login seamlessly.
            if (primaryTerminal && hadRefreshToken && allowIframeFallback) {
                try {
                    const ssoUser = await manager.signinSilent({ forceIframeAuth: true });
                    if (isUserFresh(ssoUser)) {
                        recordSessionActivity(ssoUser);
                        return { user: ssoUser, terminal: false };
                    }
                } catch (iframeErr) {
                    if (!isTerminalAuthError(iframeErr)) {
                        // Iframe timed out or failed transiently; do not wipe state on network hiccup.
                        return { user: null, terminal: false };
                    }
                }
            }

            if (primaryTerminal) {
                // Only clear cached user when the IdP definitively invalidated the session.
                try {
                    await manager.removeUser();
                } catch {
                    /* ignore */
                }
                clearPersistedSessionMeta();
                return { user: null, terminal: true };
            }

            // Transient error (network/offline/timeout): keep refresh_token intact for next retry.
            return { user: null, terminal: false };
        }
    }).finally(() => {
        pendingSilentRenewPromise = null;
    });

    return pendingSilentRenewPromise;
}

/**
 * Loads the persisted OIDC session on startup / navigation:
 * 1. Respects explicit user logout (no auto-login after clicking "Cerrar sesión").
 * 2. Returns valid cached session immediately and kicks off proactive background renewal if expiring soon.
 * 3. Renews expired cached sessions automatically via refresh_token (and silent SSO fallback).
 * 4. If OIDC storage was evicted but the 7-day cache marker exists, attempts automatic silent SSO re-login.
 */
export async function getStoredAuthUser(): Promise<User | null> {
    const manager = getUserManager();
    if (!manager) return null;
    if (hasExplicitlyLoggedOut()) return null;

    try {
        const user = await manager.getUser();

        if (user) {
            if (!user.expired && user.id_token) {
                recordSessionActivity(user);
                if (
                    typeof user.expires_in === 'number' &&
                    user.expires_in <= AUTH_RENEW_LEAD_TIME_SECONDS
                ) {
                    void renewAuthSession();
                }
                return user;
            }

            // Stored user exists but token is expired: renew transparently using refresh_token / SSO.
            const { user: renewed } = await renewAuthSession({ allowIframeFallback: true });
            return renewed;
        }

        // No User in oidc-client-ts storage, but browser cache remembers an active session (<7d):
        // attempt silent SSO auto-login from the IdP session cookie.
        if (hasRetainedSessionInCache()) {
            const { user: recovered } = await renewAuthSession({ allowIframeFallback: true });
            return recovered;
        }

        return null;
    } catch {
        return null;
    }
}

export function extractAuthUserInfo(user: User | null): AuthUserInfo | null {
    if (!user || user.expired || !user.profile) return null;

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
    await manager.signinRedirect({
        state: {
            returnTo: sanitizeReturnTo(returnTo),
        },
    });
}

export async function completeSpacetimeAuthCallback(): Promise<{ user: User; returnTo: string }> {
    const manager = getUserManager();
    if (!manager) {
        throw new Error('SpacetimeAuth no está configurado.');
    }

    const currentUrl = typeof window !== 'undefined' ? window.location.href : '';
    if (pendingCallbackPromise && pendingCallbackUrl === currentUrl) {
        return pendingCallbackPromise;
    }

    pendingCallbackUrl = currentUrl;
    pendingCallbackPromise = (async () => {
        try {
            clearExplicitLogoutFlag();
            const user = await manager.signinRedirectCallback();
            recordSessionActivity(user);
            const state = user.state as { returnTo?: unknown } | null | undefined;
            const claim = readPendingGuestClaim();
            const returnTo = sanitizeReturnTo(state?.returnTo ?? claim?.returnTo ?? '/');
            return { user, returnTo };
        } catch (err) {
            // If the callback page is reloaded after the authorization code was already consumed,
            // recover gracefully when a valid session already exists in localStorage.
            const existing = await getStoredAuthUser();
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
    if (explicit) {
        setExplicitLogoutFlag();
    }
    const manager = getUserManager();
    if (!manager) return;
    await manager.removeUser();
}

export function generateClaimSecret(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
        const bytes = new Uint8Array(24);
        crypto.getRandomValues(bytes);
        return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    }
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
}

export function savePendingGuestClaim(claim: PendingGuestClaim): void {
    if (typeof window === 'undefined') return;
    try {
        window.sessionStorage.setItem(
            PENDING_GUEST_CLAIM_KEY,
            JSON.stringify({
                guestIdentity: claim.guestIdentity,
                claimSecret: claim.claimSecret,
                returnTo: sanitizeReturnTo(claim.returnTo),
            })
        );
    } catch {
        /* ignore storage quota errors */
    }
}

export function readPendingGuestClaim(): PendingGuestClaim | null {
    if (typeof window === 'undefined') return null;
    try {
        const raw = window.sessionStorage.getItem(PENDING_GUEST_CLAIM_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw) as Partial<PendingGuestClaim>;
        if (
            typeof parsed.guestIdentity === 'string' &&
            parsed.guestIdentity.trim().length > 0 &&
            typeof parsed.claimSecret === 'string' &&
            parsed.claimSecret.trim().length >= 16
        ) {
            return {
                guestIdentity: parsed.guestIdentity.trim(),
                claimSecret: parsed.claimSecret.trim(),
                returnTo: sanitizeReturnTo(parsed.returnTo),
            };
        }
    } catch {
        /* ignore malformed JSON */
    }
    return null;
}

export function clearPendingGuestClaim(): void {
    if (typeof window === 'undefined') return;
    try {
        window.sessionStorage.removeItem(PENDING_GUEST_CLAIM_KEY);
    } catch {
        /* ignore */
    }
}
