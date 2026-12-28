import {
    deserializeJamSummaryFromCache,
    serializeJamSummaryForCache,
    type CachedJamSummaryRecord,
} from './jamMapper';
import type { JamEvent } from './types';

export const JAM_SUMMARIES_CACHE_KEY = 'vj_jam_summaries_cache_v1';
/** Soft TTL for SWR hydration: 24 hours. Live SpacetimeDB always overrides on connect. */
export const JAM_SUMMARIES_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

interface JamSummariesCachePayload {
    version: string;
    timestamp: number;
    items: CachedJamSummaryRecord[];
}

/** Almacén ligero en memoria para selectores síncronos puros (ej. Wrap 2026). */
let latestLiveJamSummaries: JamEvent[] = [];

export function getLatestLiveJamSummaries(): JamEvent[] {
    return latestLiveJamSummaries;
}

export function setLatestLiveJamSummaries(jams: readonly JamEvent[]): void {
    latestLiveJamSummaries = [...jams];
}

/**
 * Lee el snapshot cacheado de resúmenes de Game Jams para hidratación SWR en 0ms.
 * Devuelve `null` si no existe, expiró, está corrupto o corresponde a otro módulo.
 */
export function readCachedJamSummaries(
    moduleName: string,
    now = Date.now()
): JamEvent[] | null {
    if (typeof window === 'undefined') return null;
    try {
        const raw = window.localStorage.getItem(JAM_SUMMARIES_CACHE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw) as Partial<JamSummariesCachePayload>;
        if (
            !parsed ||
            parsed.version !== moduleName ||
            typeof parsed.timestamp !== 'number' ||
            !Number.isFinite(parsed.timestamp) ||
            now - parsed.timestamp > JAM_SUMMARIES_CACHE_TTL_MS ||
            !Array.isArray(parsed.items)
        ) {
            return null;
        }

        const out: JamEvent[] = [];
        for (const item of parsed.items) {
            const deserialized = deserializeJamSummaryFromCache(item);
            if (deserialized) out.push(deserialized);
        }
        return out.length > 0 ? out : null;
    } catch {
        return null;
    }
}

/**
 * Persiste resúmenes públicos de Game Jams (sin `sections_json`) para arranque instantáneo.
 */
export function writeCachedJamSummaries(
    moduleName: string,
    jams: readonly JamEvent[],
    now = Date.now()
): void {
    if (typeof window === 'undefined') return;
    try {
        const publicItems = jams
            .filter((j) => j.status !== 'draft' && j.publicationStatus !== 'draft')
            .map(serializeJamSummaryForCache);
        if (publicItems.length === 0) return;

        const payload: JamSummariesCachePayload = {
            version: moduleName,
            timestamp: now,
            items: publicItems,
        };
        window.localStorage.setItem(JAM_SUMMARIES_CACHE_KEY, JSON.stringify(payload));
    } catch {
        /* ignore storage quota / private mode restrictions */
    }
}
