// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/preact';
import type { StreamItem } from '@/features/streams/types';

const mockUseSpacetimeDB = vi.fn();

vi.mock('@/spacetimedb/connection', () => ({
    useSpacetimeDB: () => mockUseSpacetimeDB(),
}));

vi.mock('@/spacetimedb/useSiteConfig', () => ({
    SITE_FEATURE_FLAGS: { BLOG: 'blog_enabled', XP: 'xp_enabled', STREAMS: 'streams_enabled' },
    useSiteConfig: () => ({ isFeatureEnabled: () => true }),
}));

vi.mock('@/features/blog', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@/features/blog')>();
    return { ...actual, useBlogFeed: () => ({ posts: [] }) };
});

vi.mock('@/features/streams', () => ({
    STREAM_PERMISSIONS: {
        STREAMS_PUBLISH_CHANNEL: 'streams_publish_channel',
        STREAMS_MANAGE_ANY: 'streams_manage_any',
    },
    StreamerProfileManager: () => null,
    detectStreamUrlsInSocials: () => [],
    getStreamKindLabel: () => '',
    getStreamPlatformMeta: () => ({ label: 'Twitch' }),
}));

import StreamCard from '@/features/streams/components/StreamCard';
import StreamsHeroSlider from '@/features/streams/components/StreamsHeroSlider';
import ProfilePage from '@/pages/ProfilePage';

const STREAM: StreamItem = {
    id: 'phase5-stream',
    slug: 'fase-cinco',
    title: 'Stream de prueba',
    description: 'Una transmisión de prueba.',
    url: 'https://www.twitch.tv/venezuela_juega',
    platform: 'twitch',
    category: 'gamedev',
    status: 'live',
    isHighlighted: false,
    highlightPriority: 0,
    streamer: { handle: 'venezuela_juega', displayName: 'Venezuela Juega' },
    tags: [],
    createdAt: 0,
};

const SECOND_STREAM: StreamItem = {
    ...STREAM,
    id: 'phase5-stream-2',
    slug: 'fase-cinco-dos',
    title: 'Segunda transmisión',
};

describe('Phase 5 streams and profile accessibility', () => {
    afterEach(() => {
        cleanup();
        vi.clearAllMocks();
    });

    it('exposes the StreamCard media action as a named keyboard-operable control', () => {
        const onSelect = vi.fn();
        const { getByRole } = render(
            <StreamCard stream={STREAM} isActive={false} onSelect={onSelect} />
        );

        const openButton = getByRole('button', { name: 'Ver transmisión: Stream de prueba' });
        expect(openButton.className).toContain('h-full');
        fireEvent.click(openButton);
        expect(onSelect).toHaveBeenCalledWith(STREAM);
    });

    it('provides a 44px manual pause and resume control for the Streams carousel', () => {
        const { getByRole, getByText } = render(
            <StreamsHeroSlider
                slides={[STREAM, SECOND_STREAM]}
                gamesBySlug={new Map()}
                onSelectStream={vi.fn()}
            />
        );

        const pauseButton = getByRole('button', {
            name: 'Pausar rotación automática de transmisiones',
        });
        expect(pauseButton.className).toContain('min-w-11');
        expect(pauseButton.className).toContain('min-h-11');
        expect(pauseButton.getAttribute('aria-pressed')).toBe('false');

        fireEvent.click(pauseButton);
        const resumeButton = getByRole('button', {
            name: 'Reanudar rotación automática de transmisiones',
        });
        expect(resumeButton.getAttribute('aria-pressed')).toBe('true');
        fireEvent.click(resumeButton);
        const pauseAgainButton = getByRole('button', {
            name: 'Pausar rotación automática de transmisiones',
        });
        expect(pauseAgainButton.getAttribute('aria-pressed')).toBe('false');
        expect(getByText('1 / 2')).toBeTruthy();
    });

    it('provides an accessible tablist with keyboard arrow navigation on ProfilePage', () => {
        mockUseSpacetimeDB.mockReturnValue({
            connection: null,
            identity: null,
            isConnected: false,
            isAuthenticated: true,
            isAuthConfigured: true,
            authUser: { sub: 'profile-test', name: 'Jugador de prueba' },
            myPublicProfile: null,
            myActivityMap: {},
            myPermissions: new Set<string>(),
            login: vi.fn(),
        });

        const { getByRole, getAllByRole } = render(<ProfilePage />);
        const tablist = getByRole('tablist', { name: 'Secciones del perfil' });
        const tabs = getAllByRole('tab');
        const selectedTab = tabs.find((tab) => tab.getAttribute('aria-selected') === 'true');

        expect(tabs).toHaveLength(3);
        expect(tabs.filter((tab) => tab.getAttribute('aria-selected') === 'true')).toHaveLength(1);
        expect(selectedTab?.getAttribute('aria-controls')).toBe('profile-panel-account');
        expect(getByRole('tabpanel', { name: 'Cuenta y Perfil' })).toBeTruthy();
        expect(getAllByRole('heading', { level: 1 })).toHaveLength(1);
        expect(tablist.contains(document.activeElement)).toBe(false);

        tabs[0].focus();
        fireEvent.keyDown(tabs[0], { key: 'ArrowRight' });
        expect(tabs[1].getAttribute('aria-selected')).toBe('true');
        expect(document.activeElement).toBe(tabs[1]);
    });
});