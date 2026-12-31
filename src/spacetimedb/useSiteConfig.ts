import { useCallback, useMemo } from 'preact/hooks';
import * as spacetimeConn from './connection';
import {
    hasFeatureBypassAccess,
    hasFeatureBypassRole,
} from './featureBypassRoles';
import {
    DEFAULT_SECTION_STATE,
    SITE_SECTIONS,
    parseSectionState,
    type SectionState,
} from './siteSections';

export { SITE_SECTIONS, parseSectionState, type SectionState, type SectionStatus } from './siteSections';

export const SITE_FEATURE_FLAGS = {
    FIREFLIES: 'feature_fireflies_enabled',
    BLOG: SITE_SECTIONS.BLOG,
    XP: 'feature_xp_enabled',
    STREAMS: SITE_SECTIONS.STREAMS,
    PATCH_NOTES: 'feature_patch_notes_enabled',
    LOOT_KEYS: 'feature_loot_keys_enabled',
    WRAP_2026: 'feature_wrap_2026_enabled',
} as const;

/**
 * Claves exactas de `site_config` consumidas por el frontend público.
 * Se usan para suscripciones puntuales por PK (`key`) evitando escaneos secuenciales.
 */
export const FRONTEND_SITE_CONFIG_KEYS = [
    SITE_FEATURE_FLAGS.FIREFLIES,
    SITE_FEATURE_FLAGS.XP,
    SITE_FEATURE_FLAGS.PATCH_NOTES,
    SITE_FEATURE_FLAGS.LOOT_KEYS,
    SITE_FEATURE_FLAGS.WRAP_2026,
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
    'maintenance_mode',
    'catalog_sync_meta',
] as const;

export interface AnnouncementBannerConfig {
    enabled: boolean;
    title: string;
    message: string;
    url: string;
    ctaLabel: string;
    variant: 'info' | 'warning' | 'success';
}

export interface MaintenanceModeConfig {
    enabled: boolean;
    message: string;
}

export interface CatalogSyncMetaConfig {
    envLabel: string;
    mainSheetUpdatedAtMs: number;
    jamsSheetUpdatedAtMs: number;
    lastStaticBuildTriggeredAtMs: number;
    mainCount: number;
    jamsCount: number;
}

export function parseSiteConfigValue<T>(raw: string | undefined, fallback: T): T {
    if (!raw) return fallback;
    try {
        return JSON.parse(raw) as T;
    } catch {
        return fallback;
    }
}

function getOptionalDedicatedSiteConfigHook():
    | typeof spacetimeConn.useSpacetimeSiteConfig
    | null {
    try {
        const fn = spacetimeConn.useSpacetimeSiteConfig;
        return typeof fn === 'function' ? fn : null;
    } catch {
        return null;
    }
}

export function useSiteConfig() {
    // In production, useSpacetimeSiteConfig subscribes ONLY to the pre-parsed
    // SiteConfig context (zero re-renders on stats, activity, or connection ticks).
    // In unit tests that mock `@/spacetimedb/connection` with only `useSpacetimeDB`,
    // gracefully fall back to `useSpacetimeDB()`.
    const dedicatedHook = getOptionalDedicatedSiteConfigHook();
    const dedicated = dedicatedHook ? dedicatedHook() : null;
    const legacy = dedicatedHook ? null : spacetimeConn.useSpacetimeDB();

    const siteConfigMap = dedicated ? dedicated.siteConfigMap : legacy!.siteConfigMap;
    const isSiteConfigLoaded = dedicated ? dedicated.isSiteConfigLoaded : legacy!.isSiteConfigLoaded;
    const setVisitorPreviewMode = dedicated
        ? dedicated.setVisitorPreviewMode
        : legacy!.setVisitorPreviewMode;

    const { canBypassFeatures, isSuperAdminBypass, isVisitorPreview, bypassDisabledFeatures } =
        useMemo(() => {
            if (dedicated) {
                return {
                    canBypassFeatures: dedicated.canBypassFeatures,
                    isSuperAdminBypass: dedicated.isSuperAdminBypass,
                    isVisitorPreview: dedicated.isVisitorPreview,
                    bypassDisabledFeatures: dedicated.bypassDisabledFeatures,
                };
            }
            const combinedRoles: string[] = [];
            if (legacy?.myRoles) {
                legacy.myRoles.forEach((r) => combinedRoles.push(r));
            }
            if (legacy?.authUser?.roles) {
                legacy.authUser.roles.forEach((r) => combinedRoles.push(r));
            }
            const canBypass = hasFeatureBypassAccess(combinedRoles, legacy?.myPermissions);
            const superAdmin = hasFeatureBypassRole(combinedRoles);
            const visitorPrev = canBypass && Boolean(legacy?.visitorPreviewMode);
            return {
                canBypassFeatures: canBypass,
                isSuperAdminBypass: superAdmin,
                isVisitorPreview: visitorPrev,
                bypassDisabledFeatures: canBypass && !visitorPrev,
            };
        }, [
            dedicated,
            legacy?.myRoles,
            legacy?.myPermissions,
            legacy?.authUser?.roles,
            legacy?.visitorPreviewMode,
        ]);

    const parsedSectionStates = useMemo(() => {
        if (dedicated) return dedicated.parsedSectionStates;
        const cache = new Map<string, SectionState>();
        if (siteConfigMap) {
            for (const [key, raw] of Object.entries(siteConfigMap)) {
                cache.set(key, parseSectionState(raw));
            }
        }
        return cache;
    }, [dedicated, siteConfigMap]);

    const parsedConfigValues = dedicated?.parsedConfigValues ?? null;

    const isFeatureEnabled = useCallback(
        (key: string, defaultValue = true): boolean => {
            if (!isSiteConfigLoaded) return false;
            if (bypassDisabledFeatures) return true;
            if (parsedConfigValues) {
                if (!parsedConfigValues.has(key)) {
                    return siteConfigMap?.[key] === undefined ? defaultValue : defaultValue;
                }
                const parsed = parsedConfigValues.get(key);
                if (typeof parsed === 'boolean') return parsed;
                if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
                    const status = (parsed as Record<string, unknown>).status;
                    if (typeof status === 'string') {
                        return status === 'enabled';
                    }
                }
                return defaultValue;
            }
            const raw = siteConfigMap?.[key];
            if (raw === undefined) return defaultValue;
            const parsed = parseSiteConfigValue<unknown>(raw, defaultValue);
            if (typeof parsed === 'boolean') return parsed;
            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
                const status = (parsed as Record<string, unknown>).status;
                if (typeof status === 'string') {
                    return status === 'enabled';
                }
            }
            return defaultValue;
        },
        [isSiteConfigLoaded, bypassDisabledFeatures, parsedConfigValues, siteConfigMap]
    );

    const getSectionState = useCallback(
        (key: string): SectionState => {
            if (bypassDisabledFeatures) return DEFAULT_SECTION_STATE;
            return parsedSectionStates.get(key) ?? DEFAULT_SECTION_STATE;
        },
        [bypassDisabledFeatures, parsedSectionStates]
    );

    const announcementBanner = useMemo<AnnouncementBannerConfig>(
        () =>
            dedicated
                ? dedicated.announcementBanner
                : parseSiteConfigValue<AnnouncementBannerConfig>(
                      siteConfigMap?.['banner_announcement'],
                      {
                          enabled: false,
                          title: '',
                          message: '',
                          url: '',
                          ctaLabel: '',
                          variant: 'info',
                      }
                  ),
        [dedicated, siteConfigMap]
    );

    const maintenanceMode = useMemo<MaintenanceModeConfig>(
        () =>
            dedicated
                ? dedicated.maintenanceMode
                : parseSiteConfigValue<MaintenanceModeConfig>(siteConfigMap?.['maintenance_mode'], {
                      enabled: false,
                      message: '',
                  }),
        [dedicated, siteConfigMap]
    );

    const catalogSyncMeta = useMemo<CatalogSyncMetaConfig>(
        () =>
            dedicated
                ? dedicated.catalogSyncMeta
                : parseSiteConfigValue<CatalogSyncMetaConfig>(
                      siteConfigMap?.['catalog_sync_meta'],
                      {
                          envLabel: 'production',
                          mainSheetUpdatedAtMs: 0,
                          jamsSheetUpdatedAtMs: 0,
                          lastStaticBuildTriggeredAtMs: 0,
                          mainCount: 0,
                          jamsCount: 0,
                      }
                  ),
        [dedicated, siteConfigMap]
    );

    return {
        siteConfigMap,
        isSiteConfigLoaded,
        isFeatureEnabled,
        getSectionState,
        canBypassFeatures,
        isSuperAdminBypass,
        isVisitorPreview,
        setVisitorPreviewMode,
        announcementBanner,
        maintenanceMode,
        catalogSyncMeta,
    };
}
