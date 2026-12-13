// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, fireEvent, cleanup } from '@testing-library/preact';

const mockUseSpacetimeDB = vi.fn();

vi.mock('@/spacetimedb/connection', () => ({
    useSpacetimeDB: () => mockUseSpacetimeDB(),
}));

import {
    HOME_PROMO_BANNERS_CONFIG_KEY,
    getContrastTextColor,
    resolveHomeCommunityBannersState,
} from '@/features/home/promoBannersConfig';
import { HomeCommunityBanner } from '@/features/home/components/HomeCommunityBanner';

function createMockCommunityBannerTable(rows: Array<Record<string, unknown>>) {
    return {
        iter: () => rows[Symbol.iterator](),
        onInsert: vi.fn(),
        onUpdate: vi.fn(),
        onDelete: vi.fn(),
        removeOnInsert: vi.fn(),
        removeOnUpdate: vi.fn(),
        removeOnDelete: vi.fn(),
    };
}

describe('promoBannersConfig helpers', () => {
    it('computes high-contrast CTA text color for light and dark hex accents', () => {
        expect(getContrastTextColor('#FFD02B')).toBe('#0D0A19');
        expect(getContrastTextColor('#22D3EE')).toBe('#0D0A19');
        expect(getContrastTextColor('#F245C0')).toBe('#0D0A19');
        expect(getContrastTextColor('#FF3B4E')).toBe('#0D0A19');
        expect(getContrastTextColor('#FF203A')).toBe('#0D0A19');
        expect(getContrastTextColor('#5B1E52')).toBe('#FFFFFF');
        expect(getContrastTextColor('#5865F2')).toBe('#FFFFFF');
        expect(getContrastTextColor('#3B1E6E')).toBe('#FFFFFF');
    });

    it('falls back to Discord + Instagram defaults when unseeded and hides when seeded with 0 rows', () => {
        const fallback = resolveHomeCommunityBannersState({
            rawSettingsJson: undefined,
            tableItems: [],
            hasTableSync: false,
        });
        expect(fallback.enabled).toBe(true);
        expect(fallback.banners.map((b) => b.id)).toEqual([
            'community-discord',
            'community-instagram',
        ]);

        const seededEmpty = resolveHomeCommunityBannersState({
            rawSettingsJson: JSON.stringify({ enabled: true, autoRotateMs: 6500, layoutMode: 'carousel', seeded: true }),
            tableItems: [],
            hasTableSync: true,
        });
        expect(seededEmpty.banners).toEqual([]);
    });
});

describe('HomeCommunityBanner live SpacetimeDB integration', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    afterEach(() => {
        cleanup();
    });

    it('renders live community_banner rows sorted by sortOrder with custom icon, color, secondary text, and carousel controls', () => {
        const table = createMockCommunityBannerTable([
            {
                id: 2n,
                slug: 'community-tiktok',
                eyebrow: 'COMUNIDAD · TIKTOK',
                title: 'Síguenos en TikTok',
                description: 'Clips y gameplays de estudios venezolanos.',
                secondaryText: 'Nuevos videos cada semana',
                ctaLabel: 'Ir a TikTok',
                ctaUrl: 'https://www.tiktok.com/@venezuelajuega',
                isExternal: true,
                iconKey: 'tiktok',
                accentColor: '#FE2C55',
                accentSecondary: '#25F4EE',
                backgroundImage: '',
                sortOrder: 2,
                isEnabled: true,
            },
            {
                id: 1n,
                slug: 'community-whatsapp',
                eyebrow: 'COMUNIDAD · WHATSAPP',
                title: 'Canal oficial de WhatsApp',
                description: 'Alertas directas de Game Jams y estrenos.',
                secondaryText: '+300 miembros conectados',
                ctaLabel: 'Unirme al canal',
                ctaUrl: '/jams',
                isExternal: false,
                iconKey: 'whatsapp',
                accentColor: '#25D366',
                accentSecondary: '#FFD02B',
                backgroundImage: '',
                sortOrder: 1,
                isEnabled: true,
            },
        ]);

        mockUseSpacetimeDB.mockReturnValue({
            connection: { db: { communityBanner: table } },
            isConnected: true,
            siteConfigMap: {
                [HOME_PROMO_BANNERS_CONFIG_KEY]: JSON.stringify({
                    enabled: true,
                    autoRotateMs: 6500,
                    layoutMode: 'carousel',
                    seeded: true,
                }),
            },
        });

        const onNavigate = vi.fn();
        const { getByText, getByRole, getByLabelText } = render(
            <HomeCommunityBanner onNavigate={onNavigate} />
        );

        // First banner by sortOrder (1)
        expect(getByText('COMUNIDAD · WHATSAPP')).toBeTruthy();
        expect(getByText('Canal oficial de WhatsApp')).toBeTruthy();
        expect(getByText('+300 miembros conectados')).toBeTruthy();

        // Internal CTA triggers onNavigate
        fireEvent.click(getByRole('button', { name: /Unirme al canal/i }));
        expect(onNavigate).toHaveBeenCalledWith('/jams');

        // Advance to second banner (TikTok)
        fireEvent.click(getByLabelText('Siguiente banner'));
        expect(getByText('COMUNIDAD · TIKTOK')).toBeTruthy();
        expect(getByText('Síguenos en TikTok')).toBeTruthy();
        expect(getByText('Nuevos videos cada semana')).toBeTruthy();
        const link = getByRole('link', { name: /Ir a TikTok/i });
        expect(link.getAttribute('href')).toBe('https://www.tiktok.com/@venezuelajuega');
        expect(link.getAttribute('target')).toBe('_blank');

        // Explicit pause/play toggle for WCAG 2.2.2 compliance
        const pauseBtn = getByLabelText('Pausar banners de comunidad');
        expect(pauseBtn.getAttribute('aria-pressed')).toBe('false');
        fireEvent.click(pauseBtn);
        expect(getByLabelText('Reanudar banners de comunidad').getAttribute('aria-pressed')).toBe('true');
    });

    it('renders all active banners side-by-side when layoutMode is grid', () => {
        const table = createMockCommunityBannerTable([
            {
                id: 1n,
                slug: 'community-discord',
                eyebrow: 'COMUNIDAD · DISCORD',
                title: 'Únete a Discord',
                description: 'Charla con devs.',
                secondaryText: '',
                ctaLabel: 'Discord',
                ctaUrl: 'https://discord.gg/venezuelajuega',
                isExternal: true,
                iconKey: 'discord',
                accentColor: '#5865F2',
                accentSecondary: '#22D3EE',
                backgroundImage: '',
                sortOrder: 1,
                isEnabled: true,
            },
            {
                id: 2n,
                slug: 'community-youtube',
                eyebrow: 'COMUNIDAD · YOUTUBE',
                title: 'Suscríbete en YouTube',
                description: 'Showcases y entrevistas.',
                secondaryText: '',
                ctaLabel: 'YouTube',
                ctaUrl: 'https://www.youtube.com/@venezuelajuega',
                isExternal: true,
                iconKey: 'youtube',
                accentColor: '#FF203A',
                accentSecondary: '#FFD02B',
                backgroundImage: '',
                sortOrder: 2,
                isEnabled: true,
            },
        ]);

        mockUseSpacetimeDB.mockReturnValue({
            connection: { db: { communityBanner: table } },
            isConnected: true,
            siteConfigMap: {
                [HOME_PROMO_BANNERS_CONFIG_KEY]: JSON.stringify({
                    enabled: true,
                    autoRotateMs: 6500,
                    layoutMode: 'grid',
                    seeded: true,
                }),
            },
        });

        const { getByText } = render(<HomeCommunityBanner onNavigate={vi.fn()} />);
        expect(getByText('Únete a Discord')).toBeTruthy();
        expect(getByText('Suscríbete en YouTube')).toBeTruthy();
    });

    it('returns null when disabled in site_config', () => {
        mockUseSpacetimeDB.mockReturnValue({
            connection: null,
            isConnected: false,
            siteConfigMap: {
                [HOME_PROMO_BANNERS_CONFIG_KEY]: JSON.stringify({
                    enabled: false,
                    autoRotateMs: 6500,
                    layoutMode: 'carousel',
                    seeded: true,
                }),
            },
        });

        const { queryByTestId } = render(<HomeCommunityBanner onNavigate={vi.fn()} />);
        expect(queryByTestId('home-community-banner')).toBeNull();
    });
});
