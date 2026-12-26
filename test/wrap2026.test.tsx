// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, fireEvent, cleanup, waitFor, within } from '@testing-library/preact';
import { GameStatus, type Game, type JamSettingRow } from '@/types';
import { SITE_FEATURE_FLAGS } from '@/spacetimedb/useSiteConfig';

const mockUseSpacetimeDB = vi.fn();
const mockRoute = vi.fn();
const mockConfetti = vi.fn();

vi.mock('canvas-confetti', () => ({
    default: (...args: unknown[]) => mockConfetti(...args),
}));

vi.mock('@/spacetimedb/connection', () => ({
    useSpacetimeDB: () => mockUseSpacetimeDB(),
}));

vi.mock('@/features/blog/hooks/useBlogFeed', () => ({
    useBlogFeed: () => ({ posts: [], isLoading: false }),
}));

vi.mock('@/features/streams/hooks/useStreamsFeed', () => ({
    useStreamsFeed: () => ({ streams: [], isLoading: false }),
}));

vi.mock('@/features/jam/registry', () => ({
    getActiveJams: () => [
        {
            slug: 'juntos-game-jam',
            edition: 'i',
            name: 'Juntos: Game Jam para Venezuela',
            shortName: 'Juntos Game Jam',
            tagline: 'Ayuda a los afectados en el terremoto',
            status: 'ended',
            startDate: new Date('2026-07-24T13:00:00-04:00'),
            endDate: new Date('2026-07-26T23:59:59-04:00'),
            submissionUrl: null,
            platform: 'itch.io',
            objectives: [],
            prizes: [],
            isCharity: true,
            phases: [],
            faqs: [],
            sponsors: [],
            layout: [],
            customSections: {},
            locationCity: null,
            attendanceMode: 'online',
            organizerName: 'Venezuela Juega & Global Game Jam',
        },
        {
            slug: 'women-game-jam-2026',
            edition: '2026',
            name: 'Women Game Jam Venezuela 2026',
            shortName: 'Women Game Jam',
            tagline: '48 horas para crear',
            status: 'ended',
            startDate: new Date('2026-10-16T07:00:00-04:00'),
            endDate: new Date('2026-10-18T00:00:00-04:00'),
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
            locationCity: 'Valencia',
            attendanceMode: 'hybrid',
            organizerName: 'Women Game Jam Venezuela & Venezuela Juega',
        },
    ],
    getAllJams: () => [
        {
            slug: 'juntos-game-jam',
            edition: 'i',
            name: 'Juntos: Game Jam para Venezuela',
            shortName: 'Juntos Game Jam',
            tagline: 'Ayuda a los afectados en el terremoto',
            status: 'ended',
            startDate: new Date('2026-07-24T13:00:00-04:00'),
            endDate: new Date('2026-07-26T23:59:59-04:00'),
            submissionUrl: null,
            platform: 'itch.io',
            objectives: [],
            prizes: [],
            isCharity: true,
            phases: [],
            faqs: [],
            sponsors: [],
            layout: [],
            customSections: {},
            locationCity: null,
            attendanceMode: 'online',
            organizerName: 'Venezuela Juega & Global Game Jam',
        },
        {
            slug: 'women-game-jam-2026',
            edition: '2026',
            name: 'Women Game Jam Venezuela 2026',
            shortName: 'Women Game Jam',
            tagline: '48 horas para crear',
            status: 'ended',
            startDate: new Date('2026-10-16T07:00:00-04:00'),
            endDate: new Date('2026-10-18T00:00:00-04:00'),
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
            locationCity: 'Valencia',
            attendanceMode: 'hybrid',
            organizerName: 'Women Game Jam Venezuela & Venezuela Juega',
        },
    ],
}));

vi.mock('preact-router', () => ({
    route: (...args: unknown[]) => mockRoute(...args),
}));

import {
    WRAP_2026_SLIDES,
    buildWrap2026ShareText,
    computeWrap2026Stats,
    extractGameMonth,
    extractGameYear,
    normalizeWrapGenre,
} from '@/features/wrap2026/wrap2026Analytics';
import HomePage from '@/pages/HomePage';

function makeGame(overrides: Partial<Game> & { id: number; slug: string; title: string }): Game {
    return {
        platform: ['Windows'],
        genre: ['Action'],
        developers: ['Estudio VE'],
        publishers: [],
        releaseDate: '2026-04-10',
        status: GameStatus.RELEASED,
        stores: [{ name: 'Steam', url: 'https://store.steampowered.com/app/1' }],
        links: [],
        engine: 'Godot',
        languages: ['Español'],
        imageUrl: '',
        imageHero: '',
        imageCover: 'https://example.com/cover.jpg',
        description: 'Juego venezolano de prueba.',
        ...overrides,
    };
}

const SAMPLE_CATALOG: Game[] = [
    makeGame({
        id: 1,
        uid: 'vj_cat1',
        slug: 'echoes-2026',
        title: 'Echoes of Avila',
        releaseDate: '2026-02-15',
        genre: ['Puzzle', 'Rompecabezas', 'Psychological Horror'],
        developers: ['Estudio Alfa', 'Ana Dev'],
        engine: 'Godot',
        isHighlighted: true,
        imageCover: 'https://example.com/echoes.jpg',
        screenshots: ['https://example.com/echoes-ss1.jpg'],
    }),
    makeGame({
        id: 2,
        uid: 'vj_cat2',
        slug: 'llanos-2026',
        title: 'Llanos Run',
        releaseDate: '2026-10-20',
        status: GameStatus.IN_DEVELOPMENT,
        genre: ['Adventure'],
        developers: ['Estudio Alfa'],
        engine: 'No especificado',
        imageCover: '',
    }),
    makeGame({
        id: 3,
        uid: 'vj_cat3',
        slug: 'legacy-2025',
        title: 'Old Relic',
        releaseDate: '2025-05-01',
        genre: ['Action'],
        developers: ['Estudio Viejo'],
        engine: 'Unity',
    }),
];

const SAMPLE_JAMS: Game[] = [
    makeGame({
        id: 101,
        uid: 'vj_jam1',
        slug: 'mask-2026',
        title: 'Mask Myth',
        releaseDate: '2026-02-06',
        Jam_Org_UID: '5',
        Jam_Edition: '2026',
        genre: ['Aventura'],
        developers: ['Ana Dev', 'Luis Dev'],
        engine: 'Unity',
        stores: [{ name: 'Itch', url: 'https://itch.io/mask' }],
        imageCover: 'https://example.com/mask.jpg',
    }),
    makeGame({
        id: 102,
        uid: 'vj_jam2',
        slug: 'juntos-2026',
        title: 'Solidaridad Jam',
        releaseDate: '',
        Jam_Org_UID: '9',
        Jam_Edition: '2026',
        genre: ['Casual'],
        developers: ['Carlos Dev'],
        engine: 'Por determinar',
        stores: [{ name: 'Itch', url: 'https://itch.io/juntos' }],
        imageCover: 'https://example.com/juntos.jpg',
    }),
    makeGame({
        id: 103,
        uid: 'vj_jam3',
        slug: 'jam-2025',
        title: 'Prev Jam Game',
        releaseDate: '2025-02-01',
        Jam_Org_UID: '5',
        Jam_Edition: '2025',
        developers: ['Carlos Dev'],
    }),
];

const SAMPLE_SETTINGS: JamSettingRow[] = [
    {
        UID: '5',
        Organization: 'Global Game Jam',
        Venue: 'Caracas Game Jam',
        Venue_City: 'Caracas',
        Order_Priority: '2',
    },
    {
        UID: '9',
        Organization: 'Global Game Jam',
        Venue: 'Juntos: Game Jam para Venezuela',
        Venue_City: 'Mundial',
        Order_Priority: '1',
    },
];

describe('wrap2026Analytics pure engine', () => {
    it('extracts years and months safely and normalizes genres', () => {
        expect(extractGameYear(SAMPLE_CATALOG[0])).toBe(2026);
        expect(extractGameMonth(SAMPLE_CATALOG[0])).toBe(2);
        expect(extractGameYear(SAMPLE_JAMS[1])).toBe(2026);
        expect(extractGameMonth(SAMPLE_JAMS[1])).toBeNull();
        expect(normalizeWrapGenre('Puzzle')).toBe('Rompecabezas');
        expect(normalizeWrapGenre('Psychological Horror')).toBe('Terror');
        expect(normalizeWrapGenre('Adventure')).toBe('Aventura');
    });

    it('computes 2026 totals, YoY vs 2025, venues, creators, showcase and telemetry', () => {
        const stats = computeWrap2026Stats({
            games: SAMPLE_CATALOG,
            jamGames: SAMPLE_JAMS,
            jamSettings: SAMPLE_SETTINGS,
            gameStatsMap: {
                'echoes-2026': { gameSlug: 'echoes-2026', totalHearts: 18, totalVisits: 240 },
                'mask-2026': { gameSlug: 'mask-2026', totalHearts: 5, totalVisits: 40 },
            },
        });

        expect(stats.catalogCount).toBe(2);
        expect(stats.jamCount).toBe(2);
        expect(stats.totalCount).toBe(4);
        expect(stats.prevYearCatalog).toBe(1);
        expect(stats.prevYearJams).toBe(1);
        expect(stats.prevYearTotal).toBe(2);
        expect(stats.yoyGrowthPct).toBe(100);
        expect(stats.jamGrowthPct).toBe(100);
        expect(stats.releasedCount).toBe(1);
        expect(stats.inDevCount).toBe(1);
        expect(stats.peakMonth?.shortLabel).toBe('Feb');
        expect(stats.peakMonth?.total).toBe(2);
        // Includes July via Juntos Game Jam CMS startDate fallback for undated jam entries
        expect(stats.monthlyActivity[6].shortLabel).toBe('Jul');
        expect(stats.monthlyActivity[6].jams).toBe(1);
        expect(stats.activeMonthsCount).toBe(3);

        // Excludes unspecified engines
        expect(stats.topEngines.map((e) => e.label)).toEqual(['Godot', 'Unity']);
        // Deduplicates Puzzle/Rompecabezas and merges Adventure/Aventura
        expect(stats.topGenres[0]).toEqual({ label: 'Aventura', count: 2, pctOfMax: 100 });
        expect(stats.topGenres.some((g) => g.label === 'Rompecabezas')).toBe(true);
        expect(stats.topGenres.some((g) => g.label === 'Terror')).toBe(true);

        // Jam venue names resolved from jamSettings
        expect(stats.jamVenues.map((v) => v.venue).sort()).toEqual([
            'Caracas Game Jam',
            'Juntos: Game Jam para Venezuela',
        ]);

        // Creators & collaborative count
        expect(stats.uniqueCreatorsCount).toBe(4);
        expect(stats.collaborativeGamesCount).toBe(2);
        expect(stats.topCreators[0].name).toBe('Estudio Alfa');
        expect(stats.topCreators[0].total).toBe(2);

        // Showcase prioritizes valid cover + catalog + highlighted + live stats
        expect(stats.showcaseGames[0].slug).toBe('echoes-2026');
        // Slide backdrops prefer widescreen screenshots and assign distinct contextual art per slide
        expect(stats.slideBackdrops.intro?.url).toBe('https://example.com/echoes-ss1.jpg');
        expect(stats.slideBackdrops.intro?.kind).toBe('screenshot');
        expect(stats.slideBackdrops.totals?.url).toBe('https://example.com/mask.jpg');
        expect(stats.slideBackdrops.jams?.url).toBe('https://example.com/juntos.jpg');
        expect(stats.communityTelemetry.totalLikes).toBe(23);
        expect(stats.communityTelemetry.totalVisits).toBe(280);
        expect(stats.communityTelemetry.topGame?.slug).toBe('echoes-2026');

        // Share text includes headline stats and direct share link
        const shareText = buildWrap2026ShareText(stats);
        expect(shareText).toContain('La industria en 2026');
        expect(shareText).toContain('https://venezuelajuega.com/industria-2026');
        expect(shareText).toContain('4 videojuegos registrados');
        expect(shareText).toContain('+100%');
    });
});

describe('Wrap 2026 banner gating & Stories modal flow', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockUseSpacetimeDB.mockReturnValue({
            siteConfigMap: {},
            isSiteConfigLoaded: true,
            gameStatsMap: {
                'echoes-2026': { gameSlug: 'echoes-2026', totalHearts: 12, totalVisits: 120 },
            },
        });
        Object.defineProperty(navigator, 'clipboard', {
            configurable: true,
            value: {
                writeText: vi.fn().mockResolvedValue(undefined),
            },
        });
    });

    afterEach(() => {
        cleanup();
    });

    it('renders the Wrap 2026 banner BEFORE HomeHero in DOM order when enabled', () => {
        const { getByTestId, container } = render(
            <HomePage
                path="/"
                games={SAMPLE_CATALOG}
                jamGames={SAMPLE_JAMS}
                jamSettings={SAMPLE_SETTINGS}
                onGameClick={vi.fn()}
                onSelectCategoryPreset={vi.fn()}
                onSelectGenre={vi.fn()}
            />
        );

        const banner = getByTestId('wrap-2026-banner');
        const hero = container.querySelector('[aria-label="Inicio de Venezuela Juega"]');
        expect(hero).toBeTruthy();
        const relation = banner.compareDocumentPosition(hero!);
        expect(relation & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it('hides the banner when config is unloaded or flag is false for visitors, and respects Super Admin bypass', () => {
        mockUseSpacetimeDB.mockReturnValue({
            siteConfigMap: {},
            isSiteConfigLoaded: false,
            gameStatsMap: {},
        });
        const unloaded = render(
            <HomePage
                path="/"
                games={SAMPLE_CATALOG}
                jamGames={SAMPLE_JAMS}
                onGameClick={vi.fn()}
                onSelectCategoryPreset={vi.fn()}
                onSelectGenre={vi.fn()}
            />
        );
        expect(unloaded.queryByTestId('wrap-2026-banner')).toBeNull();
        cleanup();

        mockUseSpacetimeDB.mockReturnValue({
            siteConfigMap: { [SITE_FEATURE_FLAGS.WRAP_2026]: 'false' },
            isSiteConfigLoaded: true,
            gameStatsMap: {},
        });
        const disabledVisitor = render(
            <HomePage
                path="/"
                games={SAMPLE_CATALOG}
                jamGames={SAMPLE_JAMS}
                onGameClick={vi.fn()}
                onSelectCategoryPreset={vi.fn()}
                onSelectGenre={vi.fn()}
            />
        );
        expect(disabledVisitor.queryByTestId('wrap-2026-banner')).toBeNull();
        cleanup();

        mockUseSpacetimeDB.mockReturnValue({
            siteConfigMap: { [SITE_FEATURE_FLAGS.WRAP_2026]: 'false' },
            isSiteConfigLoaded: true,
            myRoles: new Set(['superadmin']),
            visitorPreviewMode: false,
            gameStatsMap: {},
        });
        const superAdmin = render(
            <HomePage
                path="/"
                games={SAMPLE_CATALOG}
                jamGames={SAMPLE_JAMS}
                onGameClick={vi.fn()}
                onSelectCategoryPreset={vi.fn()}
                onSelectGenre={vi.fn()}
            />
        );
        expect(superAdmin.getByTestId('wrap-2026-banner')).toBeTruthy();
        cleanup();

        mockUseSpacetimeDB.mockReturnValue({
            siteConfigMap: { [SITE_FEATURE_FLAGS.WRAP_2026]: 'false' },
            isSiteConfigLoaded: true,
            myRoles: new Set(['superadmin']),
            visitorPreviewMode: true,
            gameStatsMap: {},
        });
        const visitorPreview = render(
            <HomePage
                path="/"
                games={SAMPLE_CATALOG}
                jamGames={SAMPLE_JAMS}
                onGameClick={vi.fn()}
                onSelectCategoryPreset={vi.fn()}
                onSelectGenre={vi.fn()}
            />
        );
        expect(visitorPreview.queryByTestId('wrap-2026-banner')).toBeNull();
    });

    it('opens Stories modal, navigates slides, pauses, copies summary on finale, closes on Escape and restores focus', async () => {
        const onEnsureJamData = vi.fn();
        const { getByTestId, queryByTestId } = render(
            <HomePage
                path="/"
                games={SAMPLE_CATALOG}
                jamGames={SAMPLE_JAMS}
                jamSettings={SAMPLE_SETTINGS}
                onGameClick={vi.fn()}
                onSelectCategoryPreset={vi.fn()}
                onSelectGenre={vi.fn()}
                onEnsureJamData={onEnsureJamData}
            />
        );

        const trigger = getByTestId('wrap-2026-banner-trigger');
        fireEvent.click(trigger);
        expect(onEnsureJamData).toHaveBeenCalledTimes(1);

        const modal = await waitFor(() => getByTestId('wrap-2026-stories-modal'));
        expect(modal.getAttribute('role')).toBe('dialog');
        expect(modal.getAttribute('aria-modal')).toBe('true');

        // 8 progress tabs with active animated progress bar inside the active segment
        const tabs = within(modal).getAllByRole('tab');
        expect(tabs).toHaveLength(WRAP_2026_SLIDES.length);
        expect(tabs[0].getAttribute('aria-selected')).toBe('true');
        const activeBar = within(tabs[0]).getByTestId('wrap-2026-active-progress');
        expect(activeBar).toBeTruthy();
        // Guard against Tailwind v4 standalone `scale` overriding GSAP's `transform: scaleX(...)`
        expect(activeBar.className).not.toContain('scale-x-0');
        // GSAP normalizes `left center` to `0% 50%` and immediately attaches `transform: scale(...)`
        expect(['left center', '0% 50%']).toContain(activeBar.style.transformOrigin);
        expect(activeBar.style.transform).toContain('scale');

        // Navigate with buttons & keyboard arrows
        fireEvent.click(within(modal).getByRole('button', { name: 'Siguiente diapositiva' }));
        expect(within(modal).getAllByRole('tab')[1].getAttribute('aria-selected')).toBe('true');

        fireEvent.keyDown(document, { key: 'ArrowRight' });
        await waitFor(() => {
            expect(within(modal).getAllByRole('tab')[2].getAttribute('aria-selected')).toBe('true');
        });

        fireEvent.keyDown(document, { key: 'ArrowLeft' });
        await waitFor(() => {
            expect(within(modal).getAllByRole('tab')[1].getAttribute('aria-selected')).toBe('true');
        });

        // Pause / Resume toggle
        const pauseBtn = within(modal).getByRole('button', { name: 'Pausar La industria en 2026' });
        expect(pauseBtn.getAttribute('aria-pressed')).toBe('false');
        fireEvent.click(pauseBtn);
        await waitFor(() => {
            expect(
                within(modal).getByRole('button', { name: 'Reanudar La industria en 2026' }).getAttribute('aria-pressed')
            ).toBe('true');
        });

        // Jump to finale slide & copy summary + direct share link
        fireEvent.click(tabs[WRAP_2026_SLIDES.length - 1]);
        const copyBtn = await waitFor(() =>
            within(modal).getByRole('button', { name: 'Copiar resumen' })
        );
        fireEvent.click(copyBtn);
        await waitFor(() => {
            expect(navigator.clipboard.writeText).toHaveBeenCalledTimes(1);
            expect(within(modal).getByRole('button', { name: 'Copiado' })).toBeTruthy();
        });

        const copyLinkBtn = within(modal).getByRole('button', { name: 'Copiar enlace' });
        fireEvent.click(copyLinkBtn);
        await waitFor(() => {
            expect(navigator.clipboard.writeText).toHaveBeenLastCalledWith(
                expect.stringContaining('/industria-2026')
            );
            expect(within(modal).getByRole('button', { name: 'Enlace copiado' })).toBeTruthy();
        });

        // Close on Escape and restore focus to trigger
        fireEvent.keyDown(document, { key: 'Escape' });
        await waitFor(() => {
            expect(queryByTestId('wrap-2026-stories-modal')).toBeNull();
        });
        expect(document.activeElement).toBe(trigger);
    });

    it('auto-opens the modal directly on /industria-2026 and returns to / when closed', async () => {
        const onEnsureJamData = vi.fn();
        const { getByTestId, queryByTestId } = render(
            <HomePage
                path="/industria-2026"
                autoOpenWrap2026
                games={SAMPLE_CATALOG}
                jamGames={SAMPLE_JAMS}
                jamSettings={SAMPLE_SETTINGS}
                onGameClick={vi.fn()}
                onSelectCategoryPreset={vi.fn()}
                onSelectGenre={vi.fn()}
                onEnsureJamData={onEnsureJamData}
            />
        );

        const modal = await waitFor(() => getByTestId('wrap-2026-stories-modal'));
        expect(modal).toBeTruthy();
        expect(onEnsureJamData).toHaveBeenCalledTimes(1);

        fireEvent.keyDown(document, { key: 'Escape' });
        await waitFor(() => {
            expect(queryByTestId('wrap-2026-stories-modal')).toBeNull();
        });
        expect(mockRoute).toHaveBeenCalledWith('/', true);
    });

    it('keeps progress bar animating even when prefers-reduced-motion: reduce is active', async () => {
        const originalMatchMedia = window.matchMedia;
        window.matchMedia = vi.fn().mockImplementation((query: string) => ({
            matches: query.includes('prefers-reduced-motion: reduce'),
            media: query,
            onchange: null,
            addListener: vi.fn(),
            removeListener: vi.fn(),
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
            dispatchEvent: vi.fn(),
        }));

        try {
            const { getByTestId } = render(
                <HomePage
                    path="/industria-2026"
                    autoOpenWrap2026
                    games={SAMPLE_CATALOG}
                    jamGames={SAMPLE_JAMS}
                    jamSettings={SAMPLE_SETTINGS}
                    onGameClick={vi.fn()}
                    onSelectCategoryPreset={vi.fn()}
                    onSelectGenre={vi.fn()}
                />
            );

            const modal = await waitFor(() => getByTestId('wrap-2026-stories-modal'));
            const activeBar = within(modal).getByTestId('wrap-2026-active-progress');
            expect(activeBar.className).not.toContain('scale-x-0');
            // GSAP attaches an inline transform (scaleX) rather than freezing at static 100%
            await waitFor(() => {
                expect(activeBar.style.transform).toContain('scale');
            });
        } finally {
            window.matchMedia = originalMatchMedia;
        }
    });
});
