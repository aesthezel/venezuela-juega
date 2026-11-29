// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from 'oidc-client-ts';

const { manager, UserManager, WebStorageStateStore } = vi.hoisted(() => {
    const manager = {
        getUser: vi.fn(),
        signinSilent: vi.fn(),
        signinRedirect: vi.fn(),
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
    SPACETIMEAUTH_AUTHORITY: 'https://auth.example.com/oidc',
    SPACETIMEAUTH_CLIENT_ID: 'test-client',
    SPACETIMEAUTH_POST_LOGOUT_REDIRECT_URI: 'https://app.example.com/',
    SPACETIMEAUTH_REDIRECT_URI: 'https://app.example.com/auth/callback',
    SPACETIMEAUTH_SILENT_REDIRECT_URI: 'https://app.example.com/auth/silent-callback',
    isSpacetimeAuthConfigured: true,
}));

import { getStoredAuthUser, getUserManager } from '@/spacetimedb/auth';

describe('SpacetimeAuth persistent sessions', () => {
    beforeEach(() => {
        manager.getUser.mockReset();
        manager.signinSilent.mockReset();
        UserManager.mockClear();
        WebStorageStateStore.mockClear();
        window.localStorage.clear();
    });

    it('requests offline access and configures a silent callback', () => {
        getUserManager();

        const settings = UserManager.mock.calls[0][0] as Record<string, unknown>;
        expect(settings.scope).toBe('openid profile email offline_access');
        expect(settings.silent_redirect_uri).toBe('https://app.example.com/auth/silent-callback');
    });

    it('silently renews an expired stored session before treating it as logged out', async () => {
        const expiredUser = { expired: true, id_token: 'expired-token' } as User;
        const renewedUser = {
            expired: false,
            id_token: 'renewed-token',
            profile: { sub: 'user-123' },
        } as User;
        manager.getUser.mockResolvedValue(expiredUser);
        manager.signinSilent.mockResolvedValue(renewedUser);

        await expect(getStoredAuthUser()).resolves.toBe(renewedUser);
        expect(manager.signinSilent).toHaveBeenCalledOnce();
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
});