import { Game, JamGame, JamSettingRow } from '@/types';
import { parseMainRows, parseJamGamesRows, parseJamSettingsRows } from '@/shared/catalogParser';
import { measureSync, trace } from '@/spacetimedb/debug/sdbTrace';

// ─── Cache Configuration ──────────────────────────────────────────────────────

/** Fresh TTL: 1 hour (GitHub Pages CDN cache + periodic revalidation) */
export const CACHE_TTL_MS = 60 * 60 * 1000;

export const MAIN_CACHE_KEY = 'vj_snapshot_games_v2';
export const JAM_CACHE_KEY = 'vj_snapshot_jams_v2';

const BASE_PATH = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');
export const GAMES_SNAPSHOT_URL = `${BASE_PATH}/data/games.json`;
export const JAMS_SNAPSHOT_URL = `${BASE_PATH}/data/jams.json`;
export const CATALOG_META_SNAPSHOT_URL = `${BASE_PATH}/data/meta.json`;


export interface CacheEntry<T> {
    data: T;
    timestamp: number;
    version: string;
}

export type JamCache = {
    jamGames: JamGame[];
    jamSettings: JamSettingRow[];
};

const memoryStorageMap = new Map<string, string>();
const memoryStorageObj = {
    getItem: (k: string) => memoryStorageMap.get(k) || null,
    setItem: (k: string, v: string) => memoryStorageMap.set(k, v),
    removeItem: (k: string) => { memoryStorageMap.delete(k); },
    clear: () => memoryStorageMap.clear(),
    get length() { return memoryStorageMap.size; },
    key: (i: number) => Array.from(memoryStorageMap.keys())[i] || null,
};

function getStorage(): Storage | typeof memoryStorageObj {
    try {
        if (typeof localStorage !== 'undefined') {
            const testKey = '__vj_storage_test__';
            localStorage.setItem(testKey, '1');
            localStorage.removeItem(testKey);
            return localStorage;
        }
    } catch {}

    try {
        if (typeof sessionStorage !== 'undefined') {
            return sessionStorage;
        }
    } catch {}

    return memoryStorageObj;
}

export function readCache<T>(key: string, version: string): { data: T; isStale: boolean; timestamp: number } | null {
    try {
        const storage = getStorage();
        const raw = storage.getItem(key);
        if (!raw) return null;
        const entry: CacheEntry<T> = JSON.parse(raw);
        if (entry.version !== version) return null; // Version/sheet mismatch -> discard
        const isStale = Date.now() - entry.timestamp > CACHE_TTL_MS;
        return { data: entry.data, isStale, timestamp: entry.timestamp };
    } catch {
        return null;
    }
}

export function writeCache<T>(key: string, version: string, data: T): void {
    try {
        const storage = getStorage();
        const entry: CacheEntry<T> = { data, timestamp: Date.now(), version };
        storage.setItem(key, JSON.stringify(entry));
    } catch (e) {
        console.warn('[catalogService] Storage full or inaccessible:', e);
    }
}

export function clearCache(key?: string): void {
    cacheEpoch++;
    try {
        const storage = getStorage();
        if (key) {
            storage.removeItem(key);
        } else {
            const keysToRemove: string[] = [];
            for (let i = 0; i < storage.length; i++) {
                const k = storage.key(i);
                if (k && (k.startsWith('vj_') || k.startsWith('vj_cache_'))) {
                    keysToRemove.push(k);
                }
            }
            keysToRemove.forEach(k => storage.removeItem(k));
        }
    } catch {}
}


// ─── Revalidation & Edge Fallbacks ───────────────────────────────────────────

/**
 * Wraps fetch with an AbortController timeout so a slow/unresponsive CDN
 * never blocks the UI indefinitely. Defaults to 4 s, which is enough for
 * GitHub Pages under any realistic network condition.
 */
async function fetchWithTimeout(url: string, ms = 4000): Promise<Response> {
    const ctrl = new AbortController();
    const id = setTimeout(() => ctrl.abort(), ms);
    try {
        return await fetch(url, { signal: ctrl.signal });
    } finally {
        clearTimeout(id);
    }
}

const SPREADSHEET_ID = import.meta.env.VITE_SPREADSHEET_ID;
const SHEET_NAME = import.meta.env.VITE_SHEET_NAME;

const JAM_SPREADSHEET_ID = import.meta.env.VITE_GAMEJAMSHEET_ID;
const JAM_GAMES_SHEET = import.meta.env.VITE_GAMEJAMSHEET_NAME_GAMES;
const JAM_SETTINGS_SHEET = import.meta.env.VITE_GAMEJAMSHEET_NAME_SETTINGS;

let mainRevalidatingPromise: Promise<Game[]> | null = null;
let mainRevalidatingBypassPromise: Promise<Game[]> | null = null;
let jamRevalidatingPromise: Promise<JamCache> | null = null;
let jamRevalidatingBypassPromise: Promise<JamCache> | null = null;
let cacheEpoch = 0;

/**
 * Revalidates games from the static snapshot or falls back directly to Google Sheets CSV with lazy PapaParse.
 * When `bypassSnapshot` is true (e.g. SpacetimeDB `catalog_sync_meta` is newer than the last static build),
 * fetches directly from the controlled Google Sheets CSV (`gviz`) until GitHub Pages finishes rebuilding.
 */
export async function revalidateCatalogGames(options?: { bypassSnapshot?: boolean }): Promise<Game[]> {
    const bypass = Boolean(options?.bypassSnapshot);
    if (bypass) {
        if (mainRevalidatingBypassPromise) return mainRevalidatingBypassPromise;
    } else if (mainRevalidatingPromise) {
        return mainRevalidatingPromise;
    }

    const work = (async () => {
        try {
            // 1. First attempt: Revalidate from GitHub Pages CDN static snapshot (TTFB < 30ms, 0 429 errors)
            if (!bypass) {
                try {
                    const snapRes = await fetchWithTimeout(`${GAMES_SNAPSHOT_URL}?_t=${Date.now()}`);
                    if (snapRes.ok) {
                        const freshGames: Game[] = await snapRes.json();
                        if (Array.isArray(freshGames) && freshGames.length > 0) {
                            cacheEpoch++;
                            writeCache(MAIN_CACHE_KEY, SPREADSHEET_ID || 'v2', freshGames);
                            return freshGames;
                        }
                    }
                } catch {
                    // Static snapshot fetch failed; fall through to Google Sheets fallback
                }
            }

            // 2. Direct fallback to Google Sheets CSV with cache-buster
            if (!SPREADSHEET_ID || !SHEET_NAME) {
                return [];
            }

            const bucket = bypass ? Date.now() : Math.floor(Date.now() / (5 * 60 * 1000));
            const url = `https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(SHEET_NAME)}&_cb=${bucket}`;

            // Lazy dynamic import of PapaParse - not included in initial bundle!
            const papaModule = await import('papaparse');
            const Papa = papaModule.default || papaModule;

            trace('catalog:revalidate-games', { source: 'google-sheets' });

            return await new Promise<Game[]>((resolve) => {
                Papa.parse(url, {
                    download: true,
                    header: false,
                    skipEmptyLines: true,
                    complete: (results) => {
                        const parsed = measureSync(
                            'catalog:parse-games',
                            () => parseMainRows(results.data as string[][]),
                            (games) => ({ rows: results.data.length, games: games.length }),
                        );
                        if (parsed.length > 0) {
                            cacheEpoch++;
                            writeCache(MAIN_CACHE_KEY, SPREADSHEET_ID, parsed);
                        }
                        resolve(parsed);
                    },
                    error: () => resolve([]),
                });
            });
        } finally {
            if (bypass) {
                mainRevalidatingBypassPromise = null;
            } else {
                mainRevalidatingPromise = null;
            }
        }
    })();

    if (bypass) {
        mainRevalidatingBypassPromise = work;
    } else {
        mainRevalidatingPromise = work;
    }

    return work;
}

/**
 * Revalidates Game Jams data from GitHub Pages CDN snapshot or falls back to Google Sheets CSV.
 */
export async function revalidateJamData(options?: { bypassSnapshot?: boolean }): Promise<JamCache> {
    const bypass = Boolean(options?.bypassSnapshot);
    if (bypass) {
        if (jamRevalidatingBypassPromise) return jamRevalidatingBypassPromise;
    } else if (jamRevalidatingPromise) {
        return jamRevalidatingPromise;
    }

    const work = (async () => {
        try {
            // 1. First attempt: Revalidate from GitHub Pages CDN static snapshot (TTFB < 30ms)
            if (!bypass) {
                try {
                    const snapRes = await fetchWithTimeout(`${JAMS_SNAPSHOT_URL}?_t=${Date.now()}`);
                    if (snapRes.ok) {
                        const freshData = await snapRes.json();
                        if (freshData && Array.isArray(freshData.jamGames)) {
                            const payload: JamCache = {
                                jamGames: freshData.jamGames || [],
                                jamSettings: freshData.jamSettings || [],
                            };
                            cacheEpoch++;
                            writeCache(JAM_CACHE_KEY, JAM_SPREADSHEET_ID || 'v2', payload);
                            return payload;
                        }
                    }
                } catch {
                    // Snapshot fetch failed; fallback to Google Sheets
                }
            }

            if (!JAM_SPREADSHEET_ID || !JAM_GAMES_SHEET || !JAM_SETTINGS_SHEET) {
                return { jamGames: [], jamSettings: [] };
            }

            const bucket = options?.bypassSnapshot ? Date.now() : Math.floor(Date.now() / (5 * 60 * 1000));
            const gamesUrl = `https://docs.google.com/spreadsheets/d/${JAM_SPREADSHEET_ID}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(JAM_GAMES_SHEET)}&_cb=${bucket}`;
            const settingsUrl = `https://docs.google.com/spreadsheets/d/${JAM_SPREADSHEET_ID}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(JAM_SETTINGS_SHEET)}&_cb=${bucket}`;

            const papaModule = await import('papaparse');
            const Papa = papaModule.default || papaModule;

            trace('catalog:revalidate-jams', { source: 'google-sheets' });

            const [loadedJamGames, loadedSettings] = await Promise.all([
                new Promise<JamGame[]>((resolve) => {
                    Papa.parse(gamesUrl, {
                        download: true,
                        header: false,
                        skipEmptyLines: true,
                        complete: (results) => resolve(measureSync(
                            'catalog:parse-jam-games',
                            () => parseJamGamesRows(results.data as string[][]),
                            (games) => ({ rows: results.data.length, games: games.length }),
                        )),
                        error: () => resolve([]),
                    });
                }),
                new Promise<JamSettingRow[]>((resolve) => {
                    Papa.parse(settingsUrl, {
                        download: true,
                        header: true,
                        skipEmptyLines: true,
                        complete: (results) => resolve(measureSync(
                            'catalog:parse-jam-settings',
                            () => parseJamSettingsRows(results.data as Record<string, string>[]),
                            (settings) => ({ rows: results.data.length, settings: settings.length }),
                        )),
                        error: () => resolve([]),
                    });
                }),
            ]);

            const payload: JamCache = { jamGames: loadedJamGames, jamSettings: loadedSettings };
            if (loadedJamGames.length > 0 || loadedSettings.length > 0) {
                cacheEpoch++;
                writeCache(JAM_CACHE_KEY, JAM_SPREADSHEET_ID, payload);
            }
            return payload;

        } finally {
            if (bypass) {
                jamRevalidatingBypassPromise = null;
            } else {
                jamRevalidatingPromise = null;
            }
        }
    })();

    if (bypass) {
        jamRevalidatingBypassPromise = work;
    } else {
        jamRevalidatingPromise = work;
    }

    return work;
}

// ─── Public API: Instant Cold-Start + SWR ─────────────────────────────────────

/**
 * Returns games catalog instantaneously:
 * 1. From persistent local storage cache (~0ms)
 * 2. Or from pre-compiled snapshot `/data/games.json` (<50ms, no PapaParse)
 * 3. Triggers background revalidation if data is stale or snapshot was used.
 */
export async function getCatalogGames(
    onBackgroundUpdate?: (freshGames: Game[]) => void
): Promise<Game[]> {
    const version = SPREADSHEET_ID || 'v2';
    const cached = readCache<Game[]>(MAIN_CACHE_KEY, version);
    trace('catalog:get-games', {
        cacheHit: !!cached,
        stale: cached?.isStale ?? null,
        rows: cached?.data.length ?? 0,
    });

    if (cached && cached.data.length > 0) {
        if (cached.isStale && onBackgroundUpdate) {
            revalidateCatalogGames().then(onBackgroundUpdate).catch(console.error);
        }
        return cached.data;
    }

    // Cold start: Load static JSON snapshot generated during build
    try {
        const res = await fetchWithTimeout(GAMES_SNAPSHOT_URL);
        if (res.ok) {
            const initialGames: Game[] = await res.json();
            if (Array.isArray(initialGames) && initialGames.length > 0) {
                trace('catalog:snapshot-games', { source: GAMES_SNAPSHOT_URL, rows: initialGames.length });
                const writeEpoch = cacheEpoch;
                // Defer cache write so the UI paints before the blocking JSON.stringify + localStorage.setItem
                setTimeout(() => {
                    if (cacheEpoch === writeEpoch) {
                        writeCache(MAIN_CACHE_KEY, version, initialGames);
                    }
                }, 100);
                // Cold-start loads fresh build-time snapshot; avoid immediate PapaParse / Google Sheets download
                return initialGames;
            }
        }
    } catch (e) {
        console.warn('[catalogService] Fallback to live revalidation:', e);
    }

    // Direct fetch fallback if static snapshot is missing
    return revalidateCatalogGames();
}

/**
 * Returns Game Jams data instantaneously (Snapshot + SWR).
 */
export async function getJamCatalogData(
    onBackgroundUpdate?: (freshData: JamCache) => void
): Promise<JamCache> {
    const version = JAM_SPREADSHEET_ID || 'v2';
    const cached = readCache<JamCache>(JAM_CACHE_KEY, version);
    trace('catalog:get-jams', {
        cacheHit: !!cached,
        stale: cached?.isStale ?? null,
        games: cached?.data.jamGames?.length ?? 0,
        settings: cached?.data.jamSettings?.length ?? 0,
    });

    if (cached && (cached.data.jamGames?.length > 0 || cached.data.jamSettings?.length > 0)) {
        if (cached.isStale && onBackgroundUpdate) {
            revalidateJamData().then(onBackgroundUpdate).catch(console.error);
        }
        return cached.data;
    }

    // Cold start: Load static JSON snapshot generated during build
    try {
        const res = await fetchWithTimeout(JAMS_SNAPSHOT_URL);
        if (res.ok) {
            const initialJamData = await res.json();
            const payload: JamCache = {
                jamGames: initialJamData.jamGames || [],
                jamSettings: initialJamData.jamSettings || [],
            };
            if (payload.jamGames.length > 0 || payload.jamSettings.length > 0) {
                trace('catalog:snapshot-jams', {
                    source: JAMS_SNAPSHOT_URL,
                    games: payload.jamGames.length,
                    settings: payload.jamSettings.length,
                });
                const writeEpoch = cacheEpoch;
                setTimeout(() => {
                    if (cacheEpoch === writeEpoch) {
                        writeCache(JAM_CACHE_KEY, version, payload);
                    }
                }, 100);
                // Cold-start loads fresh build-time snapshot; avoid immediate PapaParse / Google Sheets download
                return payload;
            }
        }
    } catch (e) {
        console.warn('[catalogService] Fallback to live jam revalidation:', e);
    }

    return revalidateJamData();
}

/**
 * Compara la marca temporal de última publicación en Google Sheets (`catalog_sync_meta` desde SpacetimeDB)
 * contra el caché local del navegador y el snapshot estático `/data/meta.json`.
 * Si Google Sheets tiene cambios más recientes que el último build estático de GitHub Pages,
 * revalida de forma segura desde el CSV controlado de Google Sheets.
 */
export async function checkCatalogFreshness(meta: {
    mainSheetUpdatedAtMs: number;
    jamsSheetUpdatedAtMs: number;
}): Promise<{ mainGames?: Game[]; jamData?: JamCache }> {
    let staticGeneratedAtMs = 0;
    try {
        const res = await fetchWithTimeout(`${CATALOG_META_SNAPSHOT_URL}?_t=${Date.now()}`, 2500);
        if (res.ok) {
            const parsed = await res.json();
            staticGeneratedAtMs = Number(parsed?.generatedAtMs ?? 0);
        }
    } catch {
        /* meta.json opcional */
    }

    const out: { mainGames?: Game[]; jamData?: JamCache } = {};

    const mainCache = readCache<Game[]>(MAIN_CACHE_KEY, SPREADSHEET_ID || 'v2');
    const mainKnownTs = Math.max(mainCache?.timestamp ?? 0, staticGeneratedAtMs);
    if (meta.mainSheetUpdatedAtMs > 0 && meta.mainSheetUpdatedAtMs > mainKnownTs) {
        const fresh = await revalidateCatalogGames({ bypassSnapshot: true });
        if (fresh.length > 0) out.mainGames = fresh;
    }

    const jamCache = readCache<JamCache>(JAM_CACHE_KEY, JAM_SPREADSHEET_ID || 'v2');
    const jamKnownTs = Math.max(jamCache?.timestamp ?? 0, staticGeneratedAtMs);
    if (meta.jamsSheetUpdatedAtMs > 0 && meta.jamsSheetUpdatedAtMs > jamKnownTs) {
        const freshJams = await revalidateJamData({ bypassSnapshot: true });
        if (freshJams.jamGames.length > 0) out.jamData = freshJams;
    }

    return out;
}
