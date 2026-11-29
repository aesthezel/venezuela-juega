import { useEffect, useRef } from 'preact/hooks';
import { route } from 'preact-router';
import { useSiteConfig } from '@/spacetimedb/useSiteConfig';
import { FireflyOverlay } from '@/components';
import { checkCatalogFreshness } from '@/services/catalogService';
import { gamesSignal, jamGamesSignal, jamSettingsSignal, lastRefreshedSignal } from '@/state/catalogSignals';

/**
 * Renderiza elementos globales del frontend controlados en vivo desde `site_config` (Backoffice):
 * - Modo mantenimiento / banner de anuncio global
 * - Toggle de `feature_fireflies_enabled` para `<FireflyOverlay />`
 * - Revalidación automática del CSV de Google Sheets cuando el Backoffice publica cambios (`catalog_sync_meta`)
 */
export const SiteConfigRuntime = () => {
    const { isFeatureEnabled, announcementBanner, maintenanceMode, catalogSyncMeta } = useSiteConfig();
    const firefliesEnabled = isFeatureEnabled('feature_fireflies_enabled', true);
    const lastCheckedStampRef = useRef<string>('');

    useEffect(() => {
        const stamp = `${catalogSyncMeta.mainSheetUpdatedAtMs}:${catalogSyncMeta.jamsSheetUpdatedAtMs}`;
        if (
            (catalogSyncMeta.mainSheetUpdatedAtMs === 0 && catalogSyncMeta.jamsSheetUpdatedAtMs === 0) ||
            lastCheckedStampRef.current === stamp
        ) {
            return;
        }
        lastCheckedStampRef.current = stamp;

        checkCatalogFreshness({
            mainSheetUpdatedAtMs: catalogSyncMeta.mainSheetUpdatedAtMs,
            jamsSheetUpdatedAtMs: catalogSyncMeta.jamsSheetUpdatedAtMs,
        })
            .then(({ mainGames, jamData }) => {
                if (mainGames && mainGames.length > 0) {
                    gamesSignal.value = mainGames;
                    lastRefreshedSignal.value = Date.now();
                }
                if (jamData) {
                    if (jamData.jamGames.length > 0) jamGamesSignal.value = jamData.jamGames;
                    if (jamData.jamSettings.length > 0) jamSettingsSignal.value = jamData.jamSettings;
                }
            })
            .catch(() => {
                /* mantener datos cacheados / estáticos si falla red */
            });
    }, [catalogSyncMeta.mainSheetUpdatedAtMs, catalogSyncMeta.jamsSheetUpdatedAtMs]);

    const handleBannerAction = () => {
        const url = announcementBanner.url?.trim();
        if (!url) return;
        if (url.startsWith('/')) {
            route(url);
        } else {
            window.open(url, '_blank', 'noopener,noreferrer');
        }
    };

    return (
        <>
            {firefliesEnabled && <FireflyOverlay />}

            {maintenanceMode.enabled && (
                <div
                    role="status"
                    className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:max-w-md z-[85] rounded-2xl border border-warning/50 bg-base-200/95 backdrop-blur-md p-4 shadow-2xl"
                >
                    <div className="text-xs font-black uppercase tracking-wider text-warning">
                        Aviso de mantenimiento
                    </div>
                    <p className="text-xs text-base-content/85 mt-1 leading-relaxed">
                        {maintenanceMode.message || 'Estamos realizando mejoras técnicas en la plataforma.'}
                    </p>
                </div>
            )}

            {announcementBanner.enabled && (announcementBanner.title || announcementBanner.message) && (
                <div className="relative z-[55] mt-20 mx-auto max-w-5xl px-4">
                    <div className="rounded-2xl border border-accent-teal-dark/50 bg-accent-teal-dark/20 backdrop-blur-md px-4 py-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-lg">
                        <div className="space-y-0.5 text-xs">
                            {announcementBanner.title && (
                                <span className="font-black text-white mr-2">{announcementBanner.title}</span>
                            )}
                            {announcementBanner.message && (
                                <span className="text-base-content/85">{announcementBanner.message}</span>
                            )}
                        </div>
                        {announcementBanner.url && (
                            <button
                                type="button"
                                onClick={handleBannerAction}
                                className="btn btn-primary btn-xs rounded-lg font-bold whitespace-nowrap"
                            >
                                {announcementBanner.ctaLabel || 'Ver más'}
                            </button>
                        )}
                    </div>
                </div>
            )}
        </>
    );
};
