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