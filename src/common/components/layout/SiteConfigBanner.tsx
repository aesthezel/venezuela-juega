import { useEffect, useRef } from 'preact/hooks';
import { route } from 'preact-router';
import { SITE_FEATURE_FLAGS, useSiteConfig } from '@/spacetimedb/useSiteConfig';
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
    const {
        isFeatureEnabled,
        canBypassFeatures,
        isVisitorPreview,
        setVisitorPreviewMode,
        announcementBanner,
        maintenanceMode,
        catalogSyncMeta,
    } = useSiteConfig();
    const firefliesEnabled = isFeatureEnabled(SITE_FEATURE_FLAGS.FIREFLIES, true);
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
            {canBypassFeatures && (
                <div
                    role="region"
                    aria-label="Modo de vista previa"
                    data-testid="visitor-preview-banner"
                    className={`fixed top-0 left-0 right-0 z-[70] h-9 px-3 sm:px-6 flex items-center justify-between gap-2 text-[11px] border-b backdrop-blur-md transition-colors ${
                        isVisitorPreview
                            ? 'bg-amber-950/90 border-warning/40 text-amber-100'
                            : 'bg-base-300/95 border-accent-teal/30 text-base-content/90'
                    }`}
                >
                    <div className="flex items-center gap-2 min-w-0">
                        <span
                            className={`inline-flex items-center px-1.5 py-0.5 rounded font-black uppercase tracking-wider text-[9px] flex-shrink-0 ${
                                isVisitorPreview
                                    ? 'bg-warning text-black'
                                    : 'bg-accent-teal/20 text-accent-teal border border-accent-teal/40'
                            }`}
                        >
                            {isVisitorPreview ? 'Modo Visitante' : 'Super Admin'}
                        </span>
                        <span className="truncate text-base-content/80">
                            {isVisitorPreview
                                ? 'Estás viendo el sitio temporalmente como un visitante.'
                                : 'Ves todas las secciones aunque estén deshabilitadas.'}
                        </span>
                    </div>
                    <button
                        type="button"
                        onClick={() => setVisitorPreviewMode(!isVisitorPreview)}
                        className={`px-2.5 py-1 rounded-lg font-bold text-[11px] whitespace-nowrap cursor-pointer transition-colors flex-shrink-0 ${
                            isVisitorPreview
                                ? 'bg-warning text-black hover:bg-warning/90'
                                : 'bg-accent-teal/20 text-accent-teal hover:bg-accent-teal/30 border border-accent-teal/40'
                        }`}
                    >
                        {isVisitorPreview ? 'Volver a Super Admin' : 'Ver como Visitante'}
                    </button>
                </div>
            )}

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
