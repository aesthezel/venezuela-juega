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
    getStoredAuthUser,
    getUserManager,
    hasExplicitlyLoggedOut,
    hasRetainedSessionInCache,
    isTerminalAuthError,
    recordSessionActivity,
    renewAuthSession,
} from '@/spacetimedb/auth';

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
    });

    it('requests offline access, persistent localStorage state/user store, and silent callback', () => {
        getUserManager();

        const settings = UserManager.mock.calls[0][0] as Record<string, unknown>;
        expect(settings.scope).toBe('openid profile email offline_access');
        expect(settings.silent_redirect_uri).toBe('https://app.example.com/auth/silent-callback');
        expect(settings.automaticSilentRenew).toBe(true);
        expect(settings.monitorSession).toBe(false);
        expect(settings.stateStore).toBeDefined();
        expect(settings.userStore).toBeDefined();
    });

    it('silently renews an expired stored session before treating it as logged out', async () => {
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
        expect(result).toEqual({ user: null, terminal: false });
        expect(manager.removeUser).not.toHaveBeenCalled();
        expect(isTerminalAuthError(new Error('Failed to fetch'))).toBe(false);
    });

    it('falls back to silent iframe SSO when refresh_token is rejected with invalid_grant', async () => {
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

    it('auto-recovers session from cache within 7 days when OIDC storage is empty, unless user explicitly logged out', async () => {
        const now = Date.now();
        recordSessionActivity({ profile: { sub: 'user-123' } } as User, now - 6 * 24 * 60 * 60 * 1000);
        expect(hasRetainedSessionInCache(now)).toBe(true);

        const recoveredUser = {
            expired: false,
            id_token: 'cached-sso-token',
            profile: { sub: 'user-123' },
        } as User;
        manager.getUser.mockResolvedValue(null);
        manager.signinSilent.mockResolvedValue(recoveredUser);

        await expect(getStoredAuthUser()).resolves.toBe(recoveredUser);
        expect(manager.signinSilent).toHaveBeenCalledOnce();

        // After explicit logout, auto-login must NOT happen
        manager.signinSilent.mockClear();
        await clearLocalAuthSession({ explicit: true });
        expect(hasExplicitlyLoggedOut()).toBe(true);
        expect(hasRetainedSessionInCache()).toBe(false);
        expect(window.localStorage.getItem(AUTH_SESSION_META_KEY)).toBeNull();

        await expect(getStoredAuthUser()).resolves.toBeNull();
        expect(manager.signinSilent).not.toHaveBeenCalled();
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
