import { GameStatus, type Game } from '@/types';
import type { CalendarShowcaseEntry } from './types';

/**
 * Returns the best cover image URL available for a game.
 */
export function getGameCoverSrc(game: Game): string {
    return (game.imageHero || game.imageCover || game.imageUrl || '').trim();
}

const MAX_ALLOWED_YEAR = new Date().getFullYear() + 20;
const releaseTimestampCache = new WeakMap<Game, number>();
const jamEditionScoreCache = new WeakMap<Game, number>();

/**
 * Parses a game's release date string into a valid local Date within reasonable bounds.
 * Handles YYYY-MM-DD, YYYY-MM, and YYYY without UTC-midnight off-by-one shifts in negative timezones.
 */
export function parseReleaseDate(dateString?: string): Date | null {
    if (!dateString) return null;
    const trimmed = dateString.trim();
    if (!trimmed) return null;

    let date: Date;
    const isoDateMatch = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    const isoYearMonthMatch = !isoDateMatch ? trimmed.match(/^(\d{4})-(\d{1,2})$/) : null;
    const isoYearOnlyMatch = !isoDateMatch && !isoYearMonthMatch ? trimmed.match(/^(\d{4})$/) : null;

    if (isoDateMatch) {
        const year = Number(isoDateMatch[1]);
        const month = Number(isoDateMatch[2]);
        const day = Number(isoDateMatch[3]);
        date = new Date(year, month - 1, day);
        if (
            date.getFullYear() !== year ||
            date.getMonth() !== month - 1 ||
            date.getDate() !== day
        ) {
            return null;
        }
    } else if (isoYearMonthMatch) {
        const year = Number(isoYearMonthMatch[1]);
        const month = Number(isoYearMonthMatch[2]);
        date = new Date(year, month - 1, 1);
        if (date.getFullYear() !== year || date.getMonth() !== month - 1) {
            return null;
        }
    } else if (isoYearOnlyMatch) {
        const year = Number(isoYearOnlyMatch[1]);
        date = new Date(year, 0, 1);
    } else {
        date = new Date(trimmed);
    }

    if (Number.isNaN(date.getTime())) return null;

    const year = date.getFullYear();
    if (year < 1980 || year > MAX_ALLOWED_YEAR) {
        return null;
    }

    return date;
}

/**
 * Formats a release date concisely for header cards and badges.
 */
export function formatShortReleaseDate(date: Date): string {
    return date.toLocaleDateString('es-VE', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    });
}

function getReleaseTimestamp(game: Game): number {
    const cached = releaseTimestampCache.get(game);
    if (cached !== undefined) return cached;
    const parsed = parseReleaseDate(game.releaseDate);
    const ts = parsed ? parsed.getTime() : Number.NEGATIVE_INFINITY;
    releaseTimestampCache.set(game, ts);
    return ts;
}

function compareByCoverHighlightAndNewest(a: Game, b: Game): number {
    const aHasCover = getGameCoverSrc(a) !== '' ? 1 : 0;
    const bHasCover = getGameCoverSrc(b) !== '' ? 1 : 0;
    if (aHasCover !== bHasCover) return bHasCover - aHasCover;

    const aHighlighted = a.isHighlighted ? 1 : 0;
    const bHighlighted = b.isHighlighted ? 1 : 0;
    if (aHighlighted !== bHighlighted) return bHighlighted - aHighlighted;

    const aTime = getReleaseTimestamp(a);
    const bTime = getReleaseTimestamp(b);
    if (aTime !== bTime) return bTime - aTime;

    return a.title.localeCompare(b.title);
}

function extractJamEditionScore(game: Game): number {
    const cached = jamEditionScoreCache.get(game);
    if (cached !== undefined) return cached;
    const edition = game.Jam_Edition;
    let score = 0;
    if (edition) {
        const yearMatch = edition.match(/\b(19|20)\d{2}\b/);
        if (yearMatch) {
            score = Number(yearMatch[0]);
        } else {
            const numeric = parseInt(edition.replace(/\D/g, ''), 10);
            score = Number.isNaN(numeric) ? 0 : numeric;
        }
    }
    jamEditionScoreCache.set(game, score);
    return score;
}

function getStartOfTodayMs(now: Date): number {
    return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
}

/**
 * Selects catalog showcase games prioritizing valid covers, highlights, and newest releases.
 */
export function selectCatalogShowcaseGames(games: Game[], limit = 6): Game[] {
    if (limit <= 0 || games.length === 0) return [];
    return [...games].sort(compareByCoverHighlightAndNewest).slice(0, limit);
}

/**
 * Selects Game Jam showcase games prioritizing valid covers, latest jam editions, and highlights.
 */
export function selectJamShowcaseGames(jamGames: Game[], limit = 6): Game[] {
    if (limit <= 0 || jamGames.length === 0) return [];
    return [...jamGames]
        .sort((a, b) => {
            const aHasCover = getGameCoverSrc(a) !== '' ? 1 : 0;
            const bHasCover = getGameCoverSrc(b) !== '' ? 1 : 0;
            if (aHasCover !== bHasCover) return bHasCover - aHasCover;

            const aEdition = extractJamEditionScore(a);
            const bEdition = extractJamEditionScore(b);
            if (aEdition !== bEdition) return bEdition - aEdition;

            const aHighlighted = a.isHighlighted ? 1 : 0;
            const bHighlighted = b.isHighlighted ? 1 : 0;
            if (aHighlighted !== bHighlighted) return bHighlighted - aHighlighted;

            return a.title.localeCompare(b.title);
        })
        .slice(0, limit);
}

/**
 * Selects calendar showcase entries: upcoming releases (soonest first) followed by recent past releases.
 */
export function selectCalendarShowcaseGames(
    games: Game[],
    now: Date = new Date(),
    limit = 6
): CalendarShowcaseEntry[] {
    if (limit <= 0 || games.length === 0) return [];
    const startOfToday = getStartOfTodayMs(now);

    const upcoming: CalendarShowcaseEntry[] = [];
    const past: CalendarShowcaseEntry[] = [];

    for (const game of games) {
        const date = parseReleaseDate(game.releaseDate);
        if (!date) continue;
        if (date.getTime() >= startOfToday) {
            upcoming.push({ game, date, isUpcoming: true });
        } else {
            past.push({ game, date, isUpcoming: false });
        }
    }

    upcoming.sort((a, b) => {
        const diff = a.date.getTime() - b.date.getTime();
        if (diff !== 0) return diff;
        return compareByCoverHighlightAndNewest(a.game, b.game);
    });

    past.sort((a, b) => {
        const diff = b.date.getTime() - a.date.getTime();
        if (diff !== 0) return diff;
        return compareByCoverHighlightAndNewest(a.game, b.game);
    });

    return [...upcoming, ...past].slice(0, limit);
}

/**
 * Selects highlighted catalog games prioritizing valid covers and newest releases.
 */
export function selectHighlightedGames(games: Game[], limit = 6): Game[] {
    if (limit <= 0 || games.length === 0) return [];
    return games
        .filter((g) => Boolean(g.isHighlighted))
        .sort(compareByCoverHighlightAndNewest)
        .slice(0, limit);
}

/**
 * Selects playable demo games prioritizing valid covers and newest releases.
 */
export function selectDemoGames(games: Game[], limit = 6): Game[] {
    if (limit <= 0 || games.length === 0) return [];
    return games
        .filter((g) => g.status === GameStatus.RELEASED_DEMO)
        .sort(compareByCoverHighlightAndNewest)
        .slice(0, limit);
}

/**
 * Computes the most popular genres across the catalog, ordered by game count descending.
 */
export function getTopGenres(games: Game[], limit = 5): Array<{ genre: string; count: number }> {
    if (limit <= 0 || games.length === 0) return [];
    const counts = new Map<string, number>();

    for (const game of games) {
        if (!Array.isArray(game.genre)) continue;
        const seenInGame = new Set<string>();
        for (const rawGenre of game.genre) {
            const trimmed = rawGenre.trim();
            if (!trimmed || seenInGame.has(trimmed)) continue;
            seenInGame.add(trimmed);
            counts.set(trimmed, (counts.get(trimmed) ?? 0) + 1);
        }
    }

    return Array.from(counts.entries())
        .map(([genre, count]) => ({ genre, count }))
        .sort((a, b) => {
            if (b.count !== a.count) return b.count - a.count;
            return a.genre.localeCompare(b.genre);
        })
        .slice(0, limit);
}

/**
 * Selects showcase games matching a specific genre, prioritizing covers, highlights, and newest releases.
 */
export function selectGenreGames(games: Game[], genre: string, limit = 6): Game[] {
    if (limit <= 0 || games.length === 0 || !genre) return [];
    return games
        .filter((g) => Array.isArray(g.genre) && g.genre.some((item) => item.trim() === genre))
        .sort(compareByCoverHighlightAndNewest)
        .slice(0, limit);
}

/**
 * Counts how many games have a scheduled release date from today onwards.
 */
export function getUpcomingReleasesCount(games: Game[], now: Date = new Date()): number {
    if (games.length === 0) return 0;
    const startOfToday = getStartOfTodayMs(now);
    let count = 0;

    for (const game of games) {
        const date = parseReleaseDate(game.releaseDate);
        if (date && date.getTime() >= startOfToday) {
            count++;
        }
    }

    return count;
}
