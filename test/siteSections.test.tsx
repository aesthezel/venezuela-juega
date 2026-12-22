// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/preact';

const mockUseSpacetimeDB = vi.fn();

vi.mock('@/spacetimedb/connection', () => ({
    useSpacetimeDB: () => mockUseSpacetimeDB(),
}));

vi.mock('@/common/components/layout/UserProfile', () => ({
    default: () => null,
}));

vi.mock('@/features/jam/registry', () => ({
    getActiveJams: () => [],
}));

import Header from '@/common/components/layout/Header';
import Footer from '@/common/components/layout/Footer';
import SectionMaintenancePage from '@/common/components/layout/SectionMaintenancePage';
import {
    SITE_SECTIONS,
    parseSectionState,
    useSiteConfig,
} from '@/spacetimedb/useSiteConfig';

const SectionProbe = ({ sectionKey }: { sectionKey: string }) => {
    const { isFeatureEnabled, getSectionState } = useSiteConfig();
    const state = getSectionState(sectionKey);
    return (
        <div>
            <span data-testid="enabled">{String(isFeatureEnabled(sectionKey, true))}</span>
            <span data-testid="status">{state.status}</span>
            <span data-testid="message">{state.message}</span>
        </div>
    );
};

describe('Modular site sections (site_config)', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    afterEach(() => {
        cleanup();
    });

    it('parses legacy booleans, structured objects, invalid statuses, invalid JSON, and undefined safely', () => {
        expect(parseSectionState(undefined)).toEqual({ status: 'enabled', message: '' });
        expect(parseSectionState('true')).toEqual({ status: 'enabled', message: '' });
        expect(parseSectionState('false')).toEqual({ status: 'disabled', message: '' });
        expect(
            parseSectionState(JSON.stringify({ status: 'maintenance', message: 'Actualizando datos' }))
        ).toEqual({ status: 'maintenance', message: 'Actualizando datos' });
        expect(
            parseSectionState(JSON.stringify({ status: 'disabled', message: '' }))
        ).toEqual({ status: 'disabled', message: '' });
        expect(
            parseSectionState(JSON.stringify({ status: 'unknown_status', message: 123 }))
        ).toEqual({ status: 'enabled', message: '' });
        expect(parseSectionState('not-valid-json')).toEqual({ status: 'enabled', message: '' });
    });

    it('hides Calendario in Header when disabled via boolean or object, and shows it in maintenance', () => {
        mockUseSpacetimeDB.mockReturnValue({
            siteConfigMap: {
                [SITE_SECTIONS.CALENDAR]: 'false',
            },
            isSiteConfigLoaded: true,
        });
        const first = render(<Header currentPath="/" />);
        expect(first.queryAllByText('Calendario')).toHaveLength(0);
        cleanup();

        mockUseSpacetimeDB.mockReturnValue({
            siteConfigMap: {
                [SITE_SECTIONS.CALENDAR]: JSON.stringify({ status: 'disabled', message: '' }),
            },
            isSiteConfigLoaded: true,
        });
        const second = render(<Header currentPath="/" />);
        expect(second.queryAllByText('Calendario')).toHaveLength(0);
        cleanup();

        mockUseSpacetimeDB.mockReturnValue({
            siteConfigMap: {
                [SITE_SECTIONS.CALENDAR]: JSON.stringify({
                    status: 'maintenance',
                    message: 'Actualizando eventos',
                }),
            },
            isSiteConfigLoaded: true,
        });
        const third = render(<Header currentPath="/" />);
        expect(third.queryAllByText('Calendario').length).toBeGreaterThan(0);
    });

    it('evaluates isFeatureEnabled as false for maintenance objects and respects Super Admin bypass', () => {
        mockUseSpacetimeDB.mockReturnValue({
            siteConfigMap: {
                [SITE_SECTIONS.CHARTS]: JSON.stringify({
                    status: 'maintenance',
                    message: 'Recalculando métricas',
                }),
            },
            isSiteConfigLoaded: true,
            myRoles: [],
            visitorPreviewMode: false,
        });

        const { getByTestId, rerender } = render(
            <SectionProbe sectionKey={SITE_SECTIONS.CHARTS} />
        );
        expect(getByTestId('enabled').textContent).toBe('false');
        expect(getByTestId('status').textContent).toBe('maintenance');
        expect(getByTestId('message').textContent).toBe('Recalculando métricas');

        mockUseSpacetimeDB.mockReturnValue({
            siteConfigMap: {
                [SITE_SECTIONS.CHARTS]: JSON.stringify({
                    status: 'maintenance',
                    message: 'Recalculando métricas',
                }),
            },
            isSiteConfigLoaded: true,
            myRoles: ['superadmin'],
            visitorPreviewMode: false,
        });
        rerender(<SectionProbe sectionKey={SITE_SECTIONS.CHARTS} />);
        expect(getByTestId('enabled').textContent).toBe('true');
        expect(getByTestId('status').textContent).toBe('enabled');
    });

    it('renders SectionMaintenancePage with custom message and hides home button when requested', () => {
        const { getByTestId, queryByText, rerender } = render(
            <SectionMaintenancePage
                sectionLabel="Recursos"
                message="Migrando guías a nueva versión."
            />
        );
        expect(getByTestId('section-maintenance-screen')).toBeTruthy();
        expect(getByTestId('section-maintenance-message').textContent).toBe(
            'Migrando guías a nueva versión.'
        );
        expect(queryByText('Volver al inicio')).toBeTruthy();

        rerender(
            <SectionMaintenancePage
                sectionLabel="Catálogo"
                message=""
                hideHomeButton
            />
        );
        expect(queryByText('Volver al inicio')).toBeNull();
    });

    it('hides disabled section links in Footer until site config loads, shows WIP in maintenance, and respects Super Admin bypass', () => {
        mockUseSpacetimeDB.mockReturnValue({
            connection: null,
            isConnected: false,
            siteConfigMap: {},
            isSiteConfigLoaded: false,
        });
        const loadingFooter = render(<Footer />);
        expect(loadingFooter.queryByRole('link', { name: 'Catálogo' })).toBeNull();
        expect(loadingFooter.queryByRole('link', { name: 'Blog' })).toBeNull();
        expect(loadingFooter.queryByRole('link', { name: 'Estado del archivo' })).toBeNull();
        expect(loadingFooter.queryByRole('link', { name: 'Código abierto' })).toBeTruthy();
        cleanup();

        mockUseSpacetimeDB.mockReturnValue({
            connection: null,
            isConnected: true,
            siteConfigMap: {
                [SITE_SECTIONS.BLOG]: 'false',
                [SITE_SECTIONS.STREAMS]: JSON.stringify({ status: 'disabled', message: '' }),
                [SITE_SECTIONS.DOCS]: 'false',
                [SITE_SECTIONS.ADD_GAME]: 'false',
                [SITE_SECTIONS.CHARTS]: JSON.stringify({ status: 'disabled', message: '' }),
                [SITE_SECTIONS.CALENDAR]: JSON.stringify({
                    status: 'maintenance',
                    message: 'Actualizando calendario',
                }),
            },
            isSiteConfigLoaded: true,
        });
        const visitorFooter = render(<Footer />);
        // Entire Comunidad column is hidden when all its sections are disabled
        expect(visitorFooter.queryByText('Comunidad')).toBeNull();
        expect(visitorFooter.queryByRole('link', { name: 'Blog' })).toBeNull();
        expect(visitorFooter.queryByRole('link', { name: 'Streams' })).toBeNull();
        expect(visitorFooter.queryByRole('link', { name: 'Recursos' })).toBeNull();
        expect(visitorFooter.queryByRole('link', { name: 'Añadir juego' })).toBeNull();
        // Disabled Charts hidden in both Explorar and bottom bar
        expect(visitorFooter.queryByRole('link', { name: 'Métricas' })).toBeNull();
        expect(visitorFooter.queryByRole('link', { name: 'Estado del archivo' })).toBeNull();
        // Enabled sections remain visible
        expect(visitorFooter.queryByRole('link', { name: 'Catálogo' })).toBeTruthy();
        // Maintenance section remains visible with accessible maintenance indicator
        expect(
            visitorFooter.queryByRole('link', { name: /Lanzamientos.*en mantenimiento/i })
        ).toBeTruthy();
        expect(
            visitorFooter.queryByRole('link', { name: /Calendario.*en mantenimiento/i })
        ).toBeTruthy();
        cleanup();

        mockUseSpacetimeDB.mockReturnValue({
            connection: null,
            isConnected: true,
            siteConfigMap: {
                [SITE_SECTIONS.BLOG]: 'false',
                [SITE_SECTIONS.CHARTS]: 'false',
            },
            isSiteConfigLoaded: true,
            myRoles: new Set(['superadmin']),
            visitorPreviewMode: false,
        });
        const adminFooter = render(<Footer />);
        expect(adminFooter.queryByRole('link', { name: 'Blog' })).toBeTruthy();
        expect(adminFooter.queryByRole('link', { name: 'Métricas' })).toBeTruthy();
        expect(adminFooter.queryByRole('link', { name: 'Estado del archivo' })).toBeTruthy();
    });
});
