import { signal, computed } from '@preact/signals';
import { Game, JamGame, JamSettingRow } from '@/types';
import {
    getCatalogGames,
    getJamCatalogData,
    revalidateCatalogGames,
    revalidateJamData,
    clearCache,
    readCache,
    MAIN_CACHE_KEY,
} from '@/services/catalogService';
import {
    applyCatalogFilters,
    computeCatalogFacets,
    filterReducer,
    INITIAL_FILTER_STATE,
    type CatalogFacets,
    type FilterAction,
    type FilterState,
} from '@/features/catalog/hooks/useCatalogFilters';

// ─── Reactive Signals ────────────────────────────────────────────────────────

// Seed gamesSignal directly from localStorage cache once at boot to avoid
// double-parsing 400KB+ JSON and enable instant 0ms first render.
const _initialCachedGames: Game[] = (() => {
    try {
        const cached = readCache<Game[]>(MAIN_CACHE_KEY, import.meta.env.VITE_SPREADSHEET_ID || 'v2');
        return cached && cached.data.length > 0 ? cached.data : [];
    } catch {
        return [];
    }
})();

export const gamesSignal = signal<Game[]>(_initialCachedGames);
export const jamGamesSignal = signal<JamGame[]>([]);
export const jamSettingsSignal = signal<JamSettingRow[]>([]);

export const catalogLoadingSignal = signal<boolean>(_initialCachedGames.length === 0);
export const jamLoadingSignal = signal<boolean>(false);
export const isRefreshingSignal = signal<boolean>(false);
export const catalogErrorSignal = signal<string | null>(null);

export const lastRefreshedSignal = signal<number | null>(null);

/** Computed combination of catalog games and jam games */
export const allGamesSignal = computed<Game[]>(() => [
    ...gamesSignal.value,
    ...jamGamesSignal.value,
]);

// ─── Catalog Filter Signals (decoupled from <App> to avoid full-tree re-renders) ──

export const catalogFilterStateSignal = signal<FilterState>(INITIAL_FILTER_STATE);

export const catalogFacetsSignal = computed<CatalogFacets>(() =>
    computeCatalogFacets(gamesSignal.value)
);

export const filteredCatalogGamesSignal = computed<Game[]>(() =>
    applyCatalogFilters(gamesSignal.value, catalogFilterStateSignal.value)
);

export function dispatchCatalogFilter(action: FilterAction): void {
    catalogFilterStateSignal.value = filterReducer(catalogFilterStateSignal.peek(), action);
}

export function setCatalogSearch(value: string): void {
    if (catalogFilterStateSignal.peek().searchTerm === value) return;
    dispatchCatalogFilter({ type: 'SET_SEARCH', payload: value });
}

export function toggleCatalogFilter(category: string, value: string): void {
    dispatchCatalogFilter({ type: 'TOGGLE_FILTER', category, value });
}

export function clearCatalogFilterCategory(category: string): void {
    dispatchCatalogFilter({ type: 'CLEAR_CATEGORY', category });
}

export function clearAllCatalogFilters(): void {
    dispatchCatalogFilter({ type: 'CLEAR_ALL' });
}

export function setCatalogYearRange(range: { min: number; max: number }): void {
    dispatchCatalogFilter({ type: 'SET_YEAR_RANGE', range });
}

// ─── Actions ─────────────────────────────────────────────────────────────────

let initialGamesPromise: Promise<Game[]> | null = null;
let initialJamPromise: Promise<{ jamGames: JamGame[]; jamSettings: JamSettingRow[] }> | null = null;

/**
 * Loads main games catalog (Cold start <100ms via static snapshot or 0ms from localStorage)
 */
export async function loadCatalogGames(force = false): Promise<Game[]> {
    if (initialGamesPromise && !force) return initialGamesPromise;

    catalogLoadingSignal.value = gamesSignal.value.length === 0;

    initialGamesPromise = getCatalogGames((freshGames) => {
        if (freshGames && freshGames.length > 0) {
            gamesSignal.value = freshGames;
            catalogLoadingSignal.value = false;
            catalogErrorSignal.value = null;
            lastRefreshedSignal.value = Date.now();
        }
    }).then((games) => {
        if (games && games.length > 0) {
            gamesSignal.value = games;
            catalogErrorSignal.value = null;
        } else {
            // Allow retry on subsequent calls if empty due to transient network error
            initialGamesPromise = null;
        }
        catalogLoadingSignal.value = false;
        return games;
    }).catch((err) => {
        initialGamesPromise = null;
        catalogErrorSignal.value = 'Ha habido un error al cargar la lista de juegos';
        catalogLoadingSignal.value = false;
        console.error('[catalogSignals] Error loading games:', err);
        return [];
    });

    return initialGamesPromise;
}

/**
 * Lazy loads Game Jams catalog only when requested (e.g. on /jams or when slug not found)
 */
export async function loadJamCatalogData(force = false): Promise<{ jamGames: JamGame[]; jamSettings: JamSettingRow[] }> {
    if (initialJamPromise && !force) return initialJamPromise;

    jamLoadingSignal.value = jamGamesSignal.value.length === 0;

    initialJamPromise = getJamCatalogData((freshData) => {
        if (freshData) {
            jamGamesSignal.value = freshData.jamGames || [];
            jamSettingsSignal.value = freshData.jamSettings || [];
            jamLoadingSignal.value = false;
        }
    }).then((data) => {
        if (data && (data.jamGames?.length > 0 || data.jamSettings?.length > 0)) {
            jamGamesSignal.value = data.jamGames || [];
            jamSettingsSignal.value = data.jamSettings || [];
        } else {
            initialJamPromise = null;
        }
        jamLoadingSignal.value = false;
        return data;
    }).catch((err) => {
        initialJamPromise = null;
        jamLoadingSignal.value = false;
        console.error('[catalogSignals] Error loading jams:', err);
        return { jamGames: [], jamSettings: [] };
    });

    return initialJamPromise;
}

/**
 * Manual or periodic refresh
 */
export async function refreshAllCatalog(force = false): Promise<void> {
    isRefreshingSignal.value = true;
    if (force) {
        clearCache();
        initialGamesPromise = null;
        initialJamPromise = null;
    }

    try {
        const [freshGames, freshJams] = await Promise.all([
            revalidateCatalogGames(),
            revalidateJamData(),
        ]);
        if (freshGames && freshGames.length > 0) {
            gamesSignal.value = freshGames;
            catalogErrorSignal.value = null;
        }
        if (freshJams && (freshJams.jamGames.length > 0 || freshJams.jamSettings.length > 0)) {
            jamGamesSignal.value = freshJams.jamGames || [];
            jamSettingsSignal.value = freshJams.jamSettings || [];
        }
        lastRefreshedSignal.value = Date.now();
    } catch (err) {
        console.error('[catalogSignals] Error refreshing catalog:', err);
    } finally {
        isRefreshingSignal.value = false;
    }
}
