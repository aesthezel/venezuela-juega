// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, fireEvent, cleanup, within, waitFor } from '@testing-library/preact';
import { GameStatus, type Game } from '@/types';
import type { BlogPostView } from '@/features/blog/types';
import type { StreamItem } from '@/features/streams/types';
import { CATEGORY_PRESETS } from '@/features/catalog/components/hero';

const mockUseSpacetimeDB = vi.fn();
const mockUseBlogFeed = vi.fn();
const mockUseStreamsFeed = vi.fn();
const mockRoute = vi.fn();

vi.mock('@/spacetimedb/connection', () => ({
    useSpacetimeDB: () => mockUseSpacetimeDB(),
}));

vi.mock('@/features/blog/hooks/useBlogFeed', () => ({
    useBlogFeed: () => mockUseBlogFeed(),
}));

vi.mock('@/features/streams/hooks/useStreamsFeed', () => ({
    useStreamsFeed: () => mockUseStreamsFeed(),
}));

vi.mock('@/features/jam/registry', () => ({
    getActiveJams: () => [
        {
            slug: 'ggj-venezuela-2026',
            edition: '2026',
            name: 'Global Game Jam Venezuela 2026',
            shortName: 'GGJ VE 2026',
            tagline: '48 horas creando videojuegos en Venezuela',
            status: 'active',
            startDate: null,
            endDate: null,
            submissionUrl: null,
            platform: 'itch.io',
            objectives: [],
            prizes: [],
            isCharity: false,
            phases: [],
            faqs: [],
            sponsors: [],
            layout: [],
            customSections: {},
        },
    ],
}));

vi.mock('@/features/docs/registry', () => ({
    getAllDocs: () => [
        {
            slug: 'sapi-registro-propiedad-intelectual',
            title: 'Registro SAPI para videojuegos',
            description: 'Guía paso a paso para proteger tu obra.',
            category: 'legal',
            tags: ['legal'],
            status: 'published',
            readingTime: 8,
        },
    ],
}));

vi.mock('preact-router', () => ({
    route: (...args: unknown[]) => mockRoute(...args),
}));

import HomePage from '@/pages/HomePage';
import {
    computeHomeMetrics,
    countCategoryPresetMatches,
    selectHomeFeaturedGames,
    selectHomeLiveStreams,
    splitEditorialBlogPosts,
} from '@/features/home/homeData';
import { SITE_SECTIONS } from '@/spacetimedb/useSiteConfig';

function makeGame(overrides: Partial<Game> & { id: number; title: string; slug: string }): Game {
    return {
        platform: ['Windows', 'Linux'],
        genre: ['RPG'],
        developers: ['Estudio VE'],
        publishers: [],
        releaseDate: '2025-05-10',
        status: GameStatus.RELEASED,
        stores: [],
        links: [],
        engine: 'Godot',
        languages: ['Español'],
        imageUrl: 'https://example.com/cover.jpg',
        imageHero: 'https://example.com/hero.jpg',
        imageCover: '',
        description: 'Juego venezolano.',
        ...overrides,
    };
}

function makePost(overrides: Partial<BlogPostView> & { id: string; slug: string; title: string }): BlogPostView {
    return {
        idBigInt: BigInt(overrides.id),
        authorId: '0xabc',
        excerpt: 'Resumen del artículo de prueba.',
        coverImage: 'https://example.com/blog.jpg',
        category: 'noticias',
        tags: ['indie'],
        status: 'published',
        content: { version: 1, blocks: [] },
        createdAt: 1_765_000_000_000,
        updatedAt: 1_765_000_000_000,
        publishedAt: 1_765_000_000_000,
        readingTimeMinutes: 4,
        ...overrides,
    };
}

function makeStream(overrides: Partial<StreamItem> & { id: string; slug: string; title: string }): StreamItem {
    return {
        description: 'Stream en vivo de prueba',
        url: 'https://twitch.tv/venezuelajuega',
        platform: 'twitch',
        category: 'venezuelan-games',
        status: 'live',
        isHighlighted: false,
        highlightPriority: 0,
        streamer: {
            handle: 'venezuelajuega',
            displayName: 'Venezuela Juega',
        },
        tags: [],
        viewerCount: 42,
        createdAt: 1_765_000_000_000,
        ...overrides,
    };
}

const SAMPLE_GAMES: Game[] = [
    makeGame({
        id: 1,
        slug: 'alma-criolla',
        title: 'Alma Criolla',
        genre: ['RPG', 'Aventura'],
        platform: ['Windows'],
        developers: ['Estudio Alfa'],
        releaseDate: '2020-04-12',
        isHighlighted: true,
    }),
    makeGame({
        id: 2,
        slug: 'salto-angel',
        title: 'Salto Ángel',
        genre: ['Plataformas'],
        platform: ['Android'],
        developers: ['Estudio Beta'],
        status: GameStatus.RELEASED_DEMO,
        releaseDate: '2026-12-20',
    }),
    makeGame({
        id: 3,
        slug: 'caracas-neon',
        title: 'Caracas Neón',
        genre: ['RPG', 'Acción'],
        platform: ['Windows', 'PlayStation 5'],
        developers: ['Estudio Alfa'],
        status: GameStatus.IN_DEVELOPMENT,
        releaseDate: '2026-08-01',
    }),
];

const SAMPLE_JAMS: Game[] = [
    makeGame({
        id: 99,
        slug: 'jam-title',
        title: 'Prototipo 48H',
        developers: ['Jam Team'],
        Jam_Edition: '2026',
        Jam_Org_UID: 'ggj',
    }),
];

describe('homeData pure selectors', () => {
    it('computes accurate metrics summary with top genres, platforms, and status breakdown', () => {
        const metrics = computeHomeMetrics(SAMPLE_GAMES, SAMPLE_JAMS);
        expect(metrics.totalGames).toBe(4);
        expect(metrics.catalogGames).toBe(3);
        expect(metrics.jamGamesCount).toBe(1);
        expect(metrics.uniqueDevelopers).toBe(3);
        expect(metrics.topGenres[0]).toEqual({ name: 'RPG', count: 2, pct: 100 });
        expect(metrics.topPlatforms[0]).toEqual({ name: 'Windows', count: 2, pct: 100 });
        expect(metrics.statusSummary).toEqual({
            released: 1,
            demo: 1,
            inDevelopment: 1,
            other: 0,
        });
    });

    it('reconciles unclassified statuses in statusSummary.other so totals match catalogGames', () => {
        const gamesWithOther = [
            ...SAMPLE_GAMES,
            makeGame({ id: 4, slug: 'pausado-ve', title: 'Proyecto Pausado', status: GameStatus.ON_HOLD }),
            makeGame({ id: 5, slug: 'perdido-ve', title: 'Archivo Perdido', status: GameStatus.LOST_MEDIA }),
        ];
        const metrics = computeHomeMetrics(gamesWithOther, SAMPLE_JAMS);
        expect(metrics.statusSummary).toEqual({
            released: 1,
            demo: 1,
            inDevelopment: 1,
            other: 2,
        });
        const sumStatuses =
            metrics.statusSummary.released +
            metrics.statusSummary.demo +
            metrics.statusSummary.inDevelopment +
            metrics.statusSummary.other;
        expect(sumStatuses).toBe(metrics.catalogGames);
        expect(metrics.catalogGames + metrics.jamGamesCount).toBe(metrics.totalGames);
    });

    it('respects dynamic topPlatformsLimit (default 5, custom 3 or 10)', () => {
        const manyPlatformsGame = makeGame({
            id: 99,
            slug: 'multi-platform',
            title: 'Multi Platform',
            platform: ['Windows', 'Web', 'Android', 'Linux', 'macOS', 'iOS', 'Nintendo Switch'],
        });

        expect(computeHomeMetrics([manyPlatformsGame], []).topPlatforms).toHaveLength(5);
        expect(computeHomeMetrics([manyPlatformsGame], [], 3).topPlatforms).toHaveLength(3);
        expect(computeHomeMetrics([manyPlatformsGame], [], 10).topPlatforms).toHaveLength(7);
    });

    it('selects featured games and strictly filters live streams', () => {
        const featured = selectHomeFeaturedGames(SAMPLE_GAMES, 2);
        expect(featured).toHaveLength(2);
        expect(featured[0].slug).toBe('alma-criolla');

        const streams = [
            makeStream({ id: '1', slug: 'vod-1', title: 'VOD anterior', status: 'vod', viewerCount: 500 }),
            makeStream({ id: '2', slug: 'live-low', title: 'Live normal', status: 'live', viewerCount: 10 }),
            makeStream({ id: '3', slug: 'live-top', title: 'Live destacado', status: 'live', highlightPriority: 10, viewerCount: 80 }),
        ];
        const live = selectHomeLiveStreams(streams, 3);
        expect(live.map((s) => s.slug)).toEqual(['live-top', 'live-low']);
    });

    it('splits published blog posts for 3-column bento and ignores drafts', () => {
        const posts = [
            makePost({ id: '1', slug: 'draft-1', title: 'Borrador', status: 'draft' }),
            makePost({ id: '2', slug: 'pub-1', title: 'Pub 1' }),
            makePost({ id: '3', slug: 'pub-2', title: 'Pub 2' }),
            makePost({ id: '4', slug: 'pub-3', title: 'Pub 3' }),
            makePost({ id: '5', slug: 'pub-4', title: 'Pub 4' }),
        ];
        const split = splitEditorialBlogPosts(posts);
        expect(split.totalPublished).toBe(4);
        expect(split.visualPosts.map((p) => p.slug)).toEqual(['pub-1', 'pub-2']);
        expect(split.listPosts.map((p) => p.slug)).toEqual(['pub-3', 'pub-4']);
    });

    it('counts CategoryPreset matches deterministically', () => {
        const pcPreset = CATEGORY_PRESETS.find((p) => p.id === 'pc')!;
        const pcResult = countCategoryPresetMatches(pcPreset, SAMPLE_GAMES, SAMPLE_JAMS);
        expect(pcResult.count).toBe(2);
        expect(pcResult.coverSrc).toBe('https://example.com/hero.jpg');

        const jamPreset = CATEGORY_PRESETS.find((p) => p.id === 'gamejam')!;
        expect(countCategoryPresetMatches(jamPreset, SAMPLE_GAMES, SAMPLE_JAMS).count).toBe(1);
    });
});

describe('HomePage Hub & Feature Flag Gating', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockUseSpacetimeDB.mockReturnValue({
            siteConfigMap: {},
            isSiteConfigLoaded: true,
        });
        mockUseBlogFeed.mockReturnValue({
            posts: [
                makePost({ id: '1', slug: 'post-one', title: 'Primera crónica' }),
                makePost({ id: '2', slug: 'post-two', title: 'Segunda crónica' }),
                makePost({ id: '3', slug: 'post-three', title: 'Tercera crónica' }),
            ],
            isLoading: false,
        });
        mockUseStreamsFeed.mockReturnValue({
            streams: [makeStream({ id: '10', slug: 'stream-live', title: 'Jugando Indie VE' })],
            isLoading: false,
        });
    });

    afterEach(() => {
        cleanup();
    });

    it('renders all Hub fragments when flags are enabled and live streams exist', async () => {
        const onSelectCategoryPreset = vi.fn();
        const onSelectGenre = vi.fn();

        const { getByTestId, getByText } = render(
            <HomePage
                path="/"
                games={SAMPLE_GAMES}
                jamGames={SAMPLE_JAMS}
                onGameClick={vi.fn()}
                onSelectCategoryPreset={onSelectCategoryPreset}
                onSelectGenre={onSelectGenre}
            />
        );

        expect(getByTestId('home-hub-page')).toBeTruthy();
        expect(getByTestId('hero-stacked-slider')).toBeTruthy();
        expect(getByTestId('home-categories-section')).toBeTruthy();
        expect(getByTestId('home-spotlight-banner')).toBeTruthy();
        expect(getByTestId('home-release-calendar-section')).toBeTruthy();
        expect(getByTestId('home-community-banner')).toBeTruthy();
        expect(getByTestId('home-metrics-section')).toBeTruthy();
        expect(getByTestId('home-about-band')).toBeTruthy();

        await waitFor(() => {
            expect(getByTestId('home-live-streams-section')).toBeTruthy();
            expect(getByTestId('home-blog-section')).toBeTruthy();
        });

        expect(getByText('En vivo ahora')).toBeTruthy();
        expect(getByText('Jugando Indie VE')).toBeTruthy();
        expect(getByText('Primera crónica')).toBeTruthy();
        expect(getByText('Tercera crónica')).toBeTruthy();
        expect(getByText('Evolución de la industria')).toBeTruthy();
        expect(getByText('Top 5')).toBeTruthy();

        // Click stream card navigates to /streams/<slug>
        fireEvent.click(getByText('Jugando Indie VE'));
        expect(mockRoute).toHaveBeenCalledWith('/streams/stream-live');

        // Click category preset triggers onSelectCategoryPreset
        const catSection = getByTestId('home-categories-section');
        fireEvent.click(within(catSection).getByRole('button', { name: /Juegos de computadora/ }));
        expect(onSelectCategoryPreset).toHaveBeenCalledWith(
            expect.objectContaining({ id: 'pc' })
        );

        // Click genre chip triggers onSelectGenre
        fireEvent.click(within(catSection).getByRole('button', { name: /RPG/ }));
        expect(onSelectGenre).toHaveBeenCalledWith('RPG');

        // HomeHero exposes explicit pause/play carousel control and hides text on inactive slides
        const heroSlider = getByTestId('hero-stacked-slider');
        expect(within(heroSlider).getByText('Alma Criolla')).toBeTruthy();
        expect(within(heroSlider).queryByText('Salto Ángel')).toBeNull();
        const pauseHeroBtn = within(getByTestId('home-hub-page')).getByRole('button', {
            name: 'Pausar carrusel de portada',
        });
        expect(pauseHeroBtn.getAttribute('aria-pressed')).toBe('false');
        fireEvent.click(pauseHeroBtn);
        expect(
            within(getByTestId('home-hub-page')).getByRole('button', {
                name: 'Reanudar carrusel de portada',
            }).getAttribute('aria-pressed')
        ).toBe('true');

        // HomeMetricsSection reconciles Estado del catálogo without duplicating top genres panel
        const metricsSection = getByTestId('home-metrics-section');
        expect(within(metricsSection).getByText('Estado de los juegos')).toBeTruthy();
        expect(within(metricsSection).getByText('Sin estado: 0')).toBeTruthy();
        expect(within(metricsSection).queryByText('Géneros más frecuentes')).toBeNull();
    });

    it('does NOT call useBlogFeed or useStreamsFeed when site config is unloaded or disabled', () => {
        mockUseSpacetimeDB.mockReturnValue({
            siteConfigMap: {},
            isSiteConfigLoaded: false,
        });

        const unloaded = render(
            <HomePage
                path="/"
                games={SAMPLE_GAMES}
                jamGames={SAMPLE_JAMS}
                onGameClick={vi.fn()}
                onSelectCategoryPreset={vi.fn()}
                onSelectGenre={vi.fn()}
            />
        );

        expect(unloaded.queryByTestId('home-blog-section')).toBeNull();
        expect(unloaded.queryByTestId('home-live-streams-section')).toBeNull();
        expect(mockUseBlogFeed).not.toHaveBeenCalled();
        expect(mockUseStreamsFeed).not.toHaveBeenCalled();
        cleanup();

        mockUseSpacetimeDB.mockReturnValue({
            siteConfigMap: {
                [SITE_SECTIONS.BLOG]: 'false',
                [SITE_SECTIONS.STREAMS]: 'false',
                [SITE_SECTIONS.CHARTS]: 'false',
            },
            isSiteConfigLoaded: true,
        });

        const disabled = render(
            <HomePage
                path="/"
                games={SAMPLE_GAMES}
                jamGames={SAMPLE_JAMS}
                onGameClick={vi.fn()}
                onSelectCategoryPreset={vi.fn()}
                onSelectGenre={vi.fn()}
            />
        );

        expect(disabled.queryByTestId('home-blog-section')).toBeNull();
        expect(disabled.queryByTestId('home-live-streams-section')).toBeNull();
        expect(disabled.queryByTestId('home-metrics-section')).toBeNull();
        expect(mockUseBlogFeed).not.toHaveBeenCalled();
        expect(mockUseStreamsFeed).not.toHaveBeenCalled();
    });

    it('hides Live Streams section completely when streams are enabled but none are live', async () => {
        mockUseStreamsFeed.mockReturnValue({
            streams: [makeStream({ id: '20', slug: 'vod-only', title: 'Grabado', status: 'vod' })],
            isLoading: false,
        });

        const { queryByTestId, queryByText } = render(
            <HomePage
                path="/"
                games={SAMPLE_GAMES}
                jamGames={SAMPLE_JAMS}
                onGameClick={vi.fn()}
                onSelectCategoryPreset={vi.fn()}
                onSelectGenre={vi.fn()}
            />
        );

        await waitFor(() => expect(mockUseStreamsFeed).toHaveBeenCalled());
        expect(queryByTestId('home-live-streams-section')).toBeNull();
        expect(queryByText('En vivo ahora')).toBeNull();
    });
});
