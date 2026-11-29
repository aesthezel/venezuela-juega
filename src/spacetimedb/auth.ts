import { User, UserManager, WebStorageStateStore } from 'oidc-client-ts';
import {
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

const PENDING_GUEST_CLAIM_KEY = 'vj_pending_guest_claim';

let userManagerSingleton: UserManager | null = null;

function sanitizeReturnTo(raw: unknown): string {
    if (typeof raw !== 'string') return '/';
    const trimmed = raw.trim();
    if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return '/';
    if (trimmed.startsWith('/auth/callback')) return '/';
    return trimmed;
}

export function getUserManager(): UserManager | null {
    if (typeof window === 'undefined' || !isSpacetimeAuthConfigured) {
        return null;
    }
    if (!userManagerSingleton) {
        userManagerSingleton = new UserManager({
            authority: SPACETIMEAUTH_AUTHORITY,
            client_id: SPACETIMEAUTH_CLIENT_ID,
            redirect_uri: SPACETIMEAUTH_REDIRECT_URI,
            silent_redirect_uri: SPACETIMEAUTH_SILENT_REDIRECT_URI,
            post_logout_redirect_uri: SPACETIMEAUTH_POST_LOGOUT_REDIRECT_URI,
            response_type: 'code',
            scope: 'openid profile email offline_access',
            automaticSilentRenew: true,
            userStore: new WebStorageStateStore({ store: window.localStorage }),
        });
    }
    return userManagerSingleton;
}

export async function getStoredAuthUser(): Promise<User | null> {
    const manager = getUserManager();
    if (!manager) return null;
    try {
        let user = await manager.getUser();
        if (!user) return null;

        if (user.expired || !user.id_token) {
            user = await manager.signinSilent();
        }

        return user && !user.expired && user.id_token ? user : null;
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
    const name = nameCandidates.find((v): v is string => typeof v === 'string' && v.trim().length > 0)?.trim() ?? '';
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
    const user = await manager.signinRedirectCallback();
    const state = user.state as { returnTo?: unknown } | null | undefined;
    const claim = readPendingGuestClaim();
    const returnTo = sanitizeReturnTo(state?.returnTo ?? claim?.returnTo ?? '/');
    return { user, returnTo };
}

export async function clearLocalAuthSession(): Promise<void> {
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
