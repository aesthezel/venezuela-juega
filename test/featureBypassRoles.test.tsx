// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, fireEvent, cleanup } from '@testing-library/preact';

const mockUseSpacetimeDB = vi.fn();
const mockSetVisitorPreviewMode = vi.fn();

vi.mock('@/spacetimedb/connection', () => ({
    useSpacetimeDB: () => mockUseSpacetimeDB(),
}));

vi.mock('@/components', () => ({
    FireflyOverlay: () => <div data-testid="firefly-overlay" />,
}));

vi.mock('@/services/catalogService', () => ({
    checkCatalogFreshness: vi.fn(),
}));

import {
    FEATURE_BYPASS_PERMISSION,
    hasFeatureBypassAccess,
    hasFeatureBypassRole,
} from '@/spacetimedb/featureBypassRoles';
import { SITE_FEATURE_FLAGS, useSiteConfig } from '@/spacetimedb/useSiteConfig';
import { SiteConfigRuntime } from '@/common/components/layout/SiteConfigBanner';

const FeatureProbe = () => {
    const { isFeatureEnabled, canBypassFeatures, isVisitorPreview } = useSiteConfig();
    return (
        <div>
            <span data-testid="can-bypass">{String(canBypassFeatures)}</span>
            <span data-testid="visitor-preview">{String(isVisitorPreview)}</span>
            <span data-testid="blog-enabled">{String(isFeatureEnabled(SITE_FEATURE_FLAGS.BLOG, true))}</span>
            <span data-testid="xp-enabled">{String(isFeatureEnabled(SITE_FEATURE_FLAGS.XP, true))}</span>
            <span data-testid="streams-enabled">{String(isFeatureEnabled(SITE_FEATURE_FLAGS.STREAMS, true))}</span>
        </div>
    );
};

describe('Feature bypass roles & Visitor Preview Mode', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    afterEach(() => {
        cleanup();
    });

    it('matches Super Admin roles case-insensitively', () => {
        expect(hasFeatureBypassRole(['superadmin'])).toBe(true);
        expect(hasFeatureBypassRole(['Super_Admin'])).toBe(true);
        expect(hasFeatureBypassRole(['editor'])).toBe(false);
        expect(hasFeatureBypassRole([])).toBe(false);
    });

    it('allows Super Admin to see disabled features unless visitorPreviewMode is active', () => {
        mockUseSpacetimeDB.mockReturnValue({
            siteConfigMap: {
                [SITE_FEATURE_FLAGS.BLOG]: 'false',
                [SITE_FEATURE_FLAGS.XP]: 'false',
                [SITE_FEATURE_FLAGS.STREAMS]: 'false',
            },
            isSiteConfigLoaded: true,
            myRoles: new Set(['superadmin']),
            authUser: null,
            visitorPreviewMode: false,
            setVisitorPreviewMode: mockSetVisitorPreviewMode,
        });

        const { getByTestId, rerender } = render(<FeatureProbe />);
        expect(getByTestId('can-bypass').textContent).toBe('true');
        expect(getByTestId('visitor-preview').textContent).toBe('false');
        expect(getByTestId('blog-enabled').textContent).toBe('true');
        expect(getByTestId('xp-enabled').textContent).toBe('true');
        expect(getByTestId('streams-enabled').textContent).toBe('true');

        mockUseSpacetimeDB.mockReturnValue({
            siteConfigMap: {
                [SITE_FEATURE_FLAGS.BLOG]: 'false',
                [SITE_FEATURE_FLAGS.XP]: 'false',
                [SITE_FEATURE_FLAGS.STREAMS]: 'false',
            },
            isSiteConfigLoaded: true,
            myRoles: new Set(['superadmin']),
            authUser: null,
            visitorPreviewMode: true,
            setVisitorPreviewMode: mockSetVisitorPreviewMode,
        });

        rerender(<FeatureProbe />);
        expect(getByTestId('visitor-preview').textContent).toBe('true');
        expect(getByTestId('blog-enabled').textContent).toBe('false');
        expect(getByTestId('xp-enabled').textContent).toBe('false');
        expect(getByTestId('streams-enabled').textContent).toBe('false');
    });

    it('renders the slim Visitor Mode banner only for bypass roles and toggles preview mode', () => {
        mockUseSpacetimeDB.mockReturnValue({
            siteConfigMap: {},
            isSiteConfigLoaded: true,
            myRoles: new Set(['editor']),
            authUser: null,
            visitorPreviewMode: false,
            setVisitorPreviewMode: mockSetVisitorPreviewMode,
        });

        const { queryByTestId, getByRole, rerender } = render(<SiteConfigRuntime />);
        expect(queryByTestId('visitor-preview-banner')).toBeNull();

        mockUseSpacetimeDB.mockReturnValue({
            siteConfigMap: {},
            isSiteConfigLoaded: true,
            myRoles: new Set(['superadmin']),
            authUser: null,
            visitorPreviewMode: false,
            setVisitorPreviewMode: mockSetVisitorPreviewMode,
        });

        rerender(<SiteConfigRuntime />);
        expect(queryByTestId('visitor-preview-banner')).not.toBeNull();

        fireEvent.click(getByRole('button', { name: 'Ver como Visitante' }));
        expect(mockSetVisitorPreviewMode).toHaveBeenCalledWith(true);

        mockUseSpacetimeDB.mockReturnValue({
            siteConfigMap: {},
            isSiteConfigLoaded: true,
            myRoles: new Set(['superadmin']),
            authUser: null,
            visitorPreviewMode: true,
            setVisitorPreviewMode: mockSetVisitorPreviewMode,
        });

        rerender(<SiteConfigRuntime />);
        fireEvent.click(getByRole('button', { name: 'Volver a Super Admin' }));
        expect(mockSetVisitorPreviewMode).toHaveBeenCalledWith(false);
    });

    it('grants preview bypass and Visitor Mode banner to non-superadmin roles with frontend_preview_disabled permission', () => {
        expect(hasFeatureBypassAccess(['qa_tester'], new Set([FEATURE_BYPASS_PERMISSION]))).toBe(true);
        expect(hasFeatureBypassAccess(['qa_tester'], new Set())).toBe(false);

        mockUseSpacetimeDB.mockReturnValue({
            siteConfigMap: {
                [SITE_FEATURE_FLAGS.BLOG]: 'false',
                [SITE_FEATURE_FLAGS.STREAMS]: JSON.stringify({ status: 'maintenance', message: 'WIP' }),
            },
            isSiteConfigLoaded: true,
            myRoles: new Set(['qa_tester']),
            myPermissions: new Set([FEATURE_BYPASS_PERMISSION]),
            authUser: null,
            visitorPreviewMode: false,
            setVisitorPreviewMode: mockSetVisitorPreviewMode,
        });

        const probe = render(<FeatureProbe />);
        expect(probe.getByTestId('can-bypass').textContent).toBe('true');
        expect(probe.getByTestId('blog-enabled').textContent).toBe('true');
        expect(probe.getByTestId('streams-enabled').textContent).toBe('true');
        cleanup();

        const banner = render(<SiteConfigRuntime />);
        expect(banner.queryByTestId('visitor-preview-banner')).not.toBeNull();
        expect(banner.getByText('Vista Previa')).toBeTruthy();
        fireEvent.click(banner.getByRole('button', { name: 'Ver como Visitante' }));
        expect(mockSetVisitorPreviewMode).toHaveBeenCalledWith(true);

        mockUseSpacetimeDB.mockReturnValue({
            siteConfigMap: {},
            isSiteConfigLoaded: true,
            myRoles: new Set(['qa_tester']),
            myPermissions: new Set([FEATURE_BYPASS_PERMISSION]),
            authUser: null,
            visitorPreviewMode: true,
            setVisitorPreviewMode: mockSetVisitorPreviewMode,
        });

        banner.rerender(<SiteConfigRuntime />);
        fireEvent.click(banner.getByRole('button', { name: 'Volver a Vista Previa' }));
        expect(mockSetVisitorPreviewMode).toHaveBeenCalledWith(false);
    });
});
