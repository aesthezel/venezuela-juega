// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, fireEvent, cleanup } from '@testing-library/preact';
import type { User } from 'oidc-client-ts';

const mockUseSpacetimeDB = vi.fn();

vi.mock('@/spacetimedb/connection', () => ({
    useSpacetimeDB: () => mockUseSpacetimeDB(),
}));

import {
    extractAuthUserInfo,
    generateClaimSecret,
    savePendingGuestClaim,
    readPendingGuestClaim,
    clearPendingGuestClaim,
} from '@/spacetimedb/auth';
import UserProfile from '@/common/components/layout/UserProfile';

function createMockConnection(xp = 40n, level = 2) {
    const profileRow = {
        id: { toHexString: () => '0xabc123' },
        xp,
        level,
    };

    const makeTableStub = (rows: any[] = []) => ({
        iter: () => rows.values(),
        onInsert: vi.fn(),
        onUpdate: vi.fn(),
        onDelete: vi.fn(),
        removeOnInsert: vi.fn(),
        removeOnUpdate: vi.fn(),
        removeOnDelete: vi.fn(),
    });

    return {
        db: {
            profile: makeTableStub([profileRow]),
            my_activity: makeTableStub([]),
        },
    };
}

describe('SpacetimeAuth helpers', () => {
    beforeEach(() => {
        window.sessionStorage.clear();
    });

    it('extracts user info and roles from an active OIDC User', () => {
        const oidcUser = {
            expired: false,
            id_token: 'jwt-token',
            profile: {
                sub: 'user_123',
                preferred_username: 'elena_dev',
                email: 'elena@example.com',
                picture: 'https://example.com/avatar.png',
                roles: ['blog_author', 'moderator'],
            },
        } as unknown as User;

        expect(extractAuthUserInfo(oidcUser)).toEqual({
            sub: 'user_123',
            name: 'elena_dev',
            givenName: '',
            familyName: '',
            nickname: '',
            preferredUsername: 'elena_dev',
            email: 'elena@example.com',
            picture: 'https://example.com/avatar.png',
            roles: ['blog_author', 'moderator'],
        });
    });

    it('returns null for expired or missing OIDC users', () => {
        expect(extractAuthUserInfo(null)).toBeNull();
        expect(
            extractAuthUserInfo({
                expired: true,
                profile: { sub: 'user_123' },
            } as unknown as User)
        ).toBeNull();
    });

    it('persists, sanitizes, and clears pending guest migration claims', () => {
        const secret = generateClaimSecret();
        expect(secret.length).toBeGreaterThanOrEqual(24);

        savePendingGuestClaim({
            guestIdentity: '0xguest123',
            claimSecret: secret,
            returnTo: '//malicious.example.com',
        });

        expect(readPendingGuestClaim()).toEqual({
            guestIdentity: '0xguest123',
            claimSecret: secret,
            returnTo: '/',
        });

        clearPendingGuestClaim();
        expect(readPendingGuestClaim()).toBeNull();
    });
});

describe('UserProfile SpacetimeAuth integration', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        window.localStorage.clear();
    });

    afterEach(() => {
        cleanup();
    });

    it('invites guest visitors to sign in to preserve progress and calls login', () => {
        const login = vi.fn().mockResolvedValue(undefined);
        mockUseSpacetimeDB.mockReturnValue({
            connection: createMockConnection(40n, 2),
            identity: '0xabc123',
            isConnected: true,
            isAuthenticated: false,
            isAuthLoading: false,
            isAuthConfigured: true,
            authUser: null,
            myPermissions: new Set<string>(),
            siteConfigMap: {},
            isSiteConfigLoaded: true,
            authError: null,
            login,
            logout: vi.fn(),
        });

        const { getByRole, getByText, getByTestId } = render(<UserProfile />);
        expect(getByTestId('profile-level-badge').textContent).toBe('2');

        fireEvent.click(getByRole('button', { name: /Abrir perfil y actividad/i }));

        expect(getByText(/Guarda tu progreso para siempre/i)).toBeTruthy();
        expect(getByText(/conservar tus puntos, nivel, likes y favoritos/i)).toBeTruthy();
        expect(getByRole('button', { name: /Añadir un juego/i })).toBeTruthy();

        const loginBtn = getByRole('button', { name: /Iniciar sesión/i });
        fireEvent.click(loginBtn);
        expect(login).toHaveBeenCalledTimes(1);
    });

    it('displays authenticated user info, blog author badge, and logout action', () => {
        const logout = vi.fn().mockResolvedValue(undefined);
        mockUseSpacetimeDB.mockReturnValue({
            connection: createMockConnection(90n, 4),
            identity: '0xabc123',
            isConnected: true,
            isAuthenticated: true,
            isAuthLoading: false,
            isAuthConfigured: true,
            authUser: {
                sub: 'user_999',
                name: 'Carlos Indie',
                preferredUsername: 'carlos_dev',
                email: 'carlos@venezuelajuega.ve',
                picture: '',
                roles: ['blog_author'],
            },
            myPermissions: new Set<string>(['blog_write_post']),
            siteConfigMap: {},
            isSiteConfigLoaded: true,
            authError: null,
            login: vi.fn(),
            logout,
        });

        const { getByRole, getByText, getByTestId } = render(<UserProfile />);
        expect(getByTestId('profile-level-badge').textContent).toBe('4');

        fireEvent.click(getByRole('button', { name: /Abrir perfil y actividad/i }));

        expect(getByText('@carlos_dev')).toBeTruthy();
        expect(getByText('Carlos Indie')).toBeTruthy();
        expect(getByText('Nivel 4')).toBeTruthy();
        expect(getByText('90 / 400 XP')).toBeTruthy();
        expect(getByText(/Sesión activa/i)).toBeTruthy();
        expect(getByText('Autor del Blog')).toBeTruthy();
        expect(getByRole('button', { name: /Favoritos/i })).toBeTruthy();
        expect(getByRole('button', { name: /Historial de juegos visitados/i })).toBeTruthy();
        expect(getByRole('button', { name: /Editar perfil/i })).toBeTruthy();
        expect(getByRole('button', { name: /Añadir un juego/i })).toBeTruthy();
        expect(getByRole('button', { name: /Nuevo artículo del blog/i })).toBeTruthy();

        fireEvent.click(getByRole('button', { name: /Cerrar sesión/i }));
        expect(logout).toHaveBeenCalledTimes(1);
    });
});
