// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { Game, GameOrigin, GameStatus, JamSettingRow } from '@/types';
import {
    buildDeveloperAnalytics,
    buildEnginePlatformHeatmap,
    buildJamEcosystem,
    buildJamKeySet,
    buildLanguageStats,
    buildMultiPlatformStats,
    buildOriginStatusMatrix,
    buildPublishingAndHealth,
    buildStoreStats,
    buildTeamSizeDistribution,
    buildTimelineBreakdown,
    filterGamesByControls,
    normalizeLanguage,
} from '@/features/charts/analytics';

const makeGame = (overrides: Partial<Game> = {}): Game => ({
    id: 1,
    slug: 'demo-game',
    title: 'Demo Game',
    platform: ['Windows'],
    genre: ['Action'],
    developers: ['Estudio Alpha'],
    publishers: ['Estudio Alpha'],
    releaseDate: '2025-06-15',
    status: GameStatus.RELEASED,
    stores: [{ name: 'Steam', url: 'https://store.steampowered.com' }],
    links: [],
    engine: 'Godot',
    languages: ['Español', 'Inglés'],
    imageUrl: '',
    imageHero: '',
    imageCover: '',
    description: '',
    origin: GameOrigin.FROM_HOME,
    ...overrides,
});

describe('Charts granular analytics engine', () => {
    const sampleGames: Game[] = [
        makeGame({
            id: 1,
            uid: 'vj_1',
            slug: 'alpha-1',
            title: 'Alpha 1',
            platform: ['Windows', 'Linux'],
            genre: ['Action', 'RPG'],
            developers: ['Estudio Alpha', 'Dev Dos'],
            publishers: ['Publisher Externo'],
            releaseDate: '2024-03-01',
            status: GameStatus.RELEASED,
            stores: [
                { name: 'Steam', url: 'https://steam' },
                { name: 'Itch', url: 'https://itch' },
            ],
            engine: 'Godot',
            languages: ['Español', 'Ingles', 'Japones', 'Koreano'],
            trailerUrl: 'https://youtu.be/test',
            screenshots: ['https://img/1.jpg'],
            funding: 'Financiado',
            origin: GameOrigin.FROM_HOME,
        }),
        makeGame({
            id: 2,
            uid: 'vj_2',
            slug: 'jam-1',
            title: 'Jam 1',
            platform: ['Web'],
            genre: ['Puzzle'],
            developers: ['Estudio Alpha'],
            publishers: [],
            releaseDate: '2026-01-31',
            status: GameStatus.PROTOTYPE,
            stores: [{ name: 'Itch', url: 'https://itch' }],
            engine: 'Unity',
            languages: ['Español'],
            origin: GameOrigin.GAME_JAM,
            Jam_Org_UID: '5',
            Jam_Edition: '2026',
        }),
        makeGame({
            id: 3,
            uid: 'vj_3',
            slug: 'wip-1',
            title: 'WIP 1',
            platform: ['Windows', 'Android'],
            genre: ['Horror'],
            developers: [],
            publishers: [],
            releaseDate: '2026-05-01',
            status: GameStatus.IN_DEVELOPMENT,
            stores: [],
            engine: 'No especificado',
            languages: ['Portugues de Brasil'],
            origin: GameOrigin.DEGREE_PROJECT,
        }),
    ];

    const jamSettings: JamSettingRow[] = [
        {
            Organization: 'Global Game Jam',
            Venue: 'Caracas Game Jam',
            Venue_City: 'Caracas, Caracas',
            Order_Priority: '2',
            UID: '5',
        },
    ];

    it('segments catalog vs jam games and applies quick filters', () => {
        const jamSet = buildJamKeySet(sampleGames);
        expect(jamSet.size).toBe(1);
        expect(filterGamesByControls(sampleGames, jamSet, 'catalog', 'all')).toHaveLength(2);
        expect(filterGamesByControls(sampleGames, jamSet, 'jams', 'all')).toHaveLength(1);
        expect(filterGamesByControls(sampleGames, jamSet, 'all', 'released')).toHaveLength(1);
        expect(filterGamesByControls(sampleGames, jamSet, 'all', 'in_dev')).toHaveLength(2);
    });

    it('builds stacked yearly timeline with cumulative total and peak year', () => {
        const jamSet = buildJamKeySet(sampleGames);
        const timeline = buildTimelineBreakdown(sampleGames, jamSet);
        expect(timeline.points).toEqual([
            { year: '2024', catalog: 1, jams: 0, total: 1, cumulative: 1 },
            { year: '2026', catalog: 1, jams: 1, total: 2, cumulative: 3 },
        ]);
        expect(timeline.peakYear).toBe('2026');
        expect(timeline.peakCount).toBe(2);
    });

    it('cross-tabulates origin × status and engine × platform excluding unspecified engines', () => {
        const matrix = buildOriginStatusMatrix(sampleGames);
        expect(matrix.origins).toHaveLength(3);
        expect(matrix.totals.reduce((a, b) => a + b, 0)).toBe(3);

        const heatmap = buildEnginePlatformHeatmap(sampleGames);
        expect(heatmap.engines).toEqual(['Godot', 'Unity']);
        expect(heatmap.engines).not.toContain('No especificado');
        expect(heatmap.maxValue).toBe(1);
    });

    it('normalizes languages and computes store, multi-platform, health, developer, team size, and jam stats', () => {
        expect(normalizeLanguage('Japones')).toBe('Japonés');
        expect(normalizeLanguage('Koreano')).toBe('Coreano');
        expect(normalizeLanguage('Portugues de Brasil')).toBe('Portugués (BR)');

        const langs = buildLanguageStats(sampleGames);
        expect(langs.multilingualCount).toBe(1);
        expect(langs.polyglotCount).toBe(1);
        expect(langs.rows.find((r) => r.label === 'Español')?.value).toBe(2);

        const stores = buildStoreStats(sampleGames);
        expect(stores.gamesWithStore).toBe(2);
        expect(stores.multiStoreGames).toBe(1);

        const multiPlat = buildMultiPlatformStats(sampleGames);
        expect(multiPlat.exclusive).toBe(1);
        expect(multiPlat.multiPlatform).toBe(2);

        const health = buildPublishingAndHealth(sampleGames);
        expect(health.externalPublisher).toBe(1);
        expect(health.funded).toBe(1);
        expect(health.indicators.find((i) => i.key === 'trailer')?.count).toBe(1);

        const jamSet = buildJamKeySet(sampleGames);
        const devs = buildDeveloperAnalytics(sampleGames, jamSet);
        expect(devs.uniqueDevelopers).toBe(2);
        expect(devs.leaderboard[0]).toMatchObject({
            name: 'Estudio Alpha',
            catalogCount: 1,
            jamCount: 1,
            total: 2,
        });

        const teamSizes = buildTeamSizeDistribution(sampleGames, jamSet);
        expect(teamSizes.find((b) => b.label === 'Dúo (2)')?.catalog).toBe(1);
        expect(teamSizes.find((b) => b.label === 'Solo (1)')?.jams).toBe(1);
        expect(teamSizes.find((b) => b.label === 'Sin acreditar')?.total).toBe(1);

        const jamEco = buildJamEcosystem(sampleGames, jamSet, jamSettings);
        expect(jamEco.totalJamGames).toBe(1);
        expect(jamEco.venues[0]).toMatchObject({
            venue: 'Caracas Game Jam',
            organization: 'Global Game Jam',
            city: 'Caracas, Caracas',
            count: 1,
        });
    });
});
