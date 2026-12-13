import type { Game } from '@/types';

// ─── Normalization ───────────────────────────────────────────────────────────

const COMBINING_MARKS_RE = /[\u0300-\u036f]/g;
const NON_ALNUM_RE = /[^a-z0-9\s]/g;
const NON_ALNUM_COMPACT_RE = /[^a-z0-9]/g;
const MULTI_SPACE_RE = /\s+/g;

/**
 * Normalizes text for accent-, case-, and punctuation-insensitive search.
 * Example: "Corazón de León: Edición-2!" -> "corazon de leon edicion 2"
 */
export function normalizeSearchText(text: string | undefined | null): string {
    if (!text) return '';
    return text
        .normalize('NFD')
        .replace(COMBINING_MARKS_RE, '')
        .toLowerCase()
        .replace(NON_ALNUM_RE, ' ')
        .replace(MULTI_SPACE_RE, ' ')
        .trim();
}

/**
 * Strips accents, case, punctuation, and spaces for compound word matching.
 * Example: "Spider-Man: Miles" -> "spidermanmiles"
 */
export function normalizeCompact(text: string | undefined | null): string {
    if (!text) return '';
    return text
        .normalize('NFD')
        .replace(COMBINING_MARKS_RE, '')
        .toLowerCase()
        .replace(NON_ALNUM_COMPACT_RE, '');
}

/**
 * Splits normalized search text into unique non-empty tokens.
 */
export function tokenizeSearchText(text: string | undefined | null): string[] {
    const normalized = normalizeSearchText(text);
    if (!normalized) return [];
    return normalized.split(' ').filter(Boolean);
}

/**
 * Normalizes the first character of a string for alphabetical grouping (A-Z / #).
 */
export function normalizeFirstAlphaChar(text: string | undefined | null): string {
    const trimmed = (text || '').trim();
    if (!trimmed) return '';
    return trimmed[0].normalize('NFD').replace(COMBINING_MARKS_RE, '').toUpperCase();
}

function getAcronym(words: string[]): string {
    if (words.length < 2) return '';
    return words.map((w) => w[0]).join('');
}

// ─── Bounded Damerau-Levenshtein (Typo tolerance) ────────────────────────────

/**
 * Optimal string alignment distance (Damerau-Levenshtein with adjacent transpositions)
 * bounded by `maxDist`. Returns `maxDist + 1` as soon as distance is guaranteed to exceed `maxDist`.
 */
export function damerauLevenshtein(a: string, b: string, maxDist: number): number {
    const lenA = a.length;
    const lenB = b.length;

    if (a === b) return 0;
    if (Math.abs(lenA - lenB) > maxDist) return maxDist + 1;
    if (lenA === 0) return lenB <= maxDist ? lenB : maxDist + 1;
    if (lenB === 0) return lenA <= maxDist ? lenA : maxDist + 1;

    let prevPrev = new Array<number>(lenB + 1);
    let prev = new Array<number>(lenB + 1);
    let curr = new Array<number>(lenB + 1);

    for (let j = 0; j <= lenB; j++) {
        prev[j] = j;
    }

    for (let i = 1; i <= lenA; i++) {
        curr[0] = i;
        let rowMin = curr[0];
        const charA = a[i - 1];

        for (let j = 1; j <= lenB; j++) {
            const charB = b[j - 1];
            const cost = charA === charB ? 0 : 1;

            let val = Math.min(
                prev[j] + 1,      // deletion
                curr[j - 1] + 1,  // insertion
                prev[j - 1] + cost // substitution
            );

            if (i > 1 && j > 1 && charA === b[j - 2] && a[i - 2] === charB) {
                val = Math.min(val, prevPrev[j - 2] + 1); // transposition
            }

            curr[j] = val;
            if (val < rowMin) rowMin = val;
        }

        if (rowMin > maxDist) return maxDist + 1;

        const tmp = prevPrev;
        prevPrev = prev;
        prev = curr;
        curr = tmp;
    }

    return prev[lenB];
}

// ─── Game Search Index & Scoring ─────────────────────────────────────────────

export type SearchMatchField =
    | 'title'
    | 'developer'
    | 'genre'
    | 'engine'
    | 'publisher'
    | 'description'
    | 'fuzzy';

export interface IndexedGame {
    game: Game;
    titleNorm: string;
    titleCompact: string;
    titleWords: string[];
    titleAcronym: string;
    developers: { raw: string; norm: string; compact: string; words: string[] }[];
    publishers: { raw: string; norm: string }[];
    genres: { raw: string; norm: string; words: string[] }[];
    engineRaw: string;
    engineNorm: string;
    pitchNorm: string;
    descriptionNorm: string;
    combinedCoreNorm: string;
    combinedAllNorm: string;
}

export interface GameSearchMatch {
    game: Game;
    score: number;
    matchField: SearchMatchField;
    matchLabel?: string;
    isFuzzy: boolean;
}

export function buildGameSearchIndex(games: Game[]): IndexedGame[] {
    return games.map((game) => {
        const titleNorm = normalizeSearchText(game.title);
        const titleCompact = normalizeCompact(game.title);
        const titleWords = titleNorm ? titleNorm.split(' ') : [];
        const titleAcronym = getAcronym(titleWords);

        const developers = (game.developers || []).filter(Boolean).map((raw) => {
            const norm = normalizeSearchText(raw);
            return {
                raw,
                norm,
                compact: normalizeCompact(raw),
                words: norm ? norm.split(' ') : [],
            };
        });

        const publishers = (game.publishers || []).filter(Boolean).map((raw) => ({
            raw,
            norm: normalizeSearchText(raw),
        }));

        const genres = (game.genre || []).filter(Boolean).map((raw) => {
            const norm = normalizeSearchText(raw);
            return {
                raw,
                norm,
                words: norm ? norm.split(' ') : [],
            };
        });

        const engineRaw = game.engine || '';
        const engineNorm = normalizeSearchText(engineRaw);
        const pitchNorm = normalizeSearchText(game.pitch);
        const descriptionNorm = normalizeSearchText(game.description);

        const combinedCoreNorm = [
            titleNorm,
            ...developers.map((d) => d.norm),
            ...genres.map((g) => g.norm),
            engineNorm,
            ...publishers.map((p) => p.norm),
        ]
            .filter(Boolean)
            .join(' ');

        const combinedAllNorm = [combinedCoreNorm, pitchNorm, descriptionNorm]
            .filter(Boolean)
            .join(' ');

        return {
            game,
            titleNorm,
            titleCompact,
            titleWords,
            titleAcronym,
            developers,
            publishers,
            genres,
            engineRaw,
            engineNorm,
            pitchNorm,
            descriptionNorm,
            combinedCoreNorm,
            combinedAllNorm,
        };
    });
}

function bestWordFuzzyDistance(token: string, words: string[], maxDist: number): number {
    let best = maxDist + 1;
    for (let i = 0; i < words.length; i++) {
        const word = words[i];
        if (!word) continue;

        // Also compare against word prefix of similar length so partial typed words can fuzzy-match
        const candidate = word.length > token.length + maxDist
            ? word.slice(0, token.length)
            : word;
        const dist = damerauLevenshtein(token, candidate, maxDist);
        if (dist < best) {
            best = dist;
            if (best === 0) return 0;
        }
    }
    return best;
}

export interface SearchGamesOptions {
    limit?: number;
    includeDescription?: boolean;
    allowFuzzy?: boolean;
}

export function scoreGameMatch(
    entry: IndexedGame,
    queryNorm: string,
    queryCompact: string,
    queryTokens: string[],
    options: Pick<SearchGamesOptions, 'includeDescription' | 'allowFuzzy'> = {}
): GameSearchMatch | null {
    if (!queryNorm) return null;

    const { includeDescription = true, allowFuzzy = true } = options;

    // 1. Direct title matches (highest priority)
    if (entry.titleNorm === queryNorm || (queryCompact.length >= 2 && entry.titleCompact === queryCompact)) {
        return { game: entry.game, score: 1000, matchField: 'title', isFuzzy: false };
    }

    if (entry.titleNorm.startsWith(queryNorm) || (queryCompact.length >= 2 && entry.titleCompact.startsWith(queryCompact))) {
        return { game: entry.game, score: 860, matchField: 'title', isFuzzy: false };
    }

    if (entry.titleWords.some((word) => word.startsWith(queryNorm))) {
        return { game: entry.game, score: 740, matchField: 'title', isFuzzy: false };
    }

    if (entry.titleNorm.includes(queryNorm) || (queryCompact.length >= 3 && entry.titleCompact.includes(queryCompact))) {
        return { game: entry.game, score: 640, matchField: 'title', isFuzzy: false };
    }

    // 2. Multi-token all-in-title match (words in any order)
    if (queryTokens.length > 1 && queryTokens.every((t) => entry.titleNorm.includes(t))) {
        const prefixBonus = queryTokens.every((t) => entry.titleWords.some((w) => w.startsWith(t))) ? 50 : 0;
        return { game: entry.game, score: 580 + prefixBonus, matchField: 'title', isFuzzy: false };
    }

    // 3. Developer match
    for (const dev of entry.developers) {
        if (dev.norm === queryNorm || (queryCompact.length >= 2 && dev.compact === queryCompact)) {
            return { game: entry.game, score: 560, matchField: 'developer', matchLabel: dev.raw, isFuzzy: false };
        }
        if (dev.norm.startsWith(queryNorm) || dev.words.some((w) => w.startsWith(queryNorm))) {
            return { game: entry.game, score: 510, matchField: 'developer', matchLabel: dev.raw, isFuzzy: false };
        }
        if (dev.norm.includes(queryNorm) || (queryCompact.length >= 3 && dev.compact.includes(queryCompact))) {
            return { game: entry.game, score: 460, matchField: 'developer', matchLabel: dev.raw, isFuzzy: false };
        }
    }

    // 4. Multi-token across core metadata (e.g. "terror caracas" or "godot plataformas")
    if (queryTokens.length > 1 && queryTokens.every((t) => entry.combinedCoreNorm.includes(t))) {
        return { game: entry.game, score: 440, matchField: 'title', isFuzzy: false };
    }

    // 5. Genre match
    for (const genre of entry.genres) {
        if (genre.norm === queryNorm || genre.norm.startsWith(queryNorm)) {
            return { game: entry.game, score: 420, matchField: 'genre', matchLabel: genre.raw, isFuzzy: false };
        }
        if (genre.norm.includes(queryNorm)) {
            return { game: entry.game, score: 370, matchField: 'genre', matchLabel: genre.raw, isFuzzy: false };
        }
    }

    // 6. Engine match
    if (entry.engineNorm) {
        if (entry.engineNorm === queryNorm || entry.engineNorm.startsWith(queryNorm)) {
            return { game: entry.game, score: 380, matchField: 'engine', matchLabel: entry.engineRaw, isFuzzy: false };
        }
        if (entry.engineNorm.includes(queryNorm)) {
            return { game: entry.game, score: 330, matchField: 'engine', matchLabel: entry.engineRaw, isFuzzy: false };
        }
    }

    // 7. Acronym match (e.g. "vj" -> "Venezuela Juega")
    if (queryCompact.length >= 2 && queryCompact.length <= 6 && entry.titleAcronym && entry.titleAcronym.startsWith(queryCompact)) {
        return { game: entry.game, score: 340, matchField: 'title', isFuzzy: false };
    }

    // 8. Publisher match
    for (const pub of entry.publishers) {
        if (pub.norm.includes(queryNorm)) {
            return { game: entry.game, score: 300, matchField: 'publisher', matchLabel: pub.raw, isFuzzy: false };
        }
    }

    // 9. Pitch & Description match
    if (includeDescription) {
        if (entry.pitchNorm && queryTokens.every((t) => entry.pitchNorm.includes(t))) {
            return { game: entry.game, score: 220, matchField: 'description', isFuzzy: false };
        }
        if (entry.descriptionNorm && queryTokens.every((t) => entry.descriptionNorm.includes(t))) {
            return { game: entry.game, score: 160, matchField: 'description', isFuzzy: false };
        }
        if (queryTokens.length > 1 && queryTokens.every((t) => entry.combinedAllNorm.includes(t))) {
            return { game: entry.game, score: 140, matchField: 'description', isFuzzy: false };
        }
    }

    // 10. Fuzzy typo-tolerant match (only for meaningful queries >= 4 chars)
    if (allowFuzzy && queryCompact.length >= 4) {
        const fuzzyTokens = queryTokens.filter((t) => t.length >= 3);
        if (fuzzyTokens.length > 0) {
            const devWords = entry.developers.flatMap((d) => d.words);
            const genreWords = entry.genres.flatMap((g) => g.words);
            const candidateWords = [...entry.titleWords, ...devWords, ...genreWords];

            let totalDist = 0;
            let matchedAll = true;
            let matchedTitle = false;

            for (const token of fuzzyTokens) {
                const maxDist = token.length >= 7 ? 2 : 1;
                const titleDist = bestWordFuzzyDistance(token, entry.titleWords, maxDist);
                if (titleDist <= maxDist) {
                    totalDist += titleDist;
                    matchedTitle = true;
                    continue;
                }
                const anyDist = bestWordFuzzyDistance(token, candidateWords, maxDist);
                if (anyDist <= maxDist) {
                    totalDist += anyDist;
                } else {
                    matchedAll = false;
                    break;
                }
            }

            if (matchedAll) {
                const base = matchedTitle ? 250 : 190;
                return {
                    game: entry.game,
                    score: Math.max(80, base - totalDist * 40),
                    matchField: 'fuzzy',
                    isFuzzy: true,
                };
            }
        }

        // Also check compact title fuzzy match for missing spaces (e.g. "venezuelajueg" -> "venezuelajuega")
        if (entry.titleCompact.length >= 4) {
            const maxDist = queryCompact.length >= 8 ? 2 : 1;
            const target = entry.titleCompact.length > queryCompact.length + maxDist
                ? entry.titleCompact.slice(0, queryCompact.length)
                : entry.titleCompact;
            const dist = damerauLevenshtein(queryCompact, target, maxDist);
            if (dist <= maxDist) {
                return {
                    game: entry.game,
                    score: Math.max(90, 230 - dist * 45),
                    matchField: 'fuzzy',
                    isFuzzy: true,
                };
            }
        }
    }

    return null;
}

export function searchIndexedGames(
    index: IndexedGame[],
    query: string,
    options: SearchGamesOptions = {}
): GameSearchMatch[] {
    const queryNorm = normalizeSearchText(query);
    if (!queryNorm) return [];

    const queryCompact = normalizeCompact(query);
    const queryTokens = queryNorm.split(' ').filter(Boolean);

    const matches: GameSearchMatch[] = [];
    for (let i = 0; i < index.length; i++) {
        const match = scoreGameMatch(index[i], queryNorm, queryCompact, queryTokens, options);
        if (match) {
            matches.push(match);
        }
    }

    matches.sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        if (a.isFuzzy !== b.isFuzzy) return a.isFuzzy ? 1 : -1;
        return a.game.title.localeCompare(b.game.title, 'es');
    });

    if (options.limit && options.limit > 0) {
        return matches.slice(0, options.limit);
    }

    return matches;
}

// ─── Accent- & Punctuation-Insensitive Highlighting ──────────────────────────

export interface HighlightSegment {
    text: string;
    highlighted: boolean;
}

/**
 * Splits `text` into highlighted and plain segments matching `query`
 * regardless of accents, case, or punctuation.
 * Example: getHighlightSegments("Corazón de León", "corazon") highlights "Corazón".
 */
export function getHighlightSegments(text: string, query: string): HighlightSegment[] {
    if (!text) return [];
    const tokens = tokenizeSearchText(query).filter((t) => t.length >= 2);
    const queryCompact = normalizeCompact(query);

    if (tokens.length === 0 && queryCompact.length < 2) {
        return [{ text, highlighted: false }];
    }

    // Map normalized characters back to original string indices
    const normChars: string[] = [];
    const normToOrig: number[] = [];
    const compactChars: string[] = [];
    const compactToOrig: number[] = [];

    for (let i = 0; i < text.length; i++) {
        const base = text[i].normalize('NFD').replace(COMBINING_MARKS_RE, '').toLowerCase();
        for (let k = 0; k < base.length; k++) {
            const ch = base[k];
            if (/[a-z0-9]/.test(ch)) {
                normChars.push(ch);
                normToOrig.push(i);
                compactChars.push(ch);
                compactToOrig.push(i);
            } else {
                normChars.push(' ');
                normToOrig.push(i);
            }
        }
    }

    const normStr = normChars.join('');
    const compactStr = compactChars.join('');
    const mask = new Array<boolean>(text.length).fill(false);

    // Match each normalized token in normStr
    for (const token of tokens) {
        let startIdx = 0;
        while (startIdx < normStr.length) {
            const found = normStr.indexOf(token, startIdx);
            if (found === -1) break;
            for (let j = found; j < found + token.length; j++) {
                mask[normToOrig[j]] = true;
            }
            startIdx = found + token.length;
        }
    }

    // Fallback: compact match (e.g. "spiderman" -> "Spider-Man")
    if (queryCompact.length >= 3 && !mask.some(Boolean)) {
        const found = compactStr.indexOf(queryCompact);
        if (found !== -1) {
            const firstOrig = compactToOrig[found];
            const lastOrig = compactToOrig[found + queryCompact.length - 1];
            for (let i = firstOrig; i <= lastOrig; i++) {
                mask[i] = true;
            }
        }
    }

    if (!mask.some(Boolean)) {
        return [{ text, highlighted: false }];
    }

    const segments: HighlightSegment[] = [];
    let currentHighlight = mask[0];
    let buffer = text[0];

    for (let i = 1; i < text.length; i++) {
        if (mask[i] === currentHighlight) {
            buffer += text[i];
        } else {
            segments.push({ text: buffer, highlighted: currentHighlight });
            currentHighlight = mask[i];
            buffer = text[i];
        }
    }
    segments.push({ text: buffer, highlighted: currentHighlight });

    return segments;
}

// ─── Recent Searches Persistence ─────────────────────────────────────────────

export const DEFAULT_RECENT_SEARCHES_KEY = 'vj:catalog:recent-searches';
const MAX_RECENT_SEARCHES = 6;

export function loadRecentSearches(storageKey = DEFAULT_RECENT_SEARCHES_KEY): string[] {
    if (typeof window === 'undefined') return [];
    try {
        const raw = window.localStorage.getItem(storageKey);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed
            .filter((item): item is string => typeof item === 'string' && item.trim().length >= 2)
            .slice(0, MAX_RECENT_SEARCHES);
    } catch {
        return [];
    }
}

export function saveRecentSearch(term: string, storageKey = DEFAULT_RECENT_SEARCHES_KEY): string[] {
    const trimmed = term.trim();
    if (trimmed.length < 2) return loadRecentSearches(storageKey);

    const normalizedTarget = normalizeSearchText(trimmed);
    const current = loadRecentSearches(storageKey);
    const next = [
        trimmed,
        ...current.filter((item) => normalizeSearchText(item) !== normalizedTarget),
    ].slice(0, MAX_RECENT_SEARCHES);

    if (typeof window !== 'undefined') {
        try {
            window.localStorage.setItem(storageKey, JSON.stringify(next));
        } catch {
            // Ignore quota / privacy mode errors
        }
    }
    return next;
}

export function removeRecentSearch(term: string, storageKey = DEFAULT_RECENT_SEARCHES_KEY): string[] {
    const normalizedTarget = normalizeSearchText(term);
    const next = loadRecentSearches(storageKey).filter(
        (item) => normalizeSearchText(item) !== normalizedTarget
    );

    if (typeof window !== 'undefined') {
        try {
            window.localStorage.setItem(storageKey, JSON.stringify(next));
        } catch {
            // Ignore storage errors
        }
    }
    return next;
}

export function clearRecentSearches(storageKey = DEFAULT_RECENT_SEARCHES_KEY): string[] {
    if (typeof window !== 'undefined') {
        try {
            window.localStorage.removeItem(storageKey);
        } catch {
            // Ignore storage errors
        }
    }
    return [];
}
