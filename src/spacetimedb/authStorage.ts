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
export const AUTH_RENEW_LEAD_TIME_SECONDS = 180;
const DEFAULT_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;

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
