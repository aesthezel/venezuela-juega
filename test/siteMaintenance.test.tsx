// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/preact';

const mockUseSpacetimeDB = vi.fn();

vi.mock('@/spacetimedb/connection', () => ({
    useSpacetimeDB: () => mockUseSpacetimeDB(),
}));

import type { Game } from '@/types';
import { SiteMaintenanceGate } from '@/common/components/layout/SiteMaintenanceGate';

const setSiteState = (overrides: Record<string, unknown> = {}) => {
    mockUseSpacetimeDB.mockReturnValue({
        siteConfigMap: {
            maintenance_mode: JSON.stringify({ enabled: true, message: 'Volvemos en unos minutos.' }),
        },
        myRoles: new Set<string>(),
        authUser: null,
        visitorPreviewMode: false,
        isAuthenticated: false,
        isAuthLoading: false,
        isAuthConfigured: true,
        authError: null,
        login: vi.fn().mockResolvedValue(undefined),
        logout: vi.fn().mockResolvedValue(undefined),
        ...overrides,
    });
};

const renderGate = (currentPath = '/', games: Game[] = []) =>
    render(
        <SiteMaintenanceGate currentPath={currentPath} games={games}>
            <div data-testid="site-content">Contenido del sitio</div>
        </SiteMaintenanceGate>
    );

describe('SiteMaintenanceGate', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        setSiteState();
    });

    afterEach(() => {
        cleanup();
    });

    it('blocks regular users, shows the configured message, and keeps login off the public screen', () => {
        const { getByTestId, queryByTestId, getByRole } = renderGate();

        expect(getByTestId('site-maintenance-screen')).not.toBeNull();
        expect(getByTestId('site-maintenance-message').textContent).toBe('Volvemos en unos minutos.');
        expect(queryByTestId('site-content')).toBeNull();
        expect(queryByTestId('site-maintenance-admin-link')?.getAttribute('href')).toBe('/admin/login');
        expect(() => getByRole('button', { name: /iniciar sesión/i })).toThrow();
        expect(getByRole('img', { name: 'Venezuela Juega' }).getAttribute('src')).toBe(
            '/brand/venezuela-juega-white.png'
        );
        expect(getByTestId('hero-mosaic-background')).not.toBeNull();
    });

    it('renders game covers in the maintenance mosaic background', () => {
        const game = {
            id: 1,
            slug: 'mosaic-game',
            title: 'Mosaic game',
            platform: [],
            genre: [],
            developers: [],
            publishers: [],
            releaseDate: '',
            status: 'released',
            stores: [],
            links: [],
            engine: '',
            languages: [],
            imageCover: 'https://example.com/cover.jpg',
            imageUrl: '',
            imageHero: '',
            description: '',
        } as Game;

        const { getByTestId } = renderGate('/', [game]);

        expect(getByTestId('hero-mosaic-cover').querySelector('img')?.getAttribute('src')).toBe(
            'https://example.com/cover.jpg'
        );
    });

    it.each([
        ['SpacetimeDB roles', { myRoles: new Set(['superadmin']) }],
        ['SpacetimeAuth roles', { authUser: { roles: ['super_admin'] } }],
    ])('allows Super Admin bypass from %s', (_source, roles) => {
        setSiteState(roles);

        const { getByTestId, queryByTestId } = renderGate();

        expect(getByTestId('site-content')).not.toBeNull();
        expect(queryByTestId('site-maintenance-screen')).toBeNull();
    });

    it('shows maintenance to Super Admin while visitor preview is enabled', () => {
        setSiteState({ myRoles: new Set(['superadmin']), visitorPreviewMode: true });

        const { getByTestId, queryByTestId } = renderGate();

        expect(getByTestId('site-maintenance-screen')).not.toBeNull();
        expect(queryByTestId('site-content')).toBeNull();
    });

    it('updates its content when live maintenance configuration changes', () => {
        const { getByTestId, rerender } = renderGate();

        setSiteState({
            siteConfigMap: {
                maintenance_mode: JSON.stringify({ enabled: false, message: 'Mantenimiento finalizado.' }),
            },
        });
        rerender(
            <SiteMaintenanceGate currentPath="/">
                <div data-testid="site-content">Contenido del sitio</div>
            </SiteMaintenanceGate>
        );

        expect(getByTestId('site-content')).not.toBeNull();
    });

    it('uses the default message when no message is configured', () => {
        setSiteState({
            siteConfigMap: {
                maintenance_mode: JSON.stringify({ enabled: true, message: '  ' }),
            },
        });

        const { getByTestId } = renderGate();

        expect(getByTestId('site-maintenance-message').textContent).toBe(
            'Estamos realizando mejoras técnicas en la plataforma.'
        );
    });

    it('keeps the authentication callback route available during maintenance', () => {
        const { getByTestId, queryByTestId } = renderGate('/auth/callback?code=auth-code');

        expect(getByTestId('site-content')).not.toBeNull();
        expect(queryByTestId('site-maintenance-screen')).toBeNull();
    });

    it('offers the hidden admin login route and displays authentication errors there', async () => {
        const login = vi.fn().mockRejectedValue(new Error('No se pudo iniciar sesión.'));
        setSiteState({ login });

        const { getByRole, queryByTestId } = renderGate('/admin/login');
        expect(queryByTestId('site-maintenance-admin-link')).toBeNull();
        fireEvent.click(getByRole('button', { name: 'Iniciar sesión como administrador' }));

        await waitFor(() => expect(getByRole('alert').textContent).toBe('No se pudo iniciar sesión.'));
        expect(login).toHaveBeenCalledOnce();
    });

    it('does not automatically start another login for an authenticated non-admin', () => {
        const login = vi.fn();
        setSiteState({ isAuthenticated: true, login });

        const { getByText, queryByRole } = renderGate('/admin/login');

        expect(getByText('Esta cuenta no tiene permisos de administración.')).not.toBeNull();
        expect(queryByRole('button', { name: 'Iniciar sesión como administrador' })).toBeNull();
        expect(login).not.toHaveBeenCalled();
    });
});