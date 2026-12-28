// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from 'oidc-client-ts';

const { manager, UserManager, WebStorageStateStore } = vi.hoisted(() => {
    const manager = {
        getUser: vi.fn(),
        signinSilent: vi.fn(),
        signinRedirect: vi.fn(),
        signinRedirectCallback: vi.fn(),
        signinSilentCallback: vi.fn(),
        removeUser: vi.fn(),
    };

    return {
        manager,
        UserManager: vi.fn(function () {
            return manager;
        }),
        WebStorageStateStore: vi.fn(),
    };
});

vi.mock('oidc-client-ts', () => ({ UserManager, WebStorageStateStore }));
vi.mock('@/spacetimedb/config', () => ({
    AUTH_SESSION_MIN_RETENTION_DAYS: 7,
    AUTH_SESSION_MIN_RETENTION_MS: 7 * 24 * 60 * 60 * 1000,
    SPACETIMEAUTH_AUTHORITY: 'https://auth.example.com/oidc',
    SPACETIMEAUTH_CLIENT_ID: 'test-client',
    SPACETIMEAUTH_POST_LOGOUT_REDIRECT_URI: 'https://app.example.com/',
    SPACETIMEAUTH_REDIRECT_URI: 'https://app.example.com/auth/callback',
    SPACETIMEAUTH_SILENT_REDIRECT_URI: 'https://app.example.com/auth/silent-callback',
    isSpacetimeAuthConfigured: true,
}));

import {
    AUTH_SESSION_META_KEY,
    clearLocalAuthSession,
    completeSpacetimeAuthCallback,
    getEffectiveTokenRemainingSeconds,
    getStoredAuthUser,
    getUserManager,
    hasAttemptedSilentSso,
    hasExplicitlyLoggedOut,
    hasRetainedSessionInCache,
    isSafeRouteForSilentSsoRedirect,
    isTerminalAuthError,
    isUserFresh,
    readPendingSilentSso,
    recordSessionActivity,
    renewAuthSession,
    startSilentSsoRedirect,
} from '@/spacetimedb/auth';

function createFakeJwt(expEpochSeconds: number): string {
    const header = btoa(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/g, '');
    const payload = btoa(JSON.stringify({ sub: 'user-123', exp: expEpochSeconds }))
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/g, '');
    return `${header}.${payload}.signature`;
}

describe('SpacetimeAuth persistent sessions (7-day retention & cache auto-login)', () => {
    beforeEach(() => {
        manager.getUser.mockReset();
        manager.signinSilent.mockReset();
        manager.signinRedirect.mockReset();
        manager.signinRedirectCallback.mockReset();
        manager.removeUser.mockReset();
        UserManager.mockClear();
        WebStorageStateStore.mockClear();
        window.localStorage.clear();
        window.sessionStorage.clear();
        window.history.replaceState(null, '', '/');
    });

    it('requests offline access, persistent localStorage state/user store, and disables SilentRenewService bypass', () => {
        getUserManager();

        const settings = UserManager.mock.calls[0][0] as Record<string, unknown>;
        expect(settings.scope).toBe('openid profile email offline_access');
        expect(settings.silent_redirect_uri).toBe('https://app.example.com/auth/silent-callback');
        expect(settings.automaticSilentRenew).toBe(false);
        expect(settings.monitorSession).toBe(false);
        expect(settings.stateStore).toBeDefined();
        expect(settings.userStore).toBeDefined();
    });

    it('silently renews an expired stored session with refresh_token before treating it as logged out', async () => {
        const expiredUser = {
            expired: true,
            id_token: 'expired-token',
            refresh_token: 'refresh-1',
            profile: { sub: 'user-123' },
        } as User;
        const renewedUser = {
            expired: false,
            id_token: 'renewed-token',
            refresh_token: 'refresh-2',
            profile: { sub: 'user-123' },
        } as User;
        manager.getUser.mockResolvedValue(expiredUser);
        manager.signinSilent.mockResolvedValue(renewedUser);

        await expect(getStoredAuthUser()).resolves.toBe(renewedUser);
        expect(manager.signinSilent).toHaveBeenCalledOnce();
        expect(hasRetainedSessionInCache()).toBe(true);
    });

    it('detects expired id_token JWT even when access_token user.expired is false', () => {
        const nowSec = Math.floor(Date.now() / 1000);
        const staleIdTokenUser = {
            expired: false,
            expires_in: 3600,
            id_token: createFakeJwt(nowSec - 120),
            profile: { sub: 'user-123' },
        } as User;
        const freshIdTokenUser = {
            expired: false,
            expires_in: 3600,
            id_token: createFakeJwt(nowSec + 1800),
            profile: { sub: 'user-123' },
        } as User;

        expect(isUserFresh(staleIdTokenUser)).toBe(false);
        expect(getEffectiveTokenRemainingSeconds(staleIdTokenUser)).toBeLessThan(0);
        expect(isUserFresh(freshIdTokenUser)).toBe(true);
        expect(getEffectiveTokenRemainingSeconds(freshIdTokenUser)).toBeGreaterThan(1700);
    });

    it('does not renew a stored session that is still valid', async () => {
        const activeUser = {
            expired: false,
            id_token: 'active-token',
            profile: { sub: 'user-123' },
        } as User;
        manager.getUser.mockResolvedValue(activeUser);

        await expect(getStoredAuthUser()).resolves.toBe(activeUser);
        expect(manager.signinSilent).not.toHaveBeenCalled();
    });

    it('preserves stored refresh token on transient network failures instead of logging out', async () => {
        const expiredUser = {
            expired: true,
            id_token: 'expired-token',
            refresh_token: 'refresh-1',
            profile: { sub: 'user-123' },
        } as User;
        manager.getUser.mockResolvedValue(expiredUser);
        manager.signinSilent.mockRejectedValue(new Error('Failed to fetch'));

        const result = await renewAuthSession();
        expect(result).toEqual({ user: null, terminal: false, needsTopLevelSso: false });
        expect(manager.removeUser).not.toHaveBeenCalled();
        expect(isTerminalAuthError(new Error('Failed to fetch'))).toBe(false);
    });

    it('skips broken cross-site iframe by default when refresh_token is missing and signals top-level SSO', async () => {
        const expiredNoRefresh = {
            expired: true,
            id_token: 'expired-token',
            profile: { sub: 'user-123' },
        } as User;
        manager.getUser.mockResolvedValue(expiredNoRefresh);

        const result = await renewAuthSession();
        expect(result).toEqual({ user: null, terminal: false, needsTopLevelSso: true });
        expect(manager.signinSilent).not.toHaveBeenCalled();
    });

    it('falls back to silent iframe SSO when explicitly opted in and refresh_token fails with invalid_grant', async () => {
        const expiredUser = {
            expired: true,
            id_token: 'expired-token',
            refresh_token: 'rotated-refresh',
            profile: { sub: 'user-123' },
        } as User;
        const ssoUser = {
            expired: false,
            id_token: 'sso-fresh-token',
            refresh_token: 'refresh-new',
            profile: { sub: 'user-123' },
        } as User;

        manager.getUser.mockResolvedValue(expiredUser);
        manager.signinSilent
            .mockRejectedValueOnce({ error: 'invalid_grant', message: 'invalid_grant' })
            .mockResolvedValueOnce(ssoUser);

        const result = await renewAuthSession({ allowIframeFallback: true });
        expect(result).toEqual({ user: ssoUser, terminal: false });
        expect(manager.signinSilent).toHaveBeenNthCalledWith(2, { forceIframeAuth: true });
        expect(manager.removeUser).not.toHaveBeenCalled();
    });

    it('preserves 7-day cache metadata when refresh_token fails terminally so top-level SSO can recover', async () => {
        const now = Date.now();
        recordSessionActivity({ profile: { sub: 'user-123' } } as User, now - 2 * 24 * 60 * 60 * 1000);
        const expiredUser = {
            expired: true,
            id_token: 'expired-token',
            refresh_token: 'revoked-refresh',
            profile: { sub: 'user-123' },
        } as User;

        manager.getUser.mockResolvedValue(expiredUser);
        manager.signinSilent.mockRejectedValue({ error: 'invalid_grant', message: 'invalid_grant' });

        const result = await renewAuthSession();
        expect(result).toEqual({ user: null, terminal: true, needsTopLevelSso: true });
        expect(manager.removeUser).toHaveBeenCalledOnce();
        expect(hasRetainedSessionInCache(now)).toBe(true);
    });

    it('auto-recovers session within 7 days via top-level prompt=none redirect (loop-guarded) unless user explicitly logged out', async () => {
        const now = Date.now();
        recordSessionActivity({ profile: { sub: 'user-123' } } as User, now - 6 * 24 * 60 * 60 * 1000);
        expect(hasRetainedSessionInCache(now)).toBe(true);

        window.history.replaceState(null, '', '/games?genre=Action');
        manager.getUser.mockResolvedValue(null);
        manager.signinRedirect.mockResolvedValue(undefined);

        await expect(getStoredAuthUser({ allowTopLevelSso: true })).resolves.toBeNull();
        expect(manager.signinRedirect).toHaveBeenCalledWith({
            prompt: 'none',
            state: {
                returnTo: '/games?genre=Action',
                silentSso: true,
            },
        });
        expect(hasAttemptedSilentSso()).toBe(true);
        expect(readPendingSilentSso()?.returnTo).toBe('/games?genre=Action');

        // Second call within cooldown must NOT loop
        manager.signinRedirect.mockClear();
        await expect(startSilentSsoRedirect('/games')).resolves.toBe(false);
        expect(manager.signinRedirect).not.toHaveBeenCalled();

        // After explicit logout, auto-login must NOT happen
        manager.signinRedirect.mockClear();
        await clearLocalAuthSession({ explicit: true });
        expect(hasExplicitlyLoggedOut()).toBe(true);
        expect(hasRetainedSessionInCache()).toBe(false);
        expect(window.localStorage.getItem(AUTH_SESSION_META_KEY)).toBeNull();

        await expect(getStoredAuthUser({ allowTopLevelSso: true })).resolves.toBeNull();
        expect(manager.signinRedirect).not.toHaveBeenCalled();
    });

    it('handles silent SSO login_required callback cleanly without throwing and clears stale 7-day cache', async () => {
        recordSessionActivity({ profile: { sub: 'user-123' } } as User, Date.now() - 3600_000);
        manager.signinRedirect.mockResolvedValue(undefined);
        await startSilentSsoRedirect('/jams');

        manager.signinRedirectCallback.mockRejectedValue({
            error: 'login_required',
            message: 'End-User authentication is required',
            state: { returnTo: '/jams', silentSso: true },
        });

        const result = await completeSpacetimeAuthCallback();
        expect(result).toEqual({
            user: null,
            returnTo: '/jams',
            silentSsoFailed: true,
        });
        expect(manager.removeUser).toHaveBeenCalledOnce();
        expect(hasRetainedSessionInCache()).toBe(false);
        // Loop guard remains active in sessionStorage so returning to /jams never loops
        expect(hasAttemptedSilentSso()).toBe(true);
    });

    it('does not trigger top-level silent SSO redirect on editor or callback routes', () => {
        expect(isSafeRouteForSilentSsoRedirect('/')).toBe(true);
        expect(isSafeRouteForSilentSsoRedirect('/games')).toBe(true);
        expect(isSafeRouteForSilentSsoRedirect('/auth/callback')).toBe(false);
        expect(isSafeRouteForSilentSsoRedirect('/auth/silent-callback')).toBe(false);
        expect(isSafeRouteForSilentSsoRedirect('/blog/new')).toBe(false);
        expect(isSafeRouteForSilentSsoRedirect('/blog/edit/mi-post')).toBe(false);
        expect(isSafeRouteForSilentSsoRedirect('/game/mi-juego/edit')).toBe(false);
        expect(isSafeRouteForSilentSsoRedirect('/add-game')).toBe(false);
    });

    it('deduplicates concurrent renewAuthSession calls to prevent refresh-token rotation collisions', async () => {
        const expiredUser = {
            expired: true,
            id_token: 'expired',
            refresh_token: 'single-use-refresh',
            profile: { sub: 'user-123' },
        } as User;
        const renewedUser = {
            expired: false,
            id_token: 'fresh-token',
            refresh_token: 'next-refresh',
            profile: { sub: 'user-123' },
        } as User;

        manager.getUser.mockResolvedValue(expiredUser);
        let resolveRenew!: (u: User) => void;
        manager.signinSilent.mockImplementation(
            () => new Promise<User>((resolve) => { resolveRenew = resolve; })
        );

        const p1 = renewAuthSession();
        const p2 = renewAuthSession();
        await new Promise((r) => setTimeout(r, 0));
        resolveRenew(renewedUser);

        const [r1, r2] = await Promise.all([p1, p2]);
        expect(r1.user).toBe(renewedUser);
        expect(r2.user).toBe(renewedUser);
        expect(manager.signinSilent).toHaveBeenCalledTimes(1);
    });
});
