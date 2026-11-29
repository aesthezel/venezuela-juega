import { useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowRight, faScrewdriverWrench } from '@fortawesome/free-solid-svg-icons';
import type { Game } from '@/types';
import { useSpacetimeDB } from '@/spacetimedb/connection';
import { useSiteConfig } from '@/spacetimedb/useSiteConfig';
import HeroMosaicBackdrop from '@/features/catalog/components/HeroMosaicBackdrop';

const DEFAULT_MAINTENANCE_MESSAGE = 'Estamos realizando mejoras técnicas en la plataforma.';
const LOGO_URL = '/brand/venezuela-juega-white.png';

interface SiteMaintenanceGateProps {
    children: ComponentChildren;
    currentPath: string;
    games?: Game[];
}

export const SiteMaintenanceGate = ({ children, currentPath, games = [] }: SiteMaintenanceGateProps) => {
    const { maintenanceMode, canBypassFeatures, isVisitorPreview } = useSiteConfig();
    const {
        isAuthenticated,
        isAuthLoading,
        isAuthConfigured,
        authError,
        login,
    } = useSpacetimeDB();
    const [authBusy, setAuthBusy] = useState(false);
    const [localAuthError, setLocalAuthError] = useState<string | null>(null);

    const normalizedPath = currentPath.split(/[?#]/, 1)[0];
    const isAuthCallback = normalizedPath === '/auth/callback' || normalizedPath === '/auth/silent-callback';
    const isAdminLoginPath = normalizedPath === '/admin/login';
    const shouldShowMaintenance =
        maintenanceMode.enabled && !(canBypassFeatures && !isVisitorPreview) && !isAuthCallback;
    const maintenanceMessage =
        typeof maintenanceMode.message === 'string' ? maintenanceMode.message.trim() : '';

    if (!shouldShowMaintenance) return <>{children}</>;

    const handleAdminLogin = async () => {
        if (authBusy || isAuthLoading || isAuthenticated || !isAuthConfigured) return;

        setAuthBusy(true);
        setLocalAuthError(null);
        try {
            await login();
        } catch (error) {
            setLocalAuthError(error instanceof Error ? error.message : 'No se pudo completar la acción de acceso.');
        } finally {
            setAuthBusy(false);
        }
    };

    const displayedAuthError = isAdminLoginPath ? localAuthError || authError : null;

    return (
        <main
            data-testid="site-maintenance-screen"
            className="relative isolate flex min-h-screen w-full items-center justify-center overflow-hidden bg-surface-950 px-4 py-12 text-base-content sm:py-16"
        >
            <HeroMosaicBackdrop games={games} />
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-10 opacity-80"
                style={{
                    background:
                        'radial-gradient(ellipse at 18% 20%, rgba(242,182,61,0.13), transparent 42%), radial-gradient(ellipse at 82% 78%, rgba(69,124,214,0.14), transparent 44%)',
                }}
            />
            <section className="relative z-20 w-full max-w-2xl overflow-hidden rounded-[2rem] border border-white/10 bg-surface-950/75 px-6 py-9 text-center shadow-[0_30px_120px_rgba(0,0,0,0.65)] backdrop-blur-xl sm:px-12 sm:py-12">
                <div className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-brand-gold/70 to-transparent" />
                <img
                    src={LOGO_URL}
                    alt="Venezuela Juega"
                    width={1000}
                    height={1000}
                    className="mx-auto mb-6 h-16 w-16 object-contain drop-shadow-[0_0_24px_rgba(242,182,61,0.16)] sm:h-20 sm:w-20"
                />
                <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-brand-gold/20 bg-brand-gold/[0.07] px-3 py-1 text-[10px] font-black uppercase tracking-[0.2em] text-brand-gold sm:text-xs">
                    <FontAwesomeIcon icon={faScrewdriverWrench} className="text-[10px]" />
                    Pausa técnica
                </div>
                <h1 className="text-3xl font-black tracking-tight text-white sm:text-4xl">
                    {isAdminLoginPath ? 'Acceso de administración' : 'Estamos en mantenimiento'}
                </h1>
                <p data-testid="site-maintenance-message" className="mx-auto mt-5 max-w-xl text-sm leading-7 text-base-content/80 sm:text-base">
                    {isAdminLoginPath
                        ? 'Inicia sesión con una cuenta autorizada para continuar al sitio.'
                        : maintenanceMessage || DEFAULT_MAINTENANCE_MESSAGE}
                </p>

                {isAdminLoginPath ? (
                    <div data-testid="site-maintenance-admin-login" className="mt-8 flex flex-col items-center gap-4">
                        {isAuthenticated ? (
                            <p className="text-sm text-base-content/75">Esta cuenta no tiene permisos de administración.</p>
                        ) : (
                            <>
                                <button
                                    type="button"
                                    onClick={handleAdminLogin}
                                    disabled={authBusy || isAuthLoading || !isAuthConfigured}
                                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-brand-gold px-5 py-2.5 text-sm font-black text-surface-950 transition-colors hover:bg-brand-gold/90 disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                    <span>{authBusy || isAuthLoading ? 'Conectando…' : 'Iniciar sesión como administrador'}</span>
                                    <FontAwesomeIcon icon={faArrowRight} className="text-xs" />
                                </button>
                                {!isAuthConfigured && (
                                    <p className="text-xs text-base-content/60">El acceso con cuenta no está disponible en este momento.</p>
                                )}
                            </>
                        )}
                        {displayedAuthError && (
                            <p role="alert" className="max-w-lg text-sm text-error">
                                {displayedAuthError}
                            </p>
                        )}
                        <a
                            href="/"
                            className="text-xs text-base-content/45 underline decoration-white/15 underline-offset-4 transition-colors hover:text-base-content/75"
                        >
                            Volver al aviso de mantenimiento
                        </a>
                    </div>
                ) : (
                    <>
                        <p className="mt-8 text-xs text-base-content/55">
                            Gracias por tu paciencia. Volveremos pronto.
                        </p>
                        <a
                            href="/admin/login"
                            data-testid="site-maintenance-admin-link"
                            className="mt-7 inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-semibold tracking-wide text-base-content/35 transition-colors hover:bg-white/[0.04] hover:text-base-content/65"
                        >
                            Acceso de administración
                        </a>
                    </>
                )}
            </section>
        </main>
    );
};