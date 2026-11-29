import { useMemo } from 'preact/hooks';
import { useSpacetimeDB } from './connection';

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
    const { siteConfigMap } = useSpacetimeDB();

    const isFeatureEnabled = (key: string, defaultValue = true): boolean => {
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
        isFeatureEnabled,
        announcementBanner,
        maintenanceMode,
        catalogSyncMeta,
    };
}
