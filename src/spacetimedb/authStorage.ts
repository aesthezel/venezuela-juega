import {
    AUTH_SESSION_MIN_RETENTION_MS,
    SPACETIMEAUTH_AUTHORITY,
    SPACETIMEAUTH_CLIENT_ID,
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

const PENDING_GUEST_CLAIM_KEY = 'vj_pending_guest_claim';
export const AUTH_SESSION_META_KEY = 'vj_auth_session_meta';
export const AUTH_EXPLICIT_LOGOUT_KEY = 'vj_auth_explicit_logout';
export const AUTH_SILENT_SSO_ATTEMPTED_KEY = 'vj_auth_silent_sso_attempted';
export const AUTH_SILENT_SSO_PENDING_KEY = 'vj_auth_silent_sso_pending';
export const AUTH_SILENT_SSO_COOLDOWN_MS = 5 * 60 * 1000;
export const AUTH_RENEW_LEAD_TIME_SECONDS = 180;
const DEFAULT_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;

export interface PendingSilentSso {
    returnTo: string;
    startedAt: number;
}

export function getRetentionWindowMs(): number {
    return typeof AUTH_SESSION_MIN_RETENTION_MS === 'number' &&
        Number.isFinite(AUTH_SESSION_MIN_RETENTION_MS) &&
        AUTH_SESSION_MIN_RETENTION_MS > 0
        ? AUTH_SESSION_MIN_RETENTION_MS
        : DEFAULT_RETENTION_MS;
}

export function sanitizeReturnTo(raw: unknown): string {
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
 * Fast synchronous check (zero `oidc-client-ts` import) to detect whether this browser
 * has an existing OIDC user or retained 7-day session to restore on boot.
 * Anonymous guests skip loading the ~69 KB `oidc-client-ts` bundle completely.
 */
export function hasPotentialStoredAuthSession(now = Date.now()): boolean {
    if (typeof window === 'undefined' || !isSpacetimeAuthConfigured) return false;
    if (hasExplicitlyLoggedOut()) return false;
    try {
        const rawOidcUser = window.localStorage.getItem(getOidcUserStorageKey());
        if (rawOidcUser && rawOidcUser.trim().length > 2) return true;
    } catch {
        /* ignore storage restrictions */
    }
    return hasRetainedSessionInCache(now);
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

/**
 * Decodes the `exp` claim (Unix epoch seconds) from a 3-part JWT without external dependencies.
 * Returns `null` for non-JWT / opaque strings or malformed payloads.
 */
export function getJwtExpirationSeconds(token: string | null | undefined): number | null {
    if (typeof token !== 'string') return null;
    const parts = token.split('.');
    if (parts.length !== 3 || !parts[1]) return null;
    try {
        const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
        const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
        const decoded =
            typeof atob === 'function'
                ? atob(padded)
                : typeof Buffer !== 'undefined'
                  ? Buffer.from(padded, 'base64').toString('utf8')
                  : '';
        if (!decoded) return null;
        const payload = JSON.parse(decoded) as { exp?: unknown };
        return typeof payload.exp === 'number' && Number.isFinite(payload.exp) ? payload.exp : null;
    } catch {
        return null;
    }
}

/**
 * Returns remaining lifetime in seconds for a JWT `id_token`, or `null` if the token is not
 * a decodable JWT with an `exp` claim.
 */
export function getIdTokenRemainingSeconds(
    idToken: string | null | undefined,
    nowEpochSeconds = Math.floor(Date.now() / 1000)
): number | null {
    const exp = getJwtExpirationSeconds(idToken);
    if (exp === null) return null;
    return exp - nowEpochSeconds;
}

/**
 * Prevents infinite redirect loops when performing a top-level `prompt=none` SSO check.
 * Stored in `sessionStorage` so each tab attempts at most once per cooldown window.
 */
export function hasAttemptedSilentSso(now = Date.now()): boolean {
    if (typeof window === 'undefined') return true;
    try {
        const raw = window.sessionStorage.getItem(AUTH_SILENT_SSO_ATTEMPTED_KEY);
        if (!raw) return false;
        const attemptedAt = Number(raw);
        if (!Number.isFinite(attemptedAt) || attemptedAt <= 0) return false;
        return now - attemptedAt < AUTH_SILENT_SSO_COOLDOWN_MS;
    } catch {
        return true;
    }
}

export function markSilentSsoAttempted(now = Date.now()): void {
    if (typeof window === 'undefined') return;
    try {
        window.sessionStorage.setItem(AUTH_SILENT_SSO_ATTEMPTED_KEY, String(now));
    } catch {
        /* ignore storage quota errors */
    }
}

export function clearSilentSsoAttempted(): void {
    if (typeof window === 'undefined') return;
    try {
        window.sessionStorage.removeItem(AUTH_SILENT_SSO_ATTEMPTED_KEY);
    } catch {
        /* ignore */
    }
}

export function savePendingSilentSso(returnTo: string, now = Date.now()): void {
    if (typeof window === 'undefined') return;
    try {
        window.sessionStorage.setItem(
            AUTH_SILENT_SSO_PENDING_KEY,
            JSON.stringify({
                returnTo: sanitizeReturnTo(returnTo),
                startedAt: now,
            })
        );
    } catch {
        /* ignore storage quota errors */
    }
}

export function readPendingSilentSso(now = Date.now()): PendingSilentSso | null {
    if (typeof window === 'undefined') return null;
    try {
        const raw = window.sessionStorage.getItem(AUTH_SILENT_SSO_PENDING_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw) as Partial<PendingSilentSso>;
        const startedAt =
            typeof parsed.startedAt === 'number' && Number.isFinite(parsed.startedAt)
                ? parsed.startedAt
                : 0;
        // Ignore stale markers older than 5 minutes
        if (startedAt <= 0 || now - startedAt > AUTH_SILENT_SSO_COOLDOWN_MS) {
            return null;
        }
        return {
            returnTo: sanitizeReturnTo(parsed.returnTo),
            startedAt,
        };
    } catch {
        return null;
    }
}

export function clearPendingSilentSso(): void {
    if (typeof window === 'undefined') return;
    try {
        window.sessionStorage.removeItem(AUTH_SILENT_SSO_PENDING_KEY);
    } catch {
        /* ignore */
    }
}

/**
 * Returns false on auth callback routes or form/editor routes where an automatic
 * top-level navigation could discard unsaved user input.
 */
export function isSafeRouteForSilentSsoRedirect(pathname: string): boolean {
    const clean = pathname.trim();
    if (!clean) return false;
    if (clean.startsWith('/auth/callback') || clean.startsWith('/auth/silent-callback')) {
        return false;
    }
    if (
        clean.startsWith('/blog/new') ||
        clean.startsWith('/blog/edit/') ||
        clean.startsWith('/add-game') ||
        clean.startsWith('/jams/new') ||
        /\/edit\/?$/.test(clean)
    ) {
        return false;
    }
    return true;
}
