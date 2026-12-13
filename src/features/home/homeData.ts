import { GameStatus, type Game } from '@/types';
import type { CategoryPreset } from '@/features/catalog/components/hero';
import type { BlogPostView } from '@/features/blog/types';
import type { StreamItem } from '@/features/streams/types';
import {
    getGameCoverSrc,
    getTopGenres,
    parseReleaseDate,
    selectCalendarShowcaseGames,
    selectCatalogShowcaseGames,
} from '@/common/components/layout/header/headerData';

export interface HomeBreakdownItem {
    name: string;
    count: number;
    pct: number;
}

export interface HomePlatformStatusBreakdown {
    released: number;
    demo: number;
    inDevelopment: number;
    other: number;
}

export interface HomeMetricsSummary {
    totalGames: number;
    catalogGames: number;
    jamGamesCount: number;
    uniqueDevelopers: number;
    yearsOfHistory: number;
    topGenres: HomeBreakdownItem[];
    topPlatforms: HomeBreakdownItem[];
    platformStatusBreakdown: Record<string, HomePlatformStatusBreakdown>;
    statusSummary: {
        released: number;
        demo: number;
        inDevelopment: number;
        other: number;
    };
}

function getTopFieldCounts(
    games: Game[],
    extractor: (g: Game) => string[] | undefined,
    limit: number
): HomeBreakdownItem[] {
    if (limit <= 0 || games.length === 0) return [];
    const counts = new Map<string, number>();

    for (const game of games) {
        const values = extractor(game);
        if (!Array.isArray(values)) continue;
        const seen = new Set<string>();
        for (const raw of values) {
            const trimmed = raw.trim();
            if (!trimmed || seen.has(trimmed)) continue;
            seen.add(trimmed);
            counts.set(trimmed, (counts.get(trimmed) ?? 0) + 1);
        }
    }

    const sorted = Array.from(counts.entries())
        .sort((a, b) => (b[1] !== a[1] ? b[1] - a[1] : a[0].localeCompare(b[0])))
        .slice(0, limit);

    const maxCount = Math.max(1, sorted[0]?.[1] ?? 1);
    return sorted.map(([name, count]) => ({
        name,
        count,
        pct: Math.round((count / maxCount) * 100),
    }));
}

export const DEFAULT_TOP_PLATFORMS_LIMIT = 5;

/**
 * Computes summarized industry metrics for the Home Hub without pulling heavy chart libraries.
 */
export function computeHomeMetrics(
    games: Game[],
    jamGames: Game[],
    topPlatformsLimit: number = DEFAULT_TOP_PLATFORMS_LIMIT
): HomeMetricsSummary {
    const allGames = [...games, ...jamGames];
    const uniqueDevelopers = new Set(
        allGames.flatMap((g) => g.developers || []).filter(Boolean)
    ).size;

    const years = allGames
        .map((g) => {
            const parsed = parseReleaseDate(g.releaseDate);
            if (parsed) return parsed.getFullYear();
            const match = (g.releaseDate || '').match(/\b(19|20)\d{2}\b/);
            return match ? Number(match[0]) : 0;
        })
        .filter((y) => y >= 1980 && y < 2999);

    const currentYear = new Date().getFullYear();
    const minYear = years.length > 0 ? Math.min(...years) : currentYear;
    const yearsOfHistory = Math.max(1, currentYear - minYear);

    const topGenresRaw = getTopGenres(games, 5);
    const maxGenreCount = Math.max(1, topGenresRaw[0]?.count ?? 1);
    const topGenres: HomeBreakdownItem[] = topGenresRaw.map(({ genre, count }) => ({
        name: genre,
        count,
        pct: Math.round((count / maxGenreCount) * 100),
    }));

    const safeTopPlatformsLimit = Math.max(1, Math.floor(topPlatformsLimit));
    const topPlatforms = getTopFieldCounts(games, (g) => g.platform, safeTopPlatformsLimit);
    const platformStatusBreakdown: Record<string, HomePlatformStatusBreakdown> = {};
    for (const p of topPlatforms) {
        platformStatusBreakdown[p.name] = {
            released: 0,
            demo: 0,
            inDevelopment: 0,
            other: 0,
        };
    }

    let released = 0;
    let demo = 0;
    let inDevelopment = 0;
    let other = 0;

    for (const game of games) {
        let bucket: keyof HomePlatformStatusBreakdown = 'other';
        if (game.status === GameStatus.RELEASED) {
            released++;
            bucket = 'released';
        } else if (game.status === GameStatus.RELEASED_DEMO) {
            demo++;
            bucket = 'demo';
        } else if (
            game.status === GameStatus.IN_DEVELOPMENT ||
            game.status === GameStatus.PROTOTYPE ||
            game.status === GameStatus.EARLY_ACCESS
        ) {
            inDevelopment++;
            bucket = 'inDevelopment';
        } else {
            other++;
        }

        if (Array.isArray(game.platform)) {
            const seenPlatforms = new Set<string>();
            for (const raw of game.platform) {
                const name = raw.trim();
                if (!name || seenPlatforms.has(name) || !platformStatusBreakdown[name]) continue;
                seenPlatforms.add(name);
                platformStatusBreakdown[name][bucket]++;
            }
        }
    }

    return {
        totalGames: games.length + jamGames.length,
        catalogGames: games.length,
        jamGamesCount: jamGames.length,
        uniqueDevelopers,
        yearsOfHistory,
        topGenres,
        topPlatforms,
        platformStatusBreakdown,
        statusSummary: {
            released,
            demo,
            inDevelopment,
            other,
        },
    };
}

/**
 * Selects top featured games for the Home Hub hero showcase.
 */
export function selectHomeFeaturedGames(games: Game[], limit = 4): Game[] {
    return selectCatalogShowcaseGames(games, limit);
}

/**
 * Selects upcoming or recent dated releases for the Home Hub calendar card.
 */
export function selectHomeUpcomingGames(games: Game[], now: Date = new Date(), limit = 3) {
    return selectCalendarShowcaseGames(games, now, limit);
}

/**
 * Strictly filters live streams (`status === 'live'`) sorted by priority, viewers, and recency.
 */
export function selectHomeLiveStreams(streams: StreamItem[], limit = 3): StreamItem[] {
    if (limit <= 0 || streams.length === 0) return [];
    return streams
        .filter((s) => s.status === 'live')
        .sort((a, b) => {
            if (b.highlightPriority !== a.highlightPriority) {
                return b.highlightPriority - a.highlightPriority;
            }
            const viewersA = a.viewerCount ?? a.siteViewerCount ?? 0;
            const viewersB = b.viewerCount ?? b.siteViewerCount ?? 0;
            if (viewersB !== viewersA) return viewersB - viewersA;
            return b.createdAt - a.createdAt;
        })
        .slice(0, limit);
}

/**
 * Splits published blog posts into visual hero cards (2) and editorial list rows (3).
 */
export function splitEditorialBlogPosts(posts: BlogPostView[]): {
    visualPosts: BlogPostView[];
    listPosts: BlogPostView[];
    totalPublished: number;
} {
    const published = posts.filter((p) => p.status === 'published');
    return {
        visualPosts: published.slice(0, 2),
        listPosts: published.slice(2, 5),
        totalPublished: published.length,
    };
}

/**
 * Deterministically counts matching games for a CategoryPreset and returns
 * prioritized unique cover candidates (excluding any covers already used).
 */
export function countCategoryPresetMatches(
    preset: CategoryPreset,
    games: Game[],
    jamGames: Game[],
    excludedCovers?: ReadonlySet<string>
): { count: number; coverSrc?: string; coverCandidates: string[] } {
    const pool =
        preset.dataSource === 'jams'
            ? jamGames
            : preset.dataSource === 'games'
                ? games
                : [...games, ...jamGames];

    let matching: Game[] = [];
    if (preset.filterFn) {
        matching = pool.filter(preset.filterFn);
    } else if (preset.filterRecord) {
        matching = pool.filter((game) =>
            Object.entries(preset.filterRecord!).every(([key, values]) => {
                const val = (game as unknown as Record<string, unknown>)[key];
                if (Array.isArray(val)) return values.some((v) => val.includes(v));
                return typeof val === 'string' && values.includes(val);
            })
        );
    }

    // Rank matching games with valid cover URLs deterministically
    const ranked = matching
        .map((g) => {
            const cover = getGameCoverSrc(g);
            if (!cover) return null;
            return {
                cover,
                highlighted: g.isHighlighted ? 1 : 0,
                date: parseReleaseDate(g.releaseDate)?.getTime() ?? Number.NEGATIVE_INFINITY,
                title: g.title || '',
            };
        })
        .filter(
            (
                entry
            ): entry is { cover: string; highlighted: number; date: number; title: string } =>
                entry !== null
        )
        .sort((a, b) => {
            if (b.highlighted !== a.highlighted) return b.highlighted - a.highlighted;
            if (b.date !== a.date) return b.date - a.date;
            return a.title.localeCompare(b.title);
        });

    const seen = new Set<string>();
    const coverCandidates: string[] = [];
    for (const item of ranked) {
        if (seen.has(item.cover) || excludedCovers?.has(item.cover)) continue;
        seen.add(item.cover);
        coverCandidates.push(item.cover);
    }

    return {
        count: matching.length,
        coverSrc: coverCandidates[0],
        coverCandidates,
    };
}
