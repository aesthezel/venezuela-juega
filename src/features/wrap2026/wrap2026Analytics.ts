import { GameStatus, type Game, type JamSettingRow } from '@/types';
import type { JamEvent } from '@/features/jam/types';
import { getAllJams } from '@/features/jam/registry';
import { getLatestLiveJamSummaries } from '@/features/jam/jamSummariesCache';
import {
    getGameCoverSrc,
    parseReleaseDate,
} from '@/common/components/layout/header/headerData';
import type { GameStats } from '@/spacetimedb/connection';
import { generateSlug } from '@/utils/gameUtils';
import type {
    Wrap2026BackdropAsset,
    Wrap2026CreatorStat,
    Wrap2026HighlightGame,
    Wrap2026JamMilestone,
    Wrap2026JamVenueStat,
    Wrap2026MonthPoint,
    Wrap2026PlatformMilestone,
    Wrap2026RankedItem,
    Wrap2026SlideId,
    Wrap2026SlideMeta,
    Wrap2026Stats,
} from './types';

export const WRAP_2026_YEAR = 2026;
export const WRAP_2026_PREV_YEAR = 2025;
export const WRAP_2026_SHARE_PATH = '/industria-2026';
export const WRAP_2026_CANONICAL_URL = `https://venezuelajuega.com${WRAP_2026_SHARE_PATH}`;

export const WRAP_2026_SLIDES: readonly Wrap2026SlideMeta[] = [
    { id: 'intro', label: 'Portada 2026', durationSec: 6.5, accentToken: 'yellow' },
    { id: 'totals', label: 'El gran saldo', durationSec: 7.5, accentToken: 'cyan' },
    { id: 'jams', label: 'Récord de Game Jams', durationSec: 8.5, accentToken: 'blue' },
    { id: 'timeline', label: 'Ritmo del año', durationSec: 7.5, accentToken: 'magenta' },
    { id: 'craft', label: 'Motores y géneros', durationSec: 8.0, accentToken: 'lime' },
    { id: 'creators', label: 'Talento venezolano', durationSec: 7.5, accentToken: 'yellow' },
    { id: 'showcase', label: 'Vitrina 2026', durationSec: 8.5, accentToken: 'red' },
    { id: 'finale', label: 'Hitos y cierre', durationSec: 10.0, accentToken: 'yellow' },
] as const;

const MONTH_SHORT_LABELS = [
    'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun',
    'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic',
] as const;

const MONTH_FULL_LABELS = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
] as const;

const UNSPECIFIED_ENGINE_PATTERNS = [
    'no especificado',
    'por determinar',
    'desconocido',
    'n/a',
    'ninguno',
    'sin especificar',
] as const;

const PLATFORM_MILESTONES_2026: readonly Wrap2026PlatformMilestone[] = [
    {
        id: 'charts-observatory',
        title: 'Observatorio de métricas',
        detail: '14 visualizaciones interactivas para analizar la evolución de la industria local.',
        accentToken: 'cyan',
    },
    {
        id: 'streams-costreams',
        title: 'Streams y Co-Streams',
        detail: 'Nuevo espacio para transmisiones en vivo, torneos y perfiles de streamers.',
        accentToken: 'red',
    },
    {
        id: 'blog-patch-notes',
        title: 'Blog y notas de parches',
        detail: 'Publicaciones editoriales y changelog en tiempo real para la comunidad.',
        accentToken: 'yellow',
    },
    {
        id: 'live-catalog-loot',
        title: 'Catálogo en vivo y Cajas misteriosas',
        detail: 'Sincronización automática, moderación y sorteos interactivos de keys.',
        accentToken: 'lime',
    },
] as const;

function getGameUniqueKey(game: Game): string {
    if (game.uid && game.uid.trim()) return `uid:${game.uid.trim()}`;
    if (game.slug && game.slug.trim()) return `slug:${game.slug.trim()}`;
    return `id:${game.id}:${game.title}`;
}

export function extractGameYear(game: Game): number | null {
    const parsed = parseReleaseDate(game.releaseDate);
    if (parsed) {
        const y = parsed.getFullYear();
        if (y >= 1980 && y <= 2099) return y;
    }

    const releaseMatch = String(game.releaseDate || '').match(/\b(19|20)\d{2}\b/);
    if (releaseMatch) return Number(releaseMatch[0]);

    const editionMatch = String(game.Jam_Edition || '').match(/\b(19|20)\d{2}\b/);
    if (editionMatch) return Number(editionMatch[0]);

    return null;
}

export function extractGameMonth(game: Game): number | null {
    const raw = String(game.releaseDate || '').trim();
    if (!raw || /^\d{4}$/.test(raw)) return null;

    const parsed = parseReleaseDate(raw);
    if (!parsed) return null;
    const month = parsed.getMonth() + 1;
    return month >= 1 && month <= 12 ? month : null;
}

export function normalizeWrapGenre(raw: string): string {
    const trimmed = raw.trim();
    if (!trimmed) return '';
    const lower = trimmed.toLowerCase();

    if (lower === 'puzzle' || lower === 'rompecabezas') return 'Rompecabezas';
    if (lower === 'adventure' || lower === 'aventura') return 'Aventura';
    if (lower === 'action' || lower === 'acción' || lower === 'accion') return 'Acción';
    if (
        lower === 'platform' ||
        lower === 'platformer' ||
        lower === '3d platform' ||
        lower === '2d platform' ||
        lower === 'plataformas'
    ) {
        return 'Plataformas';
    }
    if (
        lower === 'horror' ||
        lower === 'terror' ||
        lower === 'psychological horror' ||
        lower === 'psycologic terror' ||
        lower === 'survival horror'
    ) {
        return 'Terror';
    }
    if (lower === 'comedy' || lower === 'comedia') return 'Comedia';
    if (lower === 'simulation' || lower === 'simulator' || lower === 'simulación' || lower === 'simulacion') {
        return 'Simulación';
    }
    if (lower === 'strategy' || lower === 'estrategia') return 'Estrategia';
    if (lower === 'role-playing' || lower === 'rpg' || lower === 'mmorpg') return 'RPG';
    if (lower === 'casual') return 'Casual';
    if (lower === '2d') return '2D';

    return trimmed;
}

export function isUnspecifiedEngine(engine?: string): boolean {
    if (!engine) return true;
    const normalized = engine.trim().toLowerCase();
    if (!normalized) return true;
    return UNSPECIFIED_ENGINE_PATTERNS.some(
        (pattern) => normalized === pattern || normalized.includes('desconocido')
    );
}

function toRankedItems(counts: Map<string, number>, limit: number): Wrap2026RankedItem[] {
    const sorted = Array.from(counts.entries())
        .sort((a, b) => (b[1] !== a[1] ? b[1] - a[1] : a[0].localeCompare(b[0])))
        .slice(0, limit);
    const maxCount = Math.max(1, sorted[0]?.[1] ?? 1);
    return sorted.map(([label, count]) => ({
        label,
        count,
        pctOfMax: Math.round((count / maxCount) * 100),
    }));
}

function computeGrowthPct(current: number, previous: number): number | null {
    if (previous <= 0) return null;
    return Math.round(((current - previous) / previous) * 100);
}

function deduplicateGames(list: Game[]): Game[] {
    const seen = new Set<string>();
    const out: Game[] = [];
    for (const game of list) {
        const key = getGameUniqueKey(game);
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(game);
    }
    return out;
}

function isJamInYear(game: Game, year: number): boolean {
    const yearStr = String(year);
    if (String(game.Jam_Edition || '').includes(yearStr)) return true;
    return extractGameYear(game) === year;
}

function resolveJamEvents2026(jamEvents?: JamEvent[]): JamEvent[] {
    let source: JamEvent[];
    if (jamEvents) {
        source = jamEvents;
    } else {
        const live = getLatestLiveJamSummaries();
        if (live.length > 0) {
            source = live;
        } else {
            try {
                source = getAllJams();
            } catch {
                source = [];
            }
        }
    }

    return source.filter((jam) => {
        if (String(jam.edition || '').includes(String(WRAP_2026_YEAR))) return true;
        const startYear = jam.startDate ? new Date(jam.startDate).getFullYear() : null;
        const endYear = jam.endDate ? new Date(jam.endDate).getFullYear() : null;
        return startYear === WRAP_2026_YEAR || endYear === WRAP_2026_YEAR;
    });
}

function normalizeLabelForMatch(value?: string | null): string {
    return String(value || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();
}

function buildJamOrgMonthFallback(
    jam2026: Game[],
    jamSettings: JamSettingRow[],
    events2026: JamEvent[]
): Map<string, number> {
    const map = new Map<string, number>();

    // 1. Match jamSettings rows with 2026 JamEvent CMS entries (e.g. Juntos Game Jam -> July)
    for (const row of jamSettings) {
        const uid = String(row.UID || '').trim();
        if (!uid) continue;
        const venueNorm = normalizeLabelForMatch(row.Venue);

        const matchedEvent = events2026.find((ev) => {
            if (ev.jamUid && String(ev.jamUid).trim() === uid) return true;
            const nameNorm = normalizeLabelForMatch(ev.name);
            const shortNorm = normalizeLabelForMatch(ev.shortName);
            if (!venueNorm) return false;
            return (
                nameNorm === venueNorm ||
                shortNorm === venueNorm ||
                (nameNorm.length >= 6 && (nameNorm.includes(venueNorm) || venueNorm.includes(nameNorm))) ||
                (shortNorm.length >= 6 && (shortNorm.includes(venueNorm) || venueNorm.includes(shortNorm)))
            );
        });

        const rawDate = matchedEvent?.startDate || matchedEvent?.endDate;
        if (rawDate) {
            const d = new Date(rawDate);
            if (!Number.isNaN(d.getTime()) && d.getFullYear() === WRAP_2026_YEAR) {
                map.set(uid, d.getMonth() + 1);
            }
        }
    }

    // 2. Infer fallback month from sibling dated 2026 games in the same Jam_Org_UID
    const orgMonthVotes = new Map<string, Map<number, number>>();
    for (const game of jam2026) {
        const uid = String(game.Jam_Org_UID || '').trim();
        if (!uid || map.has(uid)) continue;
        const month = extractGameMonth(game);
        if (!month) continue;
        const votes = orgMonthVotes.get(uid) ?? new Map<number, number>();
        votes.set(month, (votes.get(month) ?? 0) + 1);
        orgMonthVotes.set(uid, votes);
    }
    for (const [uid, votes] of orgMonthVotes.entries()) {
        const best = Array.from(votes.entries()).sort((a, b) => b[1] - a[1])[0];
        if (best) map.set(uid, best[0]);
    }

    return map;
}

function resolveJamMilestones2026(events2026: JamEvent[]): Wrap2026JamMilestone[] {
    return events2026.map((jam) => ({
        slug: jam.slug,
        name: jam.name,
        shortName: jam.shortName || jam.name,
        city: jam.locationCity || null,
        attendanceMode: jam.attendanceMode || null,
        organizerName: jam.organizerName || null,
    }));
}

function getGameStat(
    game: Game,
    gameStatsMap?: Record<string, GameStats>
): { likes: number; visits: number } {
    if (!gameStatsMap) return { likes: 0, visits: 0 };
    const stat =
        (game.slug ? gameStatsMap[game.slug] : undefined) ||
        (game.uid ? gameStatsMap[game.uid] : undefined);
    if (!stat) return { likes: 0, visits: 0 };
    return {
        likes: Number(stat.totalHearts) || 0,
        visits: Number(stat.totalVisits) || 0,
    };
}

export interface ComputeWrap2026Params {
    games: Game[];
    jamGames: Game[];
    jamSettings?: JamSettingRow[];
    gameStatsMap?: Record<string, GameStats>;
    jamEvents?: JamEvent[];
}

export function computeWrap2026Stats({
    games,
    jamGames,
    jamSettings = [],
    gameStatsMap,
    jamEvents,
}: ComputeWrap2026Params): Wrap2026Stats {
    const uniqueCatalog = deduplicateGames(games);
    const uniqueJams = deduplicateGames(jamGames);

    const catalog2026 = uniqueCatalog.filter((g) => extractGameYear(g) === WRAP_2026_YEAR);
    const jam2026 = uniqueJams.filter((g) => isJamInYear(g, WRAP_2026_YEAR));

    const prevYearCatalog = uniqueCatalog.filter((g) => extractGameYear(g) === WRAP_2026_PREV_YEAR).length;
    const prevYearJams = uniqueJams.filter((g) => isJamInYear(g, WRAP_2026_PREV_YEAR)).length;
    const prevYearTotal = prevYearCatalog + prevYearJams;

    const catalogCount = catalog2026.length;
    const jamCount = jam2026.length;
    const totalCount = catalogCount + jamCount;

    const jamKeySet = new Set(jam2026.map(getGameUniqueKey));
    const all2026 = [...catalog2026, ...jam2026];

    // Status breakdown (catalog 2026)
    let releasedCount = 0;
    let inDevCount = 0;
    let demoCount = 0;
    let otherStatusCount = 0;
    for (const game of catalog2026) {
        if (game.status === GameStatus.RELEASED || game.status === GameStatus.RECOVERED) {
            releasedCount += 1;
        } else if (game.status === GameStatus.RELEASED_DEMO) {
            demoCount += 1;
        } else if (
            game.status === GameStatus.IN_DEVELOPMENT ||
            game.status === GameStatus.PROTOTYPE ||
            game.status === GameStatus.EARLY_ACCESS
        ) {
            inDevCount += 1;
        } else {
            otherStatusCount += 1;
        }
    }

    // Monthly cadence (1..12)
    const monthBuckets = Array.from({ length: 12 }, (_, idx) => ({
        month: idx + 1,
        shortLabel: MONTH_SHORT_LABELS[idx],
        fullLabel: MONTH_FULL_LABELS[idx],
        catalog: 0,
        jams: 0,
        total: 0,
        pctOfMax: 0,
    }));

    const events2026 = resolveJamEvents2026(jamEvents);
    const jamOrgMonthFallback = buildJamOrgMonthFallback(jam2026, jamSettings, events2026);

    for (const game of catalog2026) {
        const month = extractGameMonth(game);
        if (!month) continue;
        monthBuckets[month - 1].catalog += 1;
        monthBuckets[month - 1].total += 1;
    }
    for (const game of jam2026) {
        const uid = String(game.Jam_Org_UID || '').trim();
        const month = extractGameMonth(game) ?? (uid ? jamOrgMonthFallback.get(uid) ?? null : null);
        if (!month) continue;
        monthBuckets[month - 1].jams += 1;
        monthBuckets[month - 1].total += 1;
    }

    const maxMonthTotal = Math.max(1, ...monthBuckets.map((m) => m.total));
    let peakMonth: Wrap2026MonthPoint | null = null;
    let activeMonthsCount = 0;
    for (const bucket of monthBuckets) {
        bucket.pctOfMax = bucket.total > 0 ? Math.round((bucket.total / maxMonthTotal) * 100) : 0;
        if (bucket.total > 0) {
            activeMonthsCount += 1;
            if (!peakMonth || bucket.total > peakMonth.total) {
                peakMonth = bucket;
            }
        }
    }

    // Game Jam venues
    const settingsByUid = new Map<string, JamSettingRow>();
    for (const row of jamSettings) {
        if (row.UID) settingsByUid.set(String(row.UID).trim(), row);
    }
    const venueCounts = new Map<string, number>();
    for (const game of jam2026) {
        const uid = String(game.Jam_Org_UID || 'unknown').trim() || 'unknown';
        venueCounts.set(uid, (venueCounts.get(uid) ?? 0) + 1);
    }
    const sortedVenues = Array.from(venueCounts.entries()).sort((a, b) =>
        b[1] !== a[1] ? b[1] - a[1] : a[0].localeCompare(b[0])
    );
    const maxVenueCount = Math.max(1, sortedVenues[0]?.[1] ?? 1);
    const jamVenues: Wrap2026JamVenueStat[] = sortedVenues.map(([uid, count]) => {
        const setting = settingsByUid.get(uid);
        return {
            uid,
            venue: setting?.Venue?.trim() || (uid === 'unknown' ? 'Game Jam comunitaria' : `Sede ${uid}`),
            organization: setting?.Organization?.trim() || 'Comunidad',
            city: setting?.Venue_City?.trim() || 'Venezuela',
            count,
            pctOfMax: Math.round((count / maxVenueCount) * 100),
        };
    });

    // Craft: engines, genres, platforms, stores
    const engineCounts = new Map<string, number>();
    const genreCounts = new Map<string, number>();
    const platformCounts = new Map<string, number>();
    const storeCounts = new Map<string, number>();

    // Creators & teams
    const creatorDisplayMap = new Map<
        string,
        { name: string; catalogCount: number; jamCount: number; total: number }
    >();
    let totalCreditedMembers = 0;
    let creditedGamesCount = 0;
    let collaborativeGamesCount = 0;

    // Telemetry
    let totalVisits = 0;
    let totalLikes = 0;
    let topStatGame: Wrap2026Stats['communityTelemetry']['topGame'] = null;

    for (const game of all2026) {
        const isJam = jamKeySet.has(getGameUniqueKey(game));

        if (!isUnspecifiedEngine(game.engine)) {
            const cleanEngine = game.engine.trim();
            engineCounts.set(cleanEngine, (engineCounts.get(cleanEngine) ?? 0) + 1);
        }

        const seenGenres = new Set<string>();
        for (const rawGenre of game.genre || []) {
            if (typeof rawGenre !== 'string') continue;
            const normalized = normalizeWrapGenre(rawGenre);
            if (!normalized || seenGenres.has(normalized.toLowerCase())) continue;
            seenGenres.add(normalized.toLowerCase());
            genreCounts.set(normalized, (genreCounts.get(normalized) ?? 0) + 1);
        }

        const seenPlatforms = new Set<string>();
        for (const rawPlatform of game.platform || []) {
            if (typeof rawPlatform !== 'string') continue;
            const clean = rawPlatform.trim();
            if (!clean || seenPlatforms.has(clean.toLowerCase())) continue;
            seenPlatforms.add(clean.toLowerCase());
            platformCounts.set(clean, (platformCounts.get(clean) ?? 0) + 1);
        }

        const seenStores = new Set<string>();
        for (const store of game.stores || []) {
            const rawName =
                typeof store === 'string'
                    ? store
                    : store && typeof store.name === 'string'
                      ? store.name
                      : '';
            const clean = rawName.trim();
            if (!clean || seenStores.has(clean.toLowerCase())) continue;
            seenStores.add(clean.toLowerCase());
            storeCounts.set(clean, (storeCounts.get(clean) ?? 0) + 1);
        }

        const seenDevsInGame = new Set<string>();
        const cleanDevs: string[] = [];
        for (const rawDev of game.developers || []) {
            if (typeof rawDev !== 'string') continue;
            const clean = rawDev.trim();
            if (!clean) continue;
            const norm = clean.toLowerCase();
            if (seenDevsInGame.has(norm)) continue;
            seenDevsInGame.add(norm);
            cleanDevs.push(clean);

            const entry = creatorDisplayMap.get(norm) ?? {
                name: clean,
                catalogCount: 0,
                jamCount: 0,
                total: 0,
            };
            entry.total += 1;
            if (isJam) entry.jamCount += 1;
            else entry.catalogCount += 1;
            creatorDisplayMap.set(norm, entry);
        }

        if (cleanDevs.length > 0) {
            creditedGamesCount += 1;
            totalCreditedMembers += cleanDevs.length;
            if (cleanDevs.length > 1) collaborativeGamesCount += 1;
        }

        const { likes, visits } = getGameStat(game, gameStatsMap);
        totalLikes += likes;
        totalVisits += visits;
        if (likes > 0 || visits > 0) {
            const currentScore = likes * 5 + visits;
            const topScore = topStatGame ? topStatGame.likes * 5 + topStatGame.visits : -1;
            if (currentScore > topScore) {
                topStatGame = {
                    title: game.title,
                    slug: game.slug,
                    likes,
                    visits,
                };
            }
        }
    }

    const topCreators: Wrap2026CreatorStat[] = Array.from(creatorDisplayMap.values())
        .sort((a, b) => {
            if (b.total !== a.total) return b.total - a.total;
            if (b.catalogCount !== a.catalogCount) return b.catalogCount - a.catalogCount;
            return a.name.localeCompare(b.name);
        })
        .slice(0, 6)
        .map((c) => ({
            ...c,
            slug: generateSlug(c.name),
        }));

    // Showcase games (prioritize covers, catalog, highlighted, live stats, newest date)
    const rankedShowcase = all2026
        .map((game) => {
            const coverSrc = getGameCoverSrc(game);
            const isJam = jamKeySet.has(getGameUniqueKey(game));
            const { likes, visits } = getGameStat(game, gameStatsMap);
            const dateMs = parseReleaseDate(game.releaseDate)?.getTime() ?? 0;
            return {
                game,
                key: getGameUniqueKey(game),
                title: game.title,
                slug: game.slug,
                developer: game.developers?.[0]?.trim() || 'Desarrollo venezolano',
                status: isJam ? 'Game Jam 2026' : game.status || GameStatus.UNKNOWN,
                coverSrc,
                isJam,
                likes,
                visits,
                _score:
                    (coverSrc ? 1000 : 0) +
                    (!isJam ? 500 : 0) +
                    (game.isHighlighted ? 250 : 0) +
                    likes * 10 +
                    visits,
                _dateMs: dateMs,
            };
        })
        .sort((a, b) => {
            if (b._score !== a._score) return b._score - a._score;
            if (b._dateMs !== a._dateMs) return b._dateMs - a._dateMs;
            return a.title.localeCompare(b.title);
        });

    const showcaseGames: Wrap2026HighlightGame[] = rankedShowcase
        .slice(0, 6)
        .map(({ _score: _s, _dateMs: _d, ...rest }) => rest);

    const coverMosaicUrls: string[] = [];
    const seenCoverUrls = new Set<string>();
    for (const item of rankedShowcase) {
        if (!item.coverSrc || seenCoverUrls.has(item.coverSrc)) continue;
        seenCoverUrls.add(item.coverSrc);
        coverMosaicUrls.push(item.coverSrc);
        if (coverMosaicUrls.length >= 12) break;
    }

    // Curated contextual backdrops per slide (preferring widescreen screenshots & hero art)
    const backdropPool: Array<
        Wrap2026BackdropAsset & {
            gameKey: string;
            isJam: boolean;
            month: number | null;
            engine: string;
            developers: string[];
        }
    > = [];
    const seenBackdropUrls = new Set<string>();

    for (const item of rankedShowcase) {
        const game = item.game;
        const firstScreenshot = (game.screenshots || [])
            .map((s) => (typeof s === 'string' ? s.trim() : ''))
            .find(Boolean);
        const heroOrCover = (game.imageHero || game.imageCover || game.imageUrl || '').trim();
        const chosenUrl = firstScreenshot || heroOrCover;
        if (!chosenUrl || seenBackdropUrls.has(chosenUrl)) continue;
        seenBackdropUrls.add(chosenUrl);

        backdropPool.push({
            url: chosenUrl,
            gameTitle: item.title,
            developer: item.developer,
            kind: firstScreenshot ? 'screenshot' : 'cover',
            gameKey: item.key,
            isJam: item.isJam,
            month: extractGameMonth(game),
            engine: (game.engine || '').trim().toLowerCase(),
            developers: (game.developers || []).map((d) => String(d).trim().toLowerCase()),
        });
    }

    const usedBackdropKeys = new Set<string>();
    const pickBackdrop = (
        predicate?: (entry: (typeof backdropPool)[number]) => boolean
    ): Wrap2026BackdropAsset | null => {
        if (backdropPool.length === 0) return null;

        const unusedPreferred = predicate
            ? backdropPool.find((e) => !usedBackdropKeys.has(e.gameKey) && predicate(e))
            : undefined;
        const unusedAny = unusedPreferred ?? backdropPool.find((e) => !usedBackdropKeys.has(e.gameKey));
        const chosen =
            unusedAny ??
            (predicate ? backdropPool.find(predicate) : undefined) ??
            backdropPool[usedBackdropKeys.size % backdropPool.length];

        if (!chosen) return null;
        usedBackdropKeys.add(chosen.gameKey);
        return {
            url: chosen.url,
            gameTitle: chosen.gameTitle,
            developer: chosen.developer,
            kind: chosen.kind,
        };
    };

    const topEngines = toRankedItems(engineCounts, 5);
    const topEngineLower = topEngines[0]?.label.toLowerCase() ?? '';
    const topCreatorNames = new Set(topCreators.map((c) => c.name.toLowerCase()));
    const peakMonthNum = peakMonth?.month ?? null;

    const slideBackdrops: Record<Wrap2026SlideId, Wrap2026BackdropAsset | null> = {
        intro: pickBackdrop((e) => !e.isJam && e.kind === 'screenshot') ?? pickBackdrop((e) => !e.isJam),
        totals: pickBackdrop((e) => !e.isJam),
        jams: pickBackdrop((e) => e.isJam && e.kind === 'screenshot') ?? pickBackdrop((e) => e.isJam),
        timeline: pickBackdrop((e) => peakMonthNum !== null && e.month === peakMonthNum),
        craft: pickBackdrop((e) => Boolean(topEngineLower) && e.engine === topEngineLower),
        creators: pickBackdrop((e) => e.developers.some((d) => topCreatorNames.has(d))),
        showcase: pickBackdrop((e) => !e.isJam && e.kind === 'screenshot') ?? pickBackdrop(),
        finale: pickBackdrop((e) => e.kind === 'screenshot') ?? pickBackdrop(),
    };

    const avgTeamSize =
        creditedGamesCount > 0
            ? Math.round((totalCreditedMembers / creditedGamesCount) * 10) / 10
            : 0;

    return {
        year: WRAP_2026_YEAR,
        prevYear: WRAP_2026_PREV_YEAR,
        catalogCount,
        jamCount,
        totalCount,
        archiveTotalCount: uniqueCatalog.length + uniqueJams.length,
        releasedCount,
        inDevCount,
        demoCount,
        otherStatusCount,
        prevYearCatalog,
        prevYearJams,
        prevYearTotal,
        yoyGrowthPct: computeGrowthPct(totalCount, prevYearTotal),
        jamGrowthPct: computeGrowthPct(jamCount, prevYearJams),
        monthlyActivity: monthBuckets,
        peakMonth,
        activeMonthsCount,
        jamVenues,
        totalActiveVenues: jamVenues.filter((v) => v.uid !== 'unknown').length || jamVenues.length,
        featuredJamMilestones: resolveJamMilestones2026(events2026),
        topEngines,
        topGenres: toRankedItems(genreCounts, 6),
        topPlatforms: toRankedItems(platformCounts, 5),
        topStores: toRankedItems(storeCounts, 4),
        uniqueCreatorsCount: creatorDisplayMap.size,
        avgTeamSize,
        collaborativeGamesCount,
        topCreators,
        showcaseGames,
        coverMosaicUrls,
        slideBackdrops,
        communityTelemetry: {
            totalVisits,
            totalLikes,
            topGame: topStatGame,
        },
        platformMilestones: [...PLATFORM_MILESTONES_2026],
    };
}

export function buildWrap2026ShareText(stats: Wrap2026Stats): string {
    const lines = [
        `Venezuela Juega: La industria en ${stats.year}`,
        `${stats.totalCount} videojuegos registrados en ${stats.year} (${stats.catalogCount} en catálogo y ${stats.jamCount} en Game Jams).`,
    ];

    if (stats.yoyGrowthPct !== null && stats.yoyGrowthPct > 0) {
        lines.push(`Crecimiento de +${stats.yoyGrowthPct}% respecto a ${stats.prevYear}.`);
    }
    if (stats.uniqueCreatorsCount > 0) {
        lines.push(`${stats.uniqueCreatorsCount} creadores y estudios impulsando la escena local.`);
    }
    if (stats.topEngines[0]) {
        lines.push(`Motor más usado: ${stats.topEngines[0].label} (${stats.topEngines[0].count} juegos).`);
    }
    if (stats.jamVenues[0]) {
        lines.push(`Sede con más entregas: ${stats.jamVenues[0].venue} (${stats.jamVenues[0].count}).`);
    }

    lines.push(`Descúbrelo en ${WRAP_2026_CANONICAL_URL}`);
    return lines.join('\n');
}
