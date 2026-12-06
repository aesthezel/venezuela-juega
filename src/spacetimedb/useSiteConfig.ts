import { useMemo } from 'preact/hooks';
import { useSpacetimeDB } from './connection';
import { hasFeatureBypassRole } from './featureBypassRoles';

export const SITE_FEATURE_FLAGS = {
    FIREFLIES: 'feature_fireflies_enabled',
    BLOG: 'feature_blog_enabled',
    XP: 'feature_xp_enabled',
    STREAMS: 'feature_streams_enabled',
} as const;

/**
 * Claves exactas de `site_config` consumidas por el frontend público.
 * Se usan para suscripciones puntuales por PK (`key`) evitando escaneos secuenciales.
 */
export const FRONTEND_SITE_CONFIG_KEYS = [
    SITE_FEATURE_FLAGS.FIREFLIES,
    SITE_FEATURE_FLAGS.BLOG,
    SITE_FEATURE_FLAGS.XP,
    SITE_FEATURE_FLAGS.STREAMS,
    'banner_announcement',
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

export function useSiteConfig() {
    const {
        siteConfigMap,
        isSiteConfigLoaded,
        myRoles,
        authUser,
        visitorPreviewMode,
        setVisitorPreviewMode,
    } = useSpacetimeDB();

    const canBypassFeatures = useMemo(() => {
        const combinedRoles: string[] = [];
        if (myRoles) {
            myRoles.forEach((r) => combinedRoles.push(r));
        }
        if (authUser?.roles) {
            authUser.roles.forEach((r) => combinedRoles.push(r));
        }
        return hasFeatureBypassRole(combinedRoles);
    }, [myRoles, authUser?.roles]);

    const isVisitorPreview = canBypassFeatures && Boolean(visitorPreviewMode);
    const bypassDisabledFeatures = canBypassFeatures && !isVisitorPreview;

    const isFeatureEnabled = (key: string, defaultValue = true): boolean => {
        if (!isSiteConfigLoaded) return false;
        if (bypassDisabledFeatures) return true;
        const raw = siteConfigMap[key];
        if (raw === undefined) return defaultValue;
        const parsed = parseSiteConfigValue<unknown>(raw, defaultValue);
        return typeof parsed === 'boolean' ? parsed : defaultValue;
    };

    const announcementBanner = useMemo<AnnouncementBannerConfig>(
        () =>
            parseSiteConfigValue<AnnouncementBannerConfig>(siteConfigMap['banner_announcement'], {
                enabled: false,
                title: '',
                message: '',
                url: '',
                ctaLabel: '',
                variant: 'info',
            }),
        [siteConfigMap]
    );

    const maintenanceMode = useMemo<MaintenanceModeConfig>(
        () =>
            parseSiteConfigValue<MaintenanceModeConfig>(siteConfigMap['maintenance_mode'], {
                enabled: false,
                message: '',
            }),
        [siteConfigMap]
    );

    const catalogSyncMeta = useMemo<CatalogSyncMetaConfig>(
        () =>
            parseSiteConfigValue<CatalogSyncMetaConfig>(siteConfigMap['catalog_sync_meta'], {
                envLabel: 'production',
                mainSheetUpdatedAtMs: 0,
                jamsSheetUpdatedAtMs: 0,
                lastStaticBuildTriggeredAtMs: 0,
                mainCount: 0,
                jamsCount: 0,
            }),
        [siteConfigMap]
    );

    return {
        siteConfigMap,
        isSiteConfigLoaded,
        isFeatureEnabled,
        canBypassFeatures,
        isVisitorPreview,
        setVisitorPreviewMode,
        announcementBanner,
        maintenanceMode,
        catalogSyncMeta,
    };
}
