import { useEffect, useRef } from 'preact/hooks';
import { route } from 'preact-router';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowRight } from '@fortawesome/free-solid-svg-icons';
import { SITE_FEATURE_FLAGS, useSiteConfig } from '@/spacetimedb/useSiteConfig';
import { FireflyOverlay } from '@/components';
import { checkCatalogFreshness } from '@/services/catalogService';
import { gamesSignal, jamGamesSignal, jamSettingsSignal, lastRefreshedSignal } from '@/state/catalogSignals';

/**
 * Renderiza elementos globales del frontend controlados en vivo desde `site_config` (Backoffice):
 * - Toggle de `feature_fireflies_enabled` para `<FireflyOverlay />`
 * - Revalidación automática del CSV de Google Sheets cuando el Backoffice publica cambios (`catalog_sync_meta`)
 */
export const SiteConfigRuntime = () => {
    const {
        isFeatureEnabled,
        canBypassFeatures,
        isSuperAdminBypass,
        isVisitorPreview,
        setVisitorPreviewMode,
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

    return (
        <>
            {canBypassFeatures && (
                <div
                    role="region"
                    aria-label="Modo de vista previa"
                    data-testid="visitor-preview-banner"
                    className={`fixed top-0 left-0 right-0 z-[70] h-9 px-3 sm:px-6 flex items-center justify-between gap-2 text-xs border-b backdrop-blur-md transition-colors ${
                        isVisitorPreview
                            ? 'bg-vj-surface border-vj-yellow/50 text-vj-text'
                            : 'bg-vj-surface-2/95 border-vj-cyan/40 text-vj-text'
                    }`}
                >
                    <div className="flex items-center gap-2 min-w-0">
                        <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md font-medium text-xs flex-shrink-0 ${
                                isVisitorPreview
                                    ? 'bg-vj-yellow text-vj-ink'
                                    : 'bg-vj-bg-deep text-vj-text-soft border border-vj-border'
                            }`}
                        >
                            {isVisitorPreview
                                ? 'Modo visitante'
                                : isSuperAdminBypass
                                    ? 'Super admin'
                                    : 'Vista previa'}
                        </span>
                        <span className="truncate text-vj-text-soft">
                            {isVisitorPreview
                                ? 'Estás viendo el sitio temporalmente como un visitante.'
                                : 'Ves todas las secciones aunque estén deshabilitadas.'}
                        </span>
                    </div>
                    <button
                        type="button"
                        onClick={() => setVisitorPreviewMode(!isVisitorPreview)}
                        className={`px-2.5 py-1 vj-hit-44 rounded-md font-medium text-xs whitespace-nowrap cursor-pointer transition-colors flex-shrink-0 ${
                            isVisitorPreview
                                ? 'bg-vj-yellow text-vj-ink hover:bg-[#f5c61d]'
                                : 'bg-vj-surface text-vj-text hover:bg-vj-bg-deep border border-vj-border'
                        }`}
                    >
                        {isVisitorPreview
                            ? isSuperAdminBypass
                                ? 'Volver a super admin'
                                : 'Volver a vista previa'
                            : 'Ver como visitante'}
                    </button>
                </div>
            )}

            {firefliesEnabled && <FireflyOverlay />}
        </>
    );
};

export const SiteAnnouncementBanner = () => {
    const { announcementBanner } = useSiteConfig();

    if (!announcementBanner.enabled || (!announcementBanner.title && !announcementBanner.message)) return null;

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
        <div
            role="region"
            aria-label="Anuncio global"
            data-testid="global-announcement-banner"
            className="relative z-30 w-full bg-vj-surface border-b border-vj-hairline px-4 py-2.5"
        >
            <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2 min-w-0">
                    <span className="inline-flex items-center gap-2 text-xs font-medium text-vj-yellow">
                        <span className="inline-flex rounded-full h-1.5 w-1.5 bg-vj-yellow" aria-hidden="true" />
                        Anuncio
                    </span>
                    <div className="min-w-0 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-xs sm:text-sm">
                        {announcementBanner.title && (
                            <span className="font-semibold text-vj-text break-words">{announcementBanner.title}</span>
                        )}
                        {announcementBanner.message && (
                            <span className="text-vj-text-soft leading-relaxed break-words">{announcementBanner.message}</span>
                        )}
                    </div>
                </div>
                {announcementBanner.url && (
                    <button
                        type="button"
                        onClick={handleBannerAction}
                        className="inline-flex items-center gap-2 px-3 py-1.5 min-h-[32px] vj-hit-44 rounded-vj-sm bg-vj-surface-2 border border-vj-border text-vj-text text-xs font-medium cursor-pointer transition-colors hover:border-vj-text/25"
                    >
                        <span>{announcementBanner.ctaLabel || 'Ver más'}</span>
                        <FontAwesomeIcon icon={faArrowRight} className="text-xs text-vj-muted" aria-hidden="true" />
                    </button>
                )}
            </div>
        </div>
    );
};
