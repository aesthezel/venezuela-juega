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
                            className={`inline-flex items-center px-1.5 py-0.5 rounded-vj-sm font-black uppercase tracking-wider text-xs flex-shrink-0 ${
                                isVisitorPreview
                                    ? 'bg-vj-yellow text-vj-ink'
                                    : 'bg-vj-cyan/15 text-vj-cyan border border-vj-cyan/40'
                            }`}
                        >
                            {isVisitorPreview
                                ? 'Modo Visitante'
                                : isSuperAdminBypass
                                    ? 'Super Admin'
                                    : 'Vista Previa'}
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
                        className={`px-2.5 py-1 vj-hit-44 rounded-vj-sm font-bold text-xs whitespace-nowrap cursor-pointer transition-colors flex-shrink-0 ${
                            isVisitorPreview
                                ? 'bg-vj-yellow text-vj-ink hover:brightness-110'
                                : 'bg-vj-cyan/15 text-vj-cyan hover:bg-vj-cyan/25 border border-vj-cyan/40'
                        }`}
                    >
                        {isVisitorPreview
                            ? isSuperAdminBypass
                                ? 'Volver a Super Admin'
                                : 'Volver a Vista Previa'
                            : 'Ver como Visitante'}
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
            className="relative z-30 w-full overflow-hidden bg-vj-surface/95 backdrop-blur-md border-b border-vj-border px-4 py-2.5"
        >
            <div
                className="pointer-events-none absolute inset-0 opacity-60"
                style={{
                    background:
                        'linear-gradient(90deg, rgba(255,208,43,0.08) 0%, rgba(34,211,238,0.06) 50%, rgba(255,59,78,0.08) 100%)',
                }}
            />
            <div className="relative max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 min-w-0">
                    <span className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-widest text-vj-yellow">
                        <span className="relative flex h-2 w-2" aria-hidden="true">
                            <span className="animate-ping motion-reduce:animate-none absolute inline-flex h-full w-full rounded-full bg-vj-yellow opacity-75" />
                            <span className="relative inline-flex rounded-full h-2 w-2 bg-vj-yellow" />
                        </span>
                        Anuncio
                    </span>
                    <div className="min-w-0 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-xs sm:text-sm">
                        {announcementBanner.title && (
                            <span className="font-black text-vj-text break-words">{announcementBanner.title}</span>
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
                        className="inline-flex items-center gap-2 px-3 py-1.5 min-h-[36px] vj-hit-44 rounded-vj-sm bg-vj-surface-2 border border-vj-border text-vj-text text-xs font-bold cursor-pointer transition-colors hover:bg-vj-yellow/10 hover:border-vj-yellow/50"
                    >
                        <span>{announcementBanner.ctaLabel || 'Ver más'}</span>
                        <FontAwesomeIcon icon={faArrowRight} className="text-xs text-vj-yellow" aria-hidden="true" />
                    </button>
                )}
            </div>
        </div>
    );
};
