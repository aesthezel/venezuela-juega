// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, fireEvent, cleanup, within, waitFor } from '@testing-library/preact';
import { GameStatus, type Game } from '@/types';

const mockUseSpacetimeDB = vi.fn();
const mockRoute = vi.fn();
const mockTrackNav = vi.fn();

vi.mock('@/spacetimedb/connection', () => ({
    useSpacetimeDB: () => mockUseSpacetimeDB(),
}));

vi.mock('@/common/components/layout/UserProfile', () => ({
    default: () => <div data-testid="mock-user-profile" />,
}));

vi.mock('@/features/patch-notes/PatchNotesButton', () => ({
    PatchNotesButton: () => <div data-testid="mock-patch-notes" />,
}));

vi.mock('@/features/jam/registry', () => ({
    getActiveJams: () => [
        {
            slug: 'ggj-venezuela-2026',
            edition: '2026',
            name: 'Global Game Jam Venezuela 2026',
            shortName: 'GGJ VE 2026',
            tagline: '48 horas creando videojuegos',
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

vi.mock('preact-router', () => ({
    route: (...args: unknown[]) => mockRoute(...args),
}));

vi.mock('@/utils/analytics', () => ({
    trackNav: (...args: unknown[]) => mockTrackNav(...args),
}));

import Header from '@/common/components/layout/Header';
import {
    getTopGenres,
    selectCalendarShowcaseGames,
    selectCatalogShowcaseGames,
    selectGenreGames,
    selectJamShowcaseGames,
} from '@/common/components/layout/header/headerData';
import { SITE_SECTIONS } from '@/spacetimedb/useSiteConfig';

function makeGame(overrides: Partial<Game> & { id: number; title: string; slug: string }): Game {
    return {
        platform: ['PC'],
        genre: ['Acción'],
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
        description: 'Juego venezolano de prueba.',
        ...overrides,
    };
}

const SAMPLE_GAMES: Game[] = [
    makeGame({
        id: 1,
        slug: 'alma-criolla',
        title: 'Alma Criolla',
        genre: ['RPG', 'Aventura'],
        releaseDate: '2025-01-10',
        isHighlighted: true,
    }),
    makeGame({
        id: 2,
        slug: 'salto-angel',
        title: 'Salto Ángel',
        genre: ['Plataformas'],
        releaseDate: '2026-12-20',
        status: GameStatus.RELEASED_DEMO,
    }),
    makeGame({
        id: 3,
        slug: 'caracas-neon',
        title: 'Caracas Neón',
        genre: ['RPG', 'Acción'],
        releaseDate: '2026-12-10',
    }),
    makeGame({
        id: 4,
        slug: 'tepuy-odyssey',
        title: 'Tepuy Odyssey',
        genre: ['Aventura'],
        releaseDate: '2024-08-01',
    }),
    makeGame({
        id: 5,
        slug: 'orinoco-drift',
        title: 'Orinoco Drift',
        genre: ['Carreras'],
        releaseDate: '2023-03-14',
        imageHero: '',
        imageCover: '',
        imageUrl: '',
    }),
    makeGame({
        id: 6,
        slug: 'avila-quest',
        title: 'Ávila Quest',
        genre: ['RPG'],
        releaseDate: '2026-06-15',
    }),
    makeGame({
        id: 7,
        slug: 'medanos-echo',
        title: 'Médanos Echo',
        genre: ['Puzzle'],
        releaseDate: '2026-04-02',
    }),
];

const SAMPLE_JAM_GAMES: Game[] = [
    makeGame({
        id: 101,
        slug: 'jam-oldest',
        title: 'Prototipo Viejo',
        Jam_Edition: '2023',
        Jam_Org_UID: 'ggj-ccs',
    }),
    makeGame({
        id: 102,
        slug: 'jam-latest',
        title: 'Aventura 48H',
        Jam_Edition: '2026',
        Jam_Org_UID: 'ggj-ccs',
        isHighlighted: true,
    }),
];

describe('headerData pure selectors', () => {
    it('prioritizes covers, highlights, and newest releases for catalog showcase and caps at 6', () => {
        const result = selectCatalogShowcaseGames(SAMPLE_GAMES, 6);
        expect(result).toHaveLength(6);
        expect(result[0].slug).toBe('alma-criolla');
        expect(result.some((g) => g.slug === 'orinoco-drift')).toBe(false);
    });

    it('prioritizes latest Jam_Edition and valid covers for jam showcase', () => {
        const result = selectJamShowcaseGames(SAMPLE_JAM_GAMES, 6);
        expect(result.map((g) => g.slug)).toEqual(['jam-latest', 'jam-oldest']);
    });

    it('orders upcoming calendar releases soonest-first and backfills recent past releases', () => {
        const now = new Date(2026, 11, 6); // 2026-12-06
        const entries = selectCalendarShowcaseGames(SAMPLE_GAMES, now, 6);
        expect(entries[0].game.slug).toBe('caracas-neon');
        expect(entries[0].isUpcoming).toBe(true);
        expect(entries[1].game.slug).toBe('salto-angel');
        expect(entries[1].isUpcoming).toBe(true);
        expect(entries[2].game.slug).toBe('avila-quest');
        expect(entries[2].isUpcoming).toBe(false);
    });

    it('computes top genres sorted by count and filters genre showcase', () => {
        const top = getTopGenres(SAMPLE_GAMES, 3);
        expect(top[0]).toEqual({ genre: 'RPG', count: 3 });
        const rpgGames = selectGenreGames(SAMPLE_GAMES, 'RPG', 6);
        expect(rpgGames.map((g) => g.slug)).toEqual(['alma-criolla', 'caracas-neon', 'avila-quest']);
    });
});

describe('Header Super Menu, Comunidad Dropdown & Compact Mobile Drawer', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockUseSpacetimeDB.mockReturnValue({
            siteConfigMap: {},
            isSiteConfigLoaded: true,
        });
    });

    afterEach(() => {
        cleanup();
    });

    it('renders the 4 primary desktop nav entries with Métricas and Acerca de outside dropdowns', () => {
        const { getByRole } = render(
            <Header currentPath="/" games={SAMPLE_GAMES} jamGames={SAMPLE_JAM_GAMES} />
        );

        const nav = getByRole('navigation', { name: 'Navegación principal' });
        expect(within(nav).getByRole('button', { name: /Videojuegos/ })).toBeTruthy();
        expect(within(nav).getByRole('button', { name: /Comunidad/ })).toBeTruthy();
        expect(within(nav).getByRole('button', { name: 'Métricas' })).toBeTruthy();
        expect(within(nav).getByRole('button', { name: 'Acerca de' })).toBeTruthy();
        expect(within(nav).queryByRole('button', { name: 'Game Jams' })).toBeNull();
        expect(within(nav).queryByRole('button', { name: 'Blog' })).toBeNull();
    });

    it('opens Videojuegos Super Menu, swaps between Catálogo, Game Jams, Calendario, and genres, and routes cleanly', async () => {
        const onSelectCatalogFilter = vi.fn();
        const onEnsureJamData = vi.fn();

        const { getByRole, findByRole, queryByRole } = render(
            <Header
                currentPath="/"
                games={SAMPLE_GAMES}
                jamGames={SAMPLE_JAM_GAMES}
                onSelectCatalogFilter={onSelectCatalogFilter}
                onEnsureJamData={onEnsureJamData}
            />
        );

        const nav = getByRole('navigation', { name: 'Navegación principal' });
        const trigger = within(nav).getByRole('button', { name: /Videojuegos/ });
        expect(trigger.getAttribute('aria-expanded')).toBe('false');

        fireEvent.click(trigger);
        expect(trigger.getAttribute('aria-expanded')).toBe('true');

        const megaMenu = await findByRole('region', { name: 'Menú de Videojuegos' });
        expect(within(megaMenu).getByRole('heading', { name: 'Catálogo general' })).toBeTruthy();
        expect(within(megaMenu).getByText('Alma Criolla')).toBeTruthy();

        // Switch to Game Jams tab
        const jamsTab = within(megaMenu).getByRole('button', { name: /Game Jams/ });
        fireEvent.mouseEnter(jamsTab);
        expect(onEnsureJamData).toHaveBeenCalled();
        expect(within(megaMenu).getByRole('heading', { name: 'Videojuegos de Game Jams' })).toBeTruthy();
        expect(within(megaMenu).getByText('Aventura 48H')).toBeTruthy();
        expect(within(megaMenu).getByText('GGJ VE 2026')).toBeTruthy();

        // Switch to Calendario tab
        const calendarTab = within(megaMenu).getByRole('button', { name: /Calendario/ });
        fireEvent.mouseEnter(calendarTab);
        expect(within(megaMenu).getByRole('heading', { name: 'Calendario de lanzamientos' })).toBeTruthy();
        expect(within(megaMenu).getByText('Caracas Neón')).toBeTruthy();

        // Clicking a game card navigates to /game/<slug> and closes mega menu
        fireEvent.click(within(megaMenu).getByRole('button', { name: /Caracas Neón/ }));
        expect(mockRoute).toHaveBeenCalledWith('/game/caracas-neon');
        expect(queryByRole('region', { name: 'Menú de Videojuegos' })).toBeNull();

        // Reopen and click a genre filter
        fireEvent.click(trigger);
        const reopened = await findByRole('region', { name: 'Menú de Videojuegos' });
        fireEvent.click(within(reopened).getByRole('button', { name: /^RPG/ }));
        expect(onSelectCatalogFilter).toHaveBeenCalledWith({
            category: 'genre',
            value: 'RPG',
        });
        expect(queryByRole('region', { name: 'Menú de Videojuegos' })).toBeNull();
    });

    it('opens Comunidad dropdown with Blog, Recursos, and Streams, and closes on Escape', () => {
        const { getByRole, queryByRole } = render(
            <Header currentPath="/" games={SAMPLE_GAMES} jamGames={SAMPLE_JAM_GAMES} />
        );

        const nav = getByRole('navigation', { name: 'Navegación principal' });
        const communityBtn = within(nav).getByRole('button', { name: /Comunidad/ });
        fireEvent.click(communityBtn);

        const dropdown = getByRole('region', { name: 'Menú de Comunidad' });
        expect(within(dropdown).getByText('Blog')).toBeTruthy();
        expect(within(dropdown).getByText('Recursos')).toBeTruthy();
        expect(within(dropdown).getByText('Streams')).toBeTruthy();

        fireEvent.keyDown(document, { key: 'Escape' });
        expect(queryByRole('region', { name: 'Menú de Comunidad' })).toBeNull();

        // Reopen and navigate to Streams
        fireEvent.click(communityBtn);
        fireEvent.click(
            within(getByRole('region', { name: 'Menú de Comunidad' })).getByRole('button', {
                name: /Streams/,
            })
        );
        expect(mockRoute).toHaveBeenCalledWith('/streams');
    });

    it('hides Comunidad trigger completely when Blog, Recursos, and Streams are all disabled', () => {
        mockUseSpacetimeDB.mockReturnValue({
            siteConfigMap: {
                [SITE_SECTIONS.BLOG]: 'false',
                [SITE_SECTIONS.DOCS]: 'false',
                [SITE_SECTIONS.STREAMS]: 'false',
            },
            isSiteConfigLoaded: true,
        });

        const { getByRole } = render(<Header currentPath="/" games={SAMPLE_GAMES} />);
        const nav = getByRole('navigation', { name: 'Navegación principal' });
        expect(within(nav).queryByRole('button', { name: /Comunidad/ })).toBeNull();
    });

    it('opens compact mobile drawer with grouped Videojuegos, Comunidad, and Plataforma sections and closes cleanly', () => {
        const { getByRole, queryByRole } = render(
            <Header currentPath="/" games={SAMPLE_GAMES} jamGames={SAMPLE_JAM_GAMES} />
        );

        const openMobileBtn = getByRole('button', { name: 'Abrir menú de navegación' });
        expect(openMobileBtn.getAttribute('aria-expanded')).toBe('false');

        fireEvent.click(openMobileBtn);
        expect(openMobileBtn.getAttribute('aria-expanded')).toBe('true');

        const dialog = getByRole('dialog', { name: 'Menú de navegación' });
        expect(within(dialog).getByText('Videojuegos')).toBeTruthy();
        expect(within(dialog).getByText('Catálogo general')).toBeTruthy();
        expect(within(dialog).getByText('Game Jams')).toBeTruthy();
        expect(within(dialog).getByText('Calendario')).toBeTruthy();
        expect(within(dialog).getByText('Comunidad')).toBeTruthy();
        expect(within(dialog).getByText('Blog')).toBeTruthy();
        expect(within(dialog).getByText('Recursos')).toBeTruthy();
        expect(within(dialog).getByText('Streams')).toBeTruthy();
        expect(within(dialog).getByText('Métricas')).toBeTruthy();
        expect(within(dialog).getByText('Acerca de')).toBeTruthy();

        fireEvent.click(within(dialog).getByRole('button', { name: 'Cerrar menú de navegación' }));
        expect(queryByRole('dialog', { name: 'Menú de navegación' })).toBeNull();
    });

    it('treats /games as active catalog route while keeping / Hub neutral, and falls back to /games without filter callback', async () => {
        const homeRender = render(
            <Header currentPath="/" games={SAMPLE_GAMES} jamGames={SAMPLE_JAM_GAMES} />
        );
        const homeNav = homeRender.getByRole('navigation', { name: 'Navegación principal' });
        const homeTrigger = within(homeNav).getByRole('button', { name: /Videojuegos/ });
        expect(homeTrigger.className).not.toContain('text-vj-yellow');

        fireEvent.click(homeTrigger);
        const homeMegaMenu = await homeRender.findByRole('region', { name: 'Menú de Videojuegos' });
        const homeCatalogItem = within(homeMegaMenu).getByRole('button', { name: /Catálogo general/ });
        expect(homeCatalogItem.getAttribute('aria-current')).toBeNull();
        fireEvent.click(homeCatalogItem);
        expect(mockRoute).toHaveBeenCalledWith('/games');
        cleanup();

        const gamesRender = render(
            <Header currentPath="/games" games={SAMPLE_GAMES} jamGames={SAMPLE_JAM_GAMES} />
        );
        const gamesNav = gamesRender.getByRole('navigation', { name: 'Navegación principal' });
        const gamesTrigger = within(gamesNav).getByRole('button', { name: /Videojuegos/ });
        expect(gamesTrigger.className).toContain('bg-vj-surface-2');

        fireEvent.click(gamesTrigger);
        const gamesMegaMenu = await gamesRender.findByRole('region', { name: 'Menú de Videojuegos' });
        expect(
            within(gamesMegaMenu)
                .getByRole('button', { name: /Catálogo general/ })
                .getAttribute('aria-current')
        ).toBe('page');
    });

    it('filters games in direct Header search and submits to onSearch', () => {
        const onSearch = vi.fn();
        const { getByTestId } = render(
            <Header
                currentPath="/"
                games={SAMPLE_GAMES}
                jamGames={SAMPLE_JAM_GAMES}
                onSearch={onSearch}
            />
        );

        const searchInput = getByTestId('header-search-input') as HTMLInputElement;
        fireEvent.input(searchInput, { target: { value: 'Alma' } });

        const results = getByTestId('header-search-results');
        const option = within(results).getByRole('option', { name: /Alma Criolla/ });
        fireEvent.click(option);
        expect(mockRoute).toHaveBeenCalledWith('/game/alma-criolla');

        fireEvent.input(searchInput, { target: { value: 'RPG' } });
        fireEvent.submit(searchInput.closest('form')!);
        expect(onSearch).toHaveBeenCalledWith('RPG');
    });

    it('restores focus to the search trigger after closing the Ctrl+K dialog with Escape', async () => {
        const { getByTestId } = render(
            <Header currentPath="/" games={SAMPLE_GAMES} jamGames={SAMPLE_JAM_GAMES} />
        );
        const searchInput = getByTestId('header-search-input') as HTMLInputElement;

        fireEvent.keyDown(document, { key: 'k', ctrlKey: true });
        const modal = getByTestId('header-search-modal');
        const modalInput = within(modal).getByRole('searchbox', {
            name: 'Buscar en el catálogo y jams',
        });
        await waitFor(() => expect(document.activeElement).toBe(modalInput));

        fireEvent.keyDown(modalInput, { key: 'Escape' });
        await waitFor(() => expect(document.activeElement).toBe(searchInput));
    });
});
