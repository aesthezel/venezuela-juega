// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, fireEvent, cleanup, waitFor } from '@testing-library/preact';
import { GameOrigin, GameStatus, type Game } from '@/types';
import {
    buildGameSearchIndex,
    getHighlightSegments,
    normalizeCompact,
    normalizeSearchText,
    saveRecentSearch,
    searchIndexedGames,
} from '@/utils';
import SearchBar from '@/features/catalog/components/SearchBar';

const makeGame = (overrides: Partial<Game> = {}): Game => ({
    id: 1,
    uid: 'uid-1',
    slug: 'juego-base',
    title: 'Juego Base',
    developers: ['Estudio Base'],
    publishers: ['Estudio Base'],
    genre: ['Aventura'],
    platform: ['Windows'],
    stores: [],
    releaseDate: '2025-05-01',
    status: GameStatus.RELEASED,
    engine: 'Godot',
    description: 'Descripción del juego.',
    imageUrl: 'https://example.com/cover.png',
    imageHero: 'https://example.com/hero.png',
    imageCover: 'https://example.com/cover.png',
    languages: ['Español'],
    links: [],
    origin: GameOrigin.FROM_HOME,
    ...overrides,
});

const SAMPLE_GAMES: Game[] = [
    makeGame({
        id: 1,
        slug: 'corazon-de-leon',
        title: 'Corazón de León: Edición Especial',
        developers: ['Estudio Ávila'],
        genre: ['Acción', 'RPG'],
        engine: 'Godot',
        description: 'Un viaje épico por las montañas.',
    }),
    makeGame({
        id: 2,
        slug: 'el-nino-del-avila',
        title: 'El Niño del Ávila',
        developers: ['Píxel Criollo'],
        genre: ['Plataformas'],
        engine: 'Unity',
        description: 'Salta entre nubes sobre Caracas.',
    }),
    makeGame({
        id: 3,
        slug: 'spider-man-caracas',
        title: 'Spider-Man: Caracas',
        developers: ['Héroes Indie'],
        genre: ['Acción'],
        engine: 'Unreal Engine',
        description: 'Aventura urbana.',
    }),
    makeGame({
        id: 4,
        slug: 'episodio-consola',
        title: 'Episodio de la Consola',
        developers: ['Retro Dev'],
        genre: ['Aventura'],
        engine: 'Unity',
        description: 'Historia retro.',
    }),
    makeGame({
        id: 5,
        slug: 'sol-naciente',
        title: 'Sol Naciente',
        developers: ['Orinoco Games'],
        genre: ['Estrategia'],
        engine: 'Godot',
        description: 'Estrategia táctica.',
    }),
    makeGame({
        id: 6,
        slug: 'venezuela-juega',
        title: 'Venezuela Juega',
        developers: ['Comunidad VJ'],
        genre: ['Trivia'],
        engine: 'Custom',
        description: 'Celebra el desarrollo local.',
    }),
];

describe('textSearch engine', () => {
    it('normalizes accents, ñ, case, and special characters', () => {
        expect(normalizeSearchText('Corazón de León: Edición-2!')).toBe('corazon de leon edicion 2');
        expect(normalizeSearchText('El Niño Güero')).toBe('el nino guero');
        expect(normalizeCompact('Spider-Man: Caracas')).toBe('spidermancaracas');
    });

    it('matches accented titles, ñ, and punctuation-less queries', () => {
        const index = buildGameSearchIndex(SAMPLE_GAMES);

        const corazon = searchIndexedGames(index, 'corazon');
        expect(corazon[0]?.game.slug).toBe('corazon-de-leon');

        const nino = searchIndexedGames(index, 'nino');
        expect(nino[0]?.game.slug).toBe('el-nino-del-avila');

        const compact = searchIndexedGames(index, 'spiderman');
        expect(compact[0]?.game.slug).toBe('spider-man-caracas');
    });

    it('ranks prefix title matches above substring matches', () => {
        const index = buildGameSearchIndex(SAMPLE_GAMES);
        const results = searchIndexedGames(index, 'sol');

        expect(results[0]?.game.slug).toBe('sol-naciente');
        expect(results.some((r) => r.game.slug === 'episodio-consola')).toBe(true);
    });

    it('supports multi-token unordered queries, acronyms, and typo-tolerant fuzzy matches', () => {
        const index = buildGameSearchIndex(SAMPLE_GAMES);

        const multi = searchIndexedGames(index, 'avila godot');
        expect(multi[0]?.game.slug).toBe('corazon-de-leon');

        const acronym = searchIndexedGames(index, 'vj');
        expect(acronym.some((r) => r.game.slug === 'venezuela-juega')).toBe(true);

        const typo = searchIndexedGames(index, 'venezulea');
        expect(typo[0]?.game.slug).toBe('venezuela-juega');
        expect(typo[0]?.isFuzzy).toBe(true);
    });

    it('highlights accented and hyphenated matches while preserving original characters', () => {
        const accentSegments = getHighlightSegments('Corazón de León', 'corazon');
        expect(accentSegments).toEqual([
            { text: 'Corazón', highlighted: true },
            { text: ' de León', highlighted: false },
        ]);

        const compactSegments = getHighlightSegments('Spider-Man: Caracas', 'spiderman');
        expect(compactSegments).toEqual([
            { text: 'Spider-Man', highlighted: true },
            { text: ': Caracas', highlighted: false },
        ]);
    });
});

describe('SearchBar UI/UX & Accessibility', () => {
    const STORAGE_KEY = 'test:catalog:recent-searches';

    beforeEach(() => {
        window.localStorage.clear();
    });

    afterEach(() => {
        cleanup();
    });

    it('shows accent-insensitive predictions with highlighted accented text and commits search on Enter', async () => {
        const onSearchChange = vi.fn();
        const onSelectGame = vi.fn();

        const { getByRole, container } = render(
            <SearchBar
                searchTerm=""
                onSearchChange={onSearchChange}
                games={SAMPLE_GAMES}
                onSelectGame={onSelectGame}
                recentStorageKey={STORAGE_KEY}
            />
        );

        const input = getByRole('combobox') as HTMLInputElement;
        input.focus();
        fireEvent.input(input, { target: { value: 'corazon' } });

        await waitFor(() => {
            const option = getByRole('option');
            expect(option.textContent).toContain('Corazón de León');
            const mark = container.querySelector('mark');
            expect(mark?.textContent).toBe('Corazón');
        });

        // Pressing Enter without arrow-selecting a specific game filters the catalog instead of force-navigating
        fireEvent.keyDown(input, { key: 'Enter' });
        expect(onSearchChange).toHaveBeenCalledWith('corazon');
        expect(onSelectGame).not.toHaveBeenCalled();
    });

    it('keeps recent searches collapsed by default in an accessible accordion without nested buttons', async () => {
        saveRecentSearch('corazon', STORAGE_KEY);
        saveRecentSearch('godot', STORAGE_KEY);

        const onSearchChange = vi.fn();
        const { container, getByRole, queryByRole } = render(
            <SearchBar
                searchTerm=""
                onSearchChange={onSearchChange}
                games={SAMPLE_GAMES}
                recentStorageKey={STORAGE_KEY}
            />
        );

        // Collapsed by default so it does not distract from focused search
        const toggleBtn = getByRole('button', { name: /Búsquedas recientes \(2\)/i });
        expect(toggleBtn.getAttribute('aria-expanded')).toBe('false');
        expect(queryByRole('region', { name: /Historial de búsquedas recientes/i })).toBeNull();

        // Expand accordion
        fireEvent.click(toggleBtn);
        expect(toggleBtn.getAttribute('aria-expanded')).toBe('true');
        expect(getByRole('region', { name: /Historial de búsquedas recientes/i })).toBeTruthy();

        // No nested interactive controls
        expect(container.querySelectorAll('button button')).toHaveLength(0);

        // Apply a recent search
        fireEvent.click(getByRole('button', { name: /Buscar nuevamente "godot"/i }));
        expect(onSearchChange).toHaveBeenCalledWith('godot');
    });
});
