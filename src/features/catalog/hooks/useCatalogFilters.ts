import { useCallback, useReducer, useMemo } from 'preact/hooks';
import { Game } from '@/types';
import { buildGameSearchIndex, IndexedGame, searchIndexedGames } from '@/utils';

// ─── Shared Lazy Search Index (WeakMap by games array reference) ─────────────

const sharedSearchIndexCache = new WeakMap<Game[], IndexedGame[]>();

/**
 * Returns a cached search index for a given `games` array reference,
 * building it lazily on first actual search so cold boot and idle catalog
 * renders pay zero indexing cost.
 */
export function getSharedGameSearchIndex(games: Game[]): IndexedGame[] {
    let cached = sharedSearchIndexCache.get(games);
    if (!cached) {
        cached = buildGameSearchIndex(games);
        sharedSearchIndexCache.set(games, cached);
    }
    return cached;
}

// ─── Types ─────────────────────────────────────────────────────────────────

export interface FilterState {
    searchTerm: string;
    activeFilters: Record<string, string[]>;
    yearRange: { min: number; max: number } | null;
    isYearFilterManuallySet: boolean;
}

export type FilterAction =
    | { type: 'SET_SEARCH'; payload: string }
    | { type: 'TOGGLE_FILTER'; category: string; value: string }
    | { type: 'CLEAR_CATEGORY'; category: string }
    | { type: 'CLEAR_ALL' }
    | { type: 'SET_YEAR_RANGE'; range: { min: number; max: number } };

// ─── Reducer ────────────────────────────────────────────────────────────────

const INITIAL_FILTERS: Record<string, string[]> = {
    status: [], genre: [], platform: [], stores: [], origin: [], highlighted: [],
};

export const INITIAL_FILTER_STATE: FilterState = {
    searchTerm: '',
    activeFilters: INITIAL_FILTERS,
    yearRange: null,
    isYearFilterManuallySet: false,
};

export function filterReducer(state: FilterState, action: FilterAction): FilterState {
    switch (action.type) {
        case 'SET_SEARCH':
            return { ...state, searchTerm: action.payload };

        case 'TOGGLE_FILTER': {
            const current = state.activeFilters[action.category] ?? [];
            const next = current.includes(action.value)
                ? current.filter(v => v !== action.value)
                : [...current, action.value];
            return { ...state, activeFilters: { ...state.activeFilters, [action.category]: next } };
        }

        case 'CLEAR_CATEGORY':
            return { ...state, activeFilters: { ...state.activeFilters, [action.category]: [] } };

        case 'CLEAR_ALL':
            return {
                ...state,
                searchTerm: '',
                activeFilters: { ...INITIAL_FILTERS },
                yearRange: null,
                isYearFilterManuallySet: false,
            };

        case 'SET_YEAR_RANGE':
            return { ...state, yearRange: action.range, isYearFilterManuallySet: true };

        default:
            return state;
    }
}

// ─── Pure filtering & facet logic ────────────────────────────────────────────

export interface CatalogFacets {
    allGenres: string[];
    allPlatforms: string[];
    allStores: string[];
    allOrigins: string[];
    minYear: number;
    maxYear: number;
}

export function computeCatalogFacets(games: Game[]): CatalogFacets {
    const currentYear = new Date().getFullYear();
    if (games.length === 0) {
        return {
            allGenres: [],
            allPlatforms: [],
            allStores: [],
            allOrigins: [],
            minYear: 1980,
            maxYear: currentYear,
        };
    }
    const genresSet = new Set<string>();
    const platformsSet = new Set<string>();
    const storesSet = new Set<string>();
    const originsSet = new Set<string>();
    let minY = Infinity;
    let maxY = -Infinity;

    for (const g of games) {
        for (const item of g.genre) genresSet.add(item);
        for (const item of g.platform) platformsSet.add(item);
        for (const st of g.stores) storesSet.add(st.name);
        if (g.origin) originsSet.add(g.origin);
        const m = g.releaseDate.match(/\b\d{4}\b/);
        if (m) {
            const y = parseInt(m[0], 10);
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
        }
    }

    return {
        allGenres: Array.from(genresSet).sort(),
        allPlatforms: Array.from(platformsSet).sort(),
        allStores: Array.from(storesSet).sort(),
        allOrigins: Array.from(originsSet).sort(),
        minYear: minY !== Infinity ? minY : 1980,
        maxYear: maxY !== -Infinity ? Math.max(maxY, currentYear) : currentYear,
    };
}

export function applyCatalogFilters(games: Game[], state: FilterState): Game[] {
    const { searchTerm, activeFilters, yearRange, isYearFilterManuallySet } = state;
    const trimmedSearch = searchTerm.trim();
    const hasSearch = trimmedSearch !== '';
    const statusSet = activeFilters.status.length > 0 ? new Set(activeFilters.status) : null;
    const genreSet = activeFilters.genre.length > 0 ? new Set(activeFilters.genre) : null;
    const platformSet = activeFilters.platform.length > 0 ? new Set(activeFilters.platform) : null;
    const storeSet = activeFilters.stores.length > 0 ? new Set(activeFilters.stores) : null;
    const originSet = activeFilters.origin.length > 0 ? new Set(activeFilters.origin) : null;
    const requireHighlighted = activeFilters.highlighted.length > 0;
    const highlightedTrue = requireHighlighted && activeFilters.highlighted.includes('true');
    const filterByYear = isYearFilterManuallySet && yearRange !== null;

    // Fast path: no active filters at all
    if (
        !hasSearch &&
        !statusSet &&
        !genreSet &&
        !platformSet &&
        !storeSet &&
        !originSet &&
        !requireHighlighted &&
        !filterByYear
    ) {
        return games;
    }

    // Build/reuse search index lazily ONLY when the user actually searches
    const candidateGames = hasSearch
        ? searchIndexedGames(getSharedGameSearchIndex(games), trimmedSearch, {
              includeDescription: true,
              allowFuzzy: true,
          }).map((m) => m.game)
        : games;

    if (
        !statusSet &&
        !genreSet &&
        !platformSet &&
        !storeSet &&
        !originSet &&
        !requireHighlighted &&
        !filterByYear
    ) {
        return candidateGames;
    }

    return candidateGames.filter((game: Game) => {
        if (statusSet && !statusSet.has(game.status)) return false;
        if (genreSet && !game.genre.some((g: string) => genreSet.has(g))) return false;
        if (platformSet && !game.platform.some((p: string) => platformSet.has(p))) return false;
        if (storeSet && !game.stores.some((st: any) => storeSet.has(st.name))) return false;
        if (originSet && (!game.origin || !originSet.has(game.origin))) return false;
        if (requireHighlighted && !(highlightedTrue && !!game.isHighlighted)) return false;

        if (filterByYear) {
            const releaseYearMatch = game.releaseDate.match(/\b\d{4}\b/);
            const releaseYear = releaseYearMatch ? parseInt(releaseYearMatch[0], 10) : null;
            if (releaseYear === null || releaseYear < yearRange.min || releaseYear > yearRange.max) {
                return false;
            }
        }

        return true;
    });
}

// ─── Hook ────────────────────────────────────────────────────────────────────

export interface CatalogFiltersResult {
    filteredGames: Game[];
    state: FilterState;
    dispatch: (action: FilterAction) => void;
    // Derived catalog-page props
    allGenres: string[];
    allPlatforms: string[];
    allStores: string[];
    allOrigins: string[];
    minYear: number;
    maxYear: number;
    // Convenience handlers (stable references via dispatch)
    handleSearchChange: (value: string) => void;
    handleFilterChange: (category: string, value: string) => void;
    handleClearCategory: (category: string) => void;
    handleClearAll: () => void;
    handleYearRangeChange: (range: { min: number; max: number }) => void;
}

export function useCatalogFilters(games: Game[]): CatalogFiltersResult {
    const [state, dispatch] = useReducer(filterReducer, INITIAL_FILTER_STATE);

    const filteredGames = useMemo(
        () => applyCatalogFilters(games, state),
        [games, state]
    );

    const { allGenres, allPlatforms, allStores, allOrigins, minYear, maxYear } = useMemo(
        () => computeCatalogFacets(games),
        [games]
    );

    // Stable handler references (dispatch identity is stable)
    const handleSearchChange = useCallback((value: string) => dispatch({ type: 'SET_SEARCH', payload: value }), []);
    const handleFilterChange = useCallback((category: string, value: string) => dispatch({ type: 'TOGGLE_FILTER', category, value }), []);
    const handleClearCategory = useCallback((category: string) => dispatch({ type: 'CLEAR_CATEGORY', category }), []);
    const handleClearAll = useCallback(() => dispatch({ type: 'CLEAR_ALL' }), []);
    const handleYearRangeChange = useCallback((range: { min: number; max: number }) => dispatch({ type: 'SET_YEAR_RANGE', range }), []);

    return {
        filteredGames,
        state,
        dispatch,
        allGenres,
        allPlatforms,
        allStores,
        allOrigins,
        minYear,
        maxYear,
        handleSearchChange,
        handleFilterChange,
        handleClearCategory,
        handleClearAll,
        handleYearRangeChange,
    };
}
