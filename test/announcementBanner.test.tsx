// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/preact';

vi.mock('preact-router', () => ({ route: vi.fn() }));
vi.mock('@/spacetimedb/useSiteConfig', () => ({
    SITE_FEATURE_FLAGS: { FIREFLIES: 'feature_fireflies_enabled' },
    useSiteConfig: vi.fn(),
}));
vi.mock('../src/features/jam/registry', () => ({
    getAllJams: vi.fn(),
}));

import { route } from 'preact-router';
import { useSiteConfig } from '@/spacetimedb/useSiteConfig';
import { getAllJams } from '../src/features/jam/registry';
import { SiteAnnouncementBanner } from '../src/common/components/layout/SiteConfigBanner';
import ActiveJamsBanner from '../src/features/jam/components/ActiveJamsBanner';
import type { AnnouncementBannerConfig } from '@/spacetimedb/useSiteConfig';
import type { JamEvent } from '../src/features/jam/types';

const mockUseSiteConfig = vi.mocked(useSiteConfig);
const mockGetAllJams = vi.mocked(getAllJams);
const defaultAnnouncement: AnnouncementBannerConfig = {
    enabled: true,
    title: 'Novedades de Venezuela Juega',
    message: 'Descubre las últimas noticias de la comunidad.',
    url: '',
    ctaLabel: '',
    variant: 'info',
};

const createJam = (overrides: Partial<JamEvent> = {}): JamEvent => ({
    slug: 'sample-jam',
    edition: '2026',
    name: 'Sample Jam',
    status: 'upcoming',
    startDate: new Date('2026-10-16T00:00:00Z'),
    endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    submissionUrl: null,
    objectives: [],
    phases: [],
    faqs: [],
    sponsors: [],
    accentColor: '#fbb916',
    layout: ['hero'],
    ...overrides,
});

const setAnnouncement = (announcementBanner: AnnouncementBannerConfig) => {
    mockUseSiteConfig.mockReturnValue({
        siteConfigMap: {},
        isFeatureEnabled: () => true,
        canBypassFeatures: false,
        isVisitorPreview: false,
        setVisitorPreviewMode: vi.fn(),
        announcementBanner,
        maintenanceMode: { enabled: false, message: '' },
        catalogSyncMeta: {
            envLabel: 'production',
            mainSheetUpdatedAtMs: 0,
            jamsSheetUpdatedAtMs: 0,
            lastStaticBuildTriggeredAtMs: 0,
            mainCount: 0,
            jamsCount: 0,
        },
    });
};

describe('SiteAnnouncementBanner', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        setAnnouncement(defaultAnnouncement);
        mockGetAllJams.mockReturnValue([]);
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
    });

    it.each([
        ['disabled', { ...defaultAnnouncement, enabled: false }],
        ['empty', { ...defaultAnnouncement, title: '', message: '' }],
    ])('renders nothing when the announcement is %s', (_state, announcement) => {
        setAnnouncement(announcement);

        const { container } = render(<SiteAnnouncementBanner />);

        expect(container.firstChild).toBeNull();
    });

    it('renders the announcement content and an optional CTA', () => {
        setAnnouncement({ ...defaultAnnouncement, url: '/about', ctaLabel: 'Conócenos' });

        const { getByRole, getByText } = render(<SiteAnnouncementBanner />);

        expect(getByRole('region', { name: 'Anuncio global' })).not.toBeNull();
        expect(getByText(defaultAnnouncement.title)).not.toBeNull();
        expect(getByText(defaultAnnouncement.message)).not.toBeNull();
        expect(getByRole('button', { name: 'Conócenos' })).not.toBeNull();
    });

    it('navigates to internal routes using the site router', () => {
        setAnnouncement({ ...defaultAnnouncement, url: '/jams', ctaLabel: 'Ver jams' });

        const { getByRole } = render(<SiteAnnouncementBanner />);
        fireEvent.click(getByRole('button', { name: 'Ver jams' }));

        expect(route).toHaveBeenCalledWith('/jams');
    });

    it('opens external destinations in a new tab', () => {
        const open = vi.spyOn(window, 'open').mockReturnValue(null);
        setAnnouncement({ ...defaultAnnouncement, url: 'https://example.com/news' });

        const { getByRole } = render(<SiteAnnouncementBanner />);
        fireEvent.click(getByRole('button', { name: 'Ver más' }));

        expect(open).toHaveBeenCalledWith('https://example.com/news', '_blank', 'noopener,noreferrer');
    });

    it('renders alongside the active jams banner', () => {
        mockGetAllJams.mockReturnValue([
            createJam({ name: 'Jam Comunitaria', shortName: 'Jam Comunitaria' }),
        ]);

        const { container } = render(
            <>
                <SiteAnnouncementBanner />
                <ActiveJamsBanner />
            </>
        );

        expect(container.querySelector('[data-testid="global-announcement-banner"]')).not.toBeNull();
        expect(container.textContent).toContain('Novedades de Venezuela Juega');
        expect(container.textContent).toContain('Jam Comunitaria');
    });
});