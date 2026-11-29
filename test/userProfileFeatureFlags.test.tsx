// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, fireEvent, cleanup } from '@testing-library/preact';

const mockUseSpacetimeDB = vi.fn();

vi.mock('@/spacetimedb/connection', () => ({
    useSpacetimeDB: () => mockUseSpacetimeDB(),
}));

import UserProfile from '@/common/components/layout/UserProfile';
import { SITE_FEATURE_FLAGS } from '@/spacetimedb/useSiteConfig';

const baseSdbState = (siteConfigMap: Record<string, string>, isSiteConfigLoaded = true) => ({
    connection: null,
    identity: null,
    isConnected: false,
    isSiteConfigLoaded,
    isAuthenticated: true,
    isAuthLoading: false,
    isAuthConfigured: true,
    authUser: { name: 'Tester' },
    myPublicProfile: null,
    myActivityMap: {},
    myPermissions: new Set(['blog_write_post']),
    authError: null,
    login: vi.fn(),
    logout: vi.fn(),
    siteConfigMap,
});

describe('UserProfile feature flags (site_config)', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    afterEach(() => {
        cleanup();
    });

    it('hides level badge, XP progress bar, and blog shortcut when flags are false', () => {
        mockUseSpacetimeDB.mockReturnValue(
            baseSdbState({
                [SITE_FEATURE_FLAGS.XP]: 'false',
                [SITE_FEATURE_FLAGS.BLOG]: 'false',
            })
        );

        const { queryByTestId, getByRole, queryByLabelText, queryByText } = render(<UserProfile />);
        expect(queryByTestId('profile-level-badge')).toBeNull();

        fireEvent.click(getByRole('button', { name: 'Abrir perfil y actividad' }));
        expect(queryByLabelText('Progreso de experiencia')).toBeNull();
        expect(queryByText('Nuevo artículo del blog')).toBeNull();
    });

    it('shows level badge, XP progress bar, and blog shortcut when flags are true', () => {
        mockUseSpacetimeDB.mockReturnValue(
            baseSdbState({
                [SITE_FEATURE_FLAGS.XP]: 'true',
                [SITE_FEATURE_FLAGS.BLOG]: 'true',
            })
        );

        const { queryByTestId, getByRole, queryByLabelText, queryByText } = render(<UserProfile />);
        expect(queryByTestId('profile-level-badge')).not.toBeNull();

        fireEvent.click(getByRole('button', { name: 'Abrir perfil y actividad' }));
        expect(queryByLabelText('Progreso de experiencia')).not.toBeNull();
        expect(queryByText('Nuevo artículo del blog')).not.toBeNull();
    });

    it('hides XP and blog features until the site configuration snapshot is loaded', () => {
        mockUseSpacetimeDB.mockReturnValue(
            baseSdbState({
                [SITE_FEATURE_FLAGS.XP]: 'true',
                [SITE_FEATURE_FLAGS.BLOG]: 'true',
            }, false)
        );

        const { queryByTestId, getByRole, queryByLabelText, queryByText } = render(<UserProfile />);
        expect(queryByTestId('profile-level-badge')).toBeNull();

        fireEvent.click(getByRole('button', { name: 'Abrir perfil y actividad' }));
        expect(queryByLabelText('Progreso de experiencia')).toBeNull();
        expect(queryByText('Nuevo artículo del blog')).toBeNull();
    });
});
