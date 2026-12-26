import { SITE_SECTIONS } from './siteSections';

export const SITE_CONFIG_CACHE_KEY = 'vj_site_config_cache_v1';
/** Soft TTL for SWR hydration: 24 hours. Live SpacetimeDB always overrides on connect. */
export const SITE_CONFIG_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

/**
 * Public, non-volatile `site_config` keys safe to hydrate from SWR localStorage cache.
 * Intentionally excludes:
 * - `maintenance_mode`: prevents briefly flashing a stale maintenance screen after
 *   maintenance ends (real maintenance still activates immediately once live WS syncs).
 * - `catalog_sync_meta`: prevents triggering a redundant `/data/meta.json` + Sheets
 *   freshness check before live `site_config` arrives.
 */
const ALLOWED_CACHE_KEYS = new Set<string>([
    'feature_fireflies_enabled',
    'feature_xp_enabled',
    'feature_patch_notes_enabled',
    'feature_loot_keys_enabled',
    'feature_wrap_2026_enabled',
    SITE_SECTIONS.CATALOG,
    SITE_SECTIONS.GAME_DETAIL,
    SITE_SECTIONS.JAMS,
    SITE_SECTIONS.STREAMS,
    SITE_SECTIONS.BLOG,
    SITE_SECTIONS.DOCS,
    SITE_SECTIONS.CALENDAR,
    SITE_SECTIONS.CHARTS,
    SITE_SECTIONS.ABOUT,
    SITE_SECTIONS.ADD_GAME,
    SITE_SECTIONS.DEVELOPER,
    SITE_SECTIONS.PROFILE,
    'banner_announcement',
    'home_promo_banners',
]);

interface SiteConfigCachePayload {
    version: string;
    timestamp: number;
    config: Record<string, string>;
}

/**
 * Reads the cached public `site_config` snapshot for SWR 0ms boot hydration.
 * Returns `null` if missing, expired, malformed, or created for a different module.
 */
export function readCachedSiteConfig(
    moduleName: string,
    now = Date.now()
): Record<string, string> | null {
    if (typeof window === 'undefined') return null;
    try {
        const raw = window.localStorage.getItem(SITE_CONFIG_CACHE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw) as Partial<SiteConfigCachePayload>;
        if (
            !parsed ||
            parsed.version !== moduleName ||
            typeof parsed.timestamp !== 'number' ||
            !Number.isFinite(parsed.timestamp) ||
            now - parsed.timestamp > SITE_CONFIG_CACHE_TTL_MS ||
            !parsed.config ||
            typeof parsed.config !== 'object' ||
            Array.isArray(parsed.config)
        ) {
            return null;
        }

        const sanitized: Record<string, string> = {};
        let count = 0;
        for (const [key, value] of Object.entries(parsed.config)) {
            if (!ALLOWED_CACHE_KEYS.has(key) || typeof value !== 'string') continue;
            sanitized[key] = value;
            count += 1;
        }
        return count > 0 ? sanitized : null;
    } catch {
        return null;
    }
}

/**
 * Persists public non-volatile `site_config` entries for instant SWR hydration on subsequent visits.
 */
export function writeCachedSiteConfig(
    moduleName: string,
    config: Readonly<Record<string, string>>,
    now = Date.now()
): void {
    if (typeof window === 'undefined') return;
    try {
        const sanitized: Record<string, string> = {};
        let count = 0;
        for (const [key, value] of Object.entries(config)) {
            if (!ALLOWED_CACHE_KEYS.has(key) || typeof value !== 'string') continue;
            sanitized[key] = value;
            count += 1;
        }
        if (count === 0) return;

        const payload: SiteConfigCachePayload = {
            version: moduleName,
            timestamp: now,
            config: sanitized,
        };
        window.localStorage.setItem(SITE_CONFIG_CACHE_KEY, JSON.stringify(payload));
    } catch {
        /* ignore storage quota / private mode restrictions */
    }
}
