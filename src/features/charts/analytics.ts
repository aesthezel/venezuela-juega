import { Game, GameStatus, JamSettingRow } from '@/types';
import { parseReleaseDate } from '@/common/components/layout/header/headerData';
import { generateSlug } from '@/utils/gameUtils';

export const STATUS_ORDER = Object.values(GameStatus);
export const MAX_CHART_YEAR = new Date().getFullYear() + 5;

export type DatasetScope = 'all' | 'catalog' | 'jams';
export type QuickFilter = 'all' | 'released' | 'in_dev' | 'recent_5y';

export interface LabelValue {
    label: string;
    value: number;
}

export interface TimelinePoint {
    year: string;
    catalog: number;
    jams: number;
    total: number;
    cumulative: number;
}

export interface TimelineSummary {
    points: TimelinePoint[];
    peakYear: string | null;
    peakCount: number;
    earliestYear: string | null;
    latestYear: string | null;
    datedGames: number;
    undatedGames: number;
}

export interface OriginStatusMatrix {
    origins: string[];
    groups: {
        key: string;
        label: string;
        colorKey: 'lime' | 'yellow' | 'cyan' | 'blue' | 'red' | 'muted';
        counts: number[];
    }[];
    totals: number[];
}

export interface EnginePlatformHeatmap {
    engines: string[];
    platforms: string[];
    cells: [number, number, number][];
    maxValue: number;
}

export interface StoreBreakdown {
    rows: LabelValue[];
    gamesWithStore: number;
    multiStoreGames: number;
    totalListings: number;
}

export interface LanguageBreakdown {
    rows: LabelValue[];
    multilingualCount: number;
    polyglotCount: number;
    gamesWithLanguage: number;
}

export interface DeveloperRankEntry {
    name: string;
    slug: string;
    catalogCount: number;
    jamCount: number;
    total: number;
}

export interface DeveloperAnalytics {
    leaderboard: DeveloperRankEntry[];
    uniqueDevelopers: number;
    avgGamesPerDev: number;
    collaborativeGames: number;
    creditedGames: number;
}

export interface TeamSizeBucket {
    label: string;
    catalog: number;
    jams: number;
    total: number;
}

export interface HealthIndicator {
    key: string;
    label: string;
    count: number;
    total: number;
    pct: number;
    colorKey: 'cyan' | 'lime' | 'yellow' | 'blue' | 'magenta' | 'red';
}

export interface PublishingSummary {
    selfPublished: number;
    externalPublisher: number;
    unspecified: number;
    funded: number;
    indicators: HealthIndicator[];
}

export interface MultiPlatformSummary {
    exclusive: number;
    multiPlatform: number;
    unspecified: number;
    avgPlatforms: number;
    buckets: LabelValue[];
}

export interface JamVenueEntry {
    uid: string;
    venue: string;
    organization: string;
    city: string;
    count: number;
}

export interface JamEcosystemSummary {
    totalJamGames: number;
    venues: JamVenueEntry[];
    organizations: LabelValue[];
    editions: LabelValue[];
    cities: LabelValue[];
}

const UNSPECIFIED_ENGINE_PATTERNS = [
    'no especificado',
    'por determinar',
    'desconocido',
    'n/a',
    'ninguno',
    'sin especificar',
];

export const isUnspecifiedEngine = (engine?: string): boolean => {
    if (!engine) return true;
    const normalized = engine.trim().toLowerCase();
    if (!normalized) return true;
    return UNSPECIFIED_ENGINE_PATTERNS.some(
        (pattern) => normalized === pattern || normalized.includes('desconocido')
    );
};

export const normalizeLanguage = (raw: string): string => {
    const trimmed = raw.trim();
    if (!trimmed) return '';
    const lower = trimmed.toLowerCase();
    const map: Record<string, string> = {
        espanol: 'Español',
        español: 'Español',
        spanish: 'Español',
        ingles: 'Inglés',
        inglés: 'Inglés',
        english: 'Inglés',
        portugues: 'Portugués',
        portugués: 'Portugués',
        'portugues de brasil': 'Portugués (BR)',
        'portugués de brasil': 'Portugués (BR)',
        'portugués brasileño': 'Portugués (BR)',
        frances: 'Francés',
        francés: 'Francés',
        aleman: 'Alemán',
        alemán: 'Alemán',
        italiano: 'Italiano',
        japones: 'Japonés',
        japonés: 'Japonés',
        koreano: 'Coreano',
        coreano: 'Coreano',
        ruso: 'Ruso',
        chino: 'Chino',
        'chino simplificado': 'Chino (Simpl.)',
        'chino tradicional': 'Chino (Trad.)',
    };
    return map[lower] || trimmed;
};

export const getGameKey = (game: Game): string =>
    game.uid || `${game.slug}::${game.id}`;

export const buildJamKeySet = (games: Game[], explicitJamGames?: Game[]): Set<string> => {
    const set = new Set<string>();
    if (explicitJamGames && explicitJamGames.length > 0) {
        for (const game of explicitJamGames) {
            set.add(getGameKey(game));
        }
        return set;
    }
    for (const game of games) {
        if (game.Jam_Org_UID || game.Jam_Edition) {
            set.add(getGameKey(game));
        }
    }
    return set;
};

export const getReleaseYear = (game: Game): number | null => {
    if (!game.releaseDate) return null;
    const parsed = parseReleaseDate(game.releaseDate);
    const year = parsed ? parsed.getFullYear() : NaN;
    if (Number.isNaN(year) || year < 1980 || year > MAX_CHART_YEAR) return null;
    return year;
};

export const filterGamesByControls = (
    allGames: Game[],
    jamKeySet: Set<string>,
    scope: DatasetScope,
    quickFilter: QuickFilter
): Game[] => {
    const currentYear = new Date().getFullYear();
    return allGames.filter((game) => {
        const isJam = jamKeySet.has(getGameKey(game));
        if (scope === 'catalog' && isJam) return false;
        if (scope === 'jams' && !isJam) return false;

        if (quickFilter === 'released') {
            return (
                game.status === GameStatus.RELEASED ||
                game.status === GameStatus.EARLY_ACCESS ||
                game.status === GameStatus.RECOVERED
            );
        }
        if (quickFilter === 'in_dev') {
            return (
                game.status === GameStatus.IN_DEVELOPMENT ||
                game.status === GameStatus.RELEASED_DEMO ||
                game.status === GameStatus.PROTOTYPE
            );
        }
        if (quickFilter === 'recent_5y') {
            const year = getReleaseYear(game);
            return year !== null && year >= currentYear - 4 && year <= currentYear + 1;
        }
        return true;
    });
};

export const countItems = (
    data: Game[],
    key: 'platform' | 'genre' | 'engine' | 'origin'
): Record<string, number> => {
    const counts = new Map<string, number>();
    data.forEach((game) => {
        const itemOrItems = game[key];

        if (key === 'origin' && !itemOrItems) {
            counts.set('Desconocido', (counts.get('Desconocido') || 0) + 1);
            return;
        }
        if (key === 'engine' && !itemOrItems) {
            counts.set('No especificado', (counts.get('No especificado') || 0) + 1);
            return;
        }

        if (Array.isArray(itemOrItems)) {
            itemOrItems.forEach((item) => {
                const clean = item?.trim();
                if (clean) counts.set(clean, (counts.get(clean) || 0) + 1);
            });
        } else if (typeof itemOrItems === 'string' && itemOrItems.trim() !== '') {
            const clean = itemOrItems.trim();
            counts.set(clean, (counts.get(clean) || 0) + 1);
        }
    });
    return Object.fromEntries(counts);
};

export const countStatuses = (data: Game[]): Record<string, number> => {
    const counts = new Map<string, number>();
    data.forEach((game) => {
        const status = game.status || GameStatus.UNKNOWN;
        counts.set(status, (counts.get(status) || 0) + 1);
    });
    return Object.fromEntries(counts);
};

export const countByYear = (data: Game[]): Record<string, number> => {
    const counts = new Map<string, number>();
    for (const game of data) {
        const year = getReleaseYear(game);
        if (year !== null) {
            const ys = year.toString();
            counts.set(ys, (counts.get(ys) || 0) + 1);
        }
    }
    return Object.fromEntries(
        [...counts.entries()].sort(([a], [b]) => parseInt(a, 10) - parseInt(b, 10))
    );
};

export const buildTimelineBreakdown = (
    games: Game[],
    jamKeySet: Set<string>
): TimelineSummary => {
    const yearMap = new Map<number, { catalog: number; jams: number }>();
    let datedGames = 0;
    let undatedGames = 0;

    for (const game of games) {
        const year = getReleaseYear(game);
        if (year === null) {
            undatedGames += 1;
            continue;
        }
        datedGames += 1;
        const bucket = yearMap.get(year) || { catalog: 0, jams: 0 };
        if (jamKeySet.has(getGameKey(game))) {
            bucket.jams += 1;
        } else {
            bucket.catalog += 1;
        }
        yearMap.set(year, bucket);
    }

    const sortedYears = [...yearMap.keys()].sort((a, b) => a - b);
    let cumulative = 0;
    let peakYear: string | null = null;
    let peakCount = 0;

    const points: TimelinePoint[] = sortedYears.map((yearNum) => {
        const { catalog, jams } = yearMap.get(yearNum)!;
        const total = catalog + jams;
        cumulative += total;
        const yearStr = yearNum.toString();
        if (total > peakCount) {
            peakCount = total;
            peakYear = yearStr;
        }
        return { year: yearStr, catalog, jams, total, cumulative };
    });

    return {
        points,
        peakYear,
        peakCount,
        earliestYear: points.length > 0 ? points[0].year : null,
        latestYear: points.length > 0 ? points[points.length - 1].year : null,
        datedGames,
        undatedGames,
    };
};

export const buildOriginStatusMatrix = (games: Game[]): OriginStatusMatrix => {
    const groupDefs: {
        key: string;
        label: string;
        colorKey: 'lime' | 'yellow' | 'cyan' | 'blue' | 'red' | 'muted';
        matches: (status: GameStatus) => boolean;
    }[] = [
        {
            key: 'released',
            label: 'Lanzado / Recuperado',
            colorKey: 'lime',
            matches: (s) => s === GameStatus.RELEASED || s === GameStatus.RECOVERED,
        },
        {
            key: 'in_dev',
            label: 'En desarrollo',
            colorKey: 'yellow',
            matches: (s) => s === GameStatus.IN_DEVELOPMENT,
        },
        {
            key: 'playable',
            label: 'Demo / Prototipo',
            colorKey: 'cyan',
            matches: (s) => s === GameStatus.RELEASED_DEMO || s === GameStatus.PROTOTYPE,
        },
        {
            key: 'early_access',
            label: 'Acceso anticipado',
            colorKey: 'blue',
            matches: (s) => s === GameStatus.EARLY_ACCESS,
        },
        {
            key: 'lost_canceled',
            label: 'Cancelado / Perdido',
            colorKey: 'red',
            matches: (s) => s === GameStatus.CANCELED || s === GameStatus.LOST_MEDIA,
        },
        {
            key: 'other',
            label: 'Pausado / Desconocido',
            colorKey: 'muted',
            matches: (s) => s === GameStatus.ON_HOLD || s === GameStatus.UNKNOWN,
        },
    ];

    const originCounts = new Map<string, number[]>();
    for (const game of games) {
        const origin = game.origin?.trim() || 'Desconocido';
        let row = originCounts.get(origin);
        if (!row) {
            row = groupDefs.map(() => 0);
            originCounts.set(origin, row);
        }
        const status = game.status || GameStatus.UNKNOWN;
        const gIdx = groupDefs.findIndex((g) => g.matches(status));
        row[gIdx === -1 ? groupDefs.length - 1 : gIdx] += 1;
    }

    const sortedEntries = [...originCounts.entries()]
        .map(([origin, counts]) => ({
            origin,
            counts,
            total: counts.reduce((sum, n) => sum + n, 0),
        }))
        .sort((a, b) => b.total - a.total);

    const origins = sortedEntries.map((e) => e.origin);
    const totals = sortedEntries.map((e) => e.total);
    const groups = groupDefs.map((def, idx) => ({
        key: def.key,
        label: def.label,
        colorKey: def.colorKey,
        counts: sortedEntries.map((e) => e.counts[idx]),
    }));

    return { origins, groups, totals };
};

export const buildEnginePlatformHeatmap = (
    games: Game[],
    maxEngines = 7,
    maxPlatforms = 6
): EnginePlatformHeatmap => {
    const engineTotals = new Map<string, number>();
    const platformTotals = new Map<string, number>();

    for (const game of games) {
        if (!isUnspecifiedEngine(game.engine)) {
            const eng = game.engine.trim();
            engineTotals.set(eng, (engineTotals.get(eng) || 0) + 1);
        }
        for (const p of game.platform || []) {
            const clean = p.trim();
            if (clean) platformTotals.set(clean, (platformTotals.get(clean) || 0) + 1);
        }
    }

    const engines = [...engineTotals.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, maxEngines)
        .map(([label]) => label);

    const platforms = [...platformTotals.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, maxPlatforms)
        .map(([label]) => label);

    const engineIdxMap = new Map(engines.map((e, i) => [e, i]));
    const platformIdxMap = new Map(platforms.map((p, i) => [p, i]));

    const grid: number[][] = engines.map(() => platforms.map(() => 0));
    let maxValue = 0;

    for (const game of games) {
        if (isUnspecifiedEngine(game.engine)) continue;
        const eIdx = engineIdxMap.get(game.engine.trim());
        if (eIdx === undefined) continue;
        const seenPlatforms = new Set<string>();
        for (const p of game.platform || []) {
            const clean = p.trim();
            if (seenPlatforms.has(clean)) continue;
            seenPlatforms.add(clean);
            const pIdx = platformIdxMap.get(clean);
            if (pIdx !== undefined) {
                grid[eIdx][pIdx] += 1;
                if (grid[eIdx][pIdx] > maxValue) maxValue = grid[eIdx][pIdx];
            }
        }
    }

    const cells: [number, number, number][] = [];
    for (let eIdx = 0; eIdx < engines.length; eIdx += 1) {
        for (let pIdx = 0; pIdx < platforms.length; pIdx += 1) {
            cells.push([pIdx, eIdx, grid[eIdx][pIdx]]);
        }
    }

    return { engines, platforms, cells, maxValue };
};

export const buildStoreStats = (games: Game[]): StoreBreakdown => {
    const counts = new Map<string, number>();
    let gamesWithStore = 0;
    let multiStoreGames = 0;
    let totalListings = 0;

    for (const game of games) {
        const stores = (game.stores || []).filter((s) => s?.name?.trim());
        if (stores.length > 0) gamesWithStore += 1;
        const uniqueNames = new Set<string>();
        for (const store of stores) {
            const name = store.name.trim();
            uniqueNames.add(name);
        }
        if (uniqueNames.size >= 2) multiStoreGames += 1;
        for (const name of uniqueNames) {
            counts.set(name, (counts.get(name) || 0) + 1);
            totalListings += 1;
        }
    }

    const rows = [...counts.entries()]
        .map(([label, value]) => ({ label, value }))
        .sort((a, b) => b.value - a.value);

    return { rows, gamesWithStore, multiStoreGames, totalListings };
};

export const buildLanguageStats = (games: Game[]): LanguageBreakdown => {
    const counts = new Map<string, number>();
    let multilingualCount = 0;
    let polyglotCount = 0;
    let gamesWithLanguage = 0;

    for (const game of games) {
        const uniqueLangs = new Set<string>();
        for (const raw of game.languages || []) {
            const normalized = normalizeLanguage(raw);
            if (normalized) uniqueLangs.add(normalized);
        }
        if (uniqueLangs.size > 0) gamesWithLanguage += 1;
        if (uniqueLangs.size >= 2) multilingualCount += 1;
        if (uniqueLangs.size >= 4) polyglotCount += 1;
        for (const lang of uniqueLangs) {
            counts.set(lang, (counts.get(lang) || 0) + 1);
        }
    }

    const rows = [...counts.entries()]
        .map(([label, value]) => ({ label, value }))
        .sort((a, b) => b.value - a.value);

    return { rows, multilingualCount, polyglotCount, gamesWithLanguage };
};

export const buildDeveloperAnalytics = (
    games: Game[],
    jamKeySet: Set<string>,
    limit = 12
): DeveloperAnalytics => {
    const devMap = new Map<
        string,
        { name: string; slug: string; catalogCount: number; jamCount: number }
    >();
    let collaborativeGames = 0;
    let creditedGames = 0;

    for (const game of games) {
        const isJam = jamKeySet.has(getGameKey(game));
        const seenInGame = new Set<string>();
        const cleanDevs = (game.developers || [])
            .map((d) => d?.trim())
            .filter((d): d is string => Boolean(d));

        if (cleanDevs.length > 0) creditedGames += 1;
        if (cleanDevs.length >= 2) collaborativeGames += 1;

        for (const rawName of cleanDevs) {
            const key = generateSlug(rawName) || rawName.toLowerCase();
            if (!key || seenInGame.has(key)) continue;
            seenInGame.add(key);

            let entry = devMap.get(key);
            if (!entry) {
                entry = {
                    name: rawName,
                    slug: key,
                    catalogCount: 0,
                    jamCount: 0,
                };
                devMap.set(key, entry);
            }
            if (isJam) {
                entry.jamCount += 1;
            } else {
                entry.catalogCount += 1;
            }
        }
    }

    const allDevs: DeveloperRankEntry[] = [...devMap.values()].map((d) => ({
        ...d,
        total: d.catalogCount + d.jamCount,
    }));
    allDevs.sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));

    const uniqueDevelopers = allDevs.length;
    const totalCredits = allDevs.reduce((acc, d) => acc + d.total, 0);
    const avgGamesPerDev = uniqueDevelopers > 0 ? totalCredits / uniqueDevelopers : 0;

    return {
        leaderboard: allDevs.slice(0, limit),
        uniqueDevelopers,
        avgGamesPerDev,
        collaborativeGames,
        creditedGames,
    };
};

export const buildTeamSizeDistribution = (
    games: Game[],
    jamKeySet: Set<string>
): TeamSizeBucket[] => {
    const defs = [
        { label: 'Solo (1)', test: (n: number) => n === 1 },
        { label: 'Dúo (2)', test: (n: number) => n === 2 },
        { label: 'Equipo 3–4', test: (n: number) => n >= 3 && n <= 4 },
        { label: 'Equipo 5–6', test: (n: number) => n >= 5 && n <= 6 },
        { label: 'Equipo 7+', test: (n: number) => n >= 7 },
        { label: 'Sin acreditar', test: (n: number) => n === 0 },
    ];

    const buckets: TeamSizeBucket[] = defs.map((d) => ({
        label: d.label,
        catalog: 0,
        jams: 0,
        total: 0,
    }));

    for (const game of games) {
        const count = (game.developers || []).filter((d) => d?.trim()).length;
        const idx = defs.findIndex((d) => d.test(count));
        if (idx === -1) continue;
        if (jamKeySet.has(getGameKey(game))) {
            buckets[idx].jams += 1;
        } else {
            buckets[idx].catalog += 1;
        }
        buckets[idx].total += 1;
    }

    return buckets;
};

export const buildMultiPlatformStats = (games: Game[]): MultiPlatformSummary => {
    let exclusive = 0;
    let multiPlatform = 0;
    let unspecified = 0;
    let totalPlatformMentions = 0;
    const bucketCounts = [0, 0, 0, 0]; // 1, 2, 3, 4+

    for (const game of games) {
        const uniquePlatforms = new Set(
            (game.platform || []).map((p) => p?.trim()).filter(Boolean)
        );
        const count = uniquePlatforms.size;
        totalPlatformMentions += count;
        if (count === 0) {
            unspecified += 1;
        } else if (count === 1) {
            exclusive += 1;
            bucketCounts[0] += 1;
        } else {
            multiPlatform += 1;
            if (count === 2) bucketCounts[1] += 1;
            else if (count === 3) bucketCounts[2] += 1;
            else bucketCounts[3] += 1;
        }
    }

    const withPlatforms = games.length - unspecified;
    return {
        exclusive,
        multiPlatform,
        unspecified,
        avgPlatforms: withPlatforms > 0 ? totalPlatformMentions / withPlatforms : 0,
        buckets: [
            { label: '1 plataforma', value: bucketCounts[0] },
            { label: '2 plataformas', value: bucketCounts[1] },
            { label: '3 plataformas', value: bucketCounts[2] },
            { label: '4+ plataformas', value: bucketCounts[3] },
        ],
    };
};

export const buildPublishingAndHealth = (games: Game[]): PublishingSummary => {
    const total = games.length;
    let withStore = 0;
    let withScreenshots = 0;
    let withTrailer = 0;
    let multilingual = 0;
    let multiplatform = 0;
    let declaredEngine = 0;
    let withPressKit = 0;
    let selfPublished = 0;
    let externalPublisher = 0;
    let unspecified = 0;
    let funded = 0;

    for (const game of games) {
        if ((game.stores || []).some((s) => s?.name?.trim())) withStore += 1;
        if ((game.screenshots || []).length > 0) withScreenshots += 1;
        if (game.trailerUrl?.trim()) withTrailer += 1;
        if (new Set((game.languages || []).map(normalizeLanguage).filter(Boolean)).size >= 2) {
            multilingual += 1;
        }
        if (new Set((game.platform || []).map((p) => p?.trim()).filter(Boolean)).size >= 2) {
            multiplatform += 1;
        }
        if (!isUnspecifiedEngine(game.engine)) declaredEngine += 1;
        if (game.pressKitUrl?.trim()) withPressKit += 1;
        if (game.funding && game.funding.trim().toLowerCase() !== 'no aplica') funded += 1;

        const devs = new Set(
            (game.developers || []).map((d) => generateSlug(d || '')).filter(Boolean)
        );
        const pubs = (game.publishers || []).map((p) => p?.trim()).filter(Boolean);
        if (pubs.length === 0) {
            unspecified += 1;
        } else {
            const hasExternal = pubs.some((p) => !devs.has(generateSlug(p)));
            if (hasExternal) externalPublisher += 1;
            else selfPublished += 1;
        }
    }

    const pct = (n: number) => (total > 0 ? Math.round((n / total) * 1000) / 10 : 0);

    const indicators: HealthIndicator[] = [
        { key: 'engine', label: 'Motor declarado', count: declaredEngine, total, pct: pct(declaredEngine), colorKey: 'magenta' },
        { key: 'store', label: 'Con enlace a tienda', count: withStore, total, pct: pct(withStore), colorKey: 'lime' },
        { key: 'screenshots', label: 'Con capturas de pantalla', count: withScreenshots, total, pct: pct(withScreenshots), colorKey: 'cyan' },
        { key: 'trailer', label: 'Con tráiler en video', count: withTrailer, total, pct: pct(withTrailer), colorKey: 'yellow' },
        { key: 'multilingual', label: 'Multilingüe (2+ idiomas)', count: multilingual, total, pct: pct(multilingual), colorKey: 'blue' },
        { key: 'multiplatform', label: 'Multiplataforma (2+)', count: multiplatform, total, pct: pct(multiplatform), colorKey: 'cyan' },
        { key: 'presskit', label: 'Con Press Kit', count: withPressKit, total, pct: pct(withPressKit), colorKey: 'red' },
    ];

    return {
        selfPublished,
        externalPublisher,
        unspecified,
        funded,
        indicators,
    };
};

export const buildJamEcosystem = (
    games: Game[],
    jamKeySet: Set<string>,
    jamSettings: JamSettingRow[] = []
): JamEcosystemSummary => {
    const settingsByUid = new Map<string, JamSettingRow>();
    for (const row of jamSettings) {
        if (row?.UID) settingsByUid.set(row.UID.trim(), row);
    }

    const venueCounts = new Map<string, JamVenueEntry>();
    const orgCounts = new Map<string, number>();
    const editionCounts = new Map<string, number>();
    const cityCounts = new Map<string, number>();

    let totalJamGames = 0;

    for (const game of games) {
        if (!jamKeySet.has(getGameKey(game)) && !game.Jam_Org_UID && !game.Jam_Edition) continue;
        totalJamGames += 1;

        const uid = game.Jam_Org_UID?.trim() || 'other';
        const setting = settingsByUid.get(uid);
        const venue = setting?.Venue?.trim() || (uid === 'other' ? 'Otra sede / Sin asignar' : `Sede #${uid}`);
        const organization = setting?.Organization?.trim() || 'Otra organización';
        const city = setting?.Venue_City?.trim() || 'No especificada';

        const existing = venueCounts.get(uid);
        if (existing) {
            existing.count += 1;
        } else {
            venueCounts.set(uid, { uid, venue, organization, city, count: 1 });
        }

        orgCounts.set(organization, (orgCounts.get(organization) || 0) + 1);
        cityCounts.set(city, (cityCounts.get(city) || 0) + 1);

        if (game.Jam_Edition?.trim()) {
            const ed = game.Jam_Edition.trim();
            editionCounts.set(ed, (editionCounts.get(ed) || 0) + 1);
        }
    }

    const toSortedRows = (m: Map<string, number>): LabelValue[] =>
        [...m.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);

    return {
        totalJamGames,
        venues: [...venueCounts.values()].sort((a, b) => b.count - a.count),
        organizations: toSortedRows(orgCounts),
        editions: [...editionCounts.entries()]
            .map(([label, value]) => ({ label, value }))
            .sort((a, b) => a.label.localeCompare(b.label)),
        cities: toSortedRows(cityCounts),
    };
};

export const formatPercent = (value: number, total: number): string => {
    if (total <= 0) return '0%';
    const pct = (value / total) * 100;
    return pct >= 10 || pct === 0 ? `${Math.round(pct)}%` : `${pct.toFixed(1)}%`;
};
