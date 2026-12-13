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
            className="relative isolate flex min-h-screen w-full items-center justify-center overflow-hidden bg-vj-bg-deep px-4 py-12 text-vj-text sm:py-16"
        >
            <HeroMosaicBackdrop games={games} />
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-10 opacity-80"
                style={{
                    background:
                        'radial-gradient(ellipse at 18% 20%, rgba(255,208,43,0.12), transparent 42%), radial-gradient(ellipse at 82% 78%, rgba(34,211,238,0.12), transparent 44%)',
                }}
            />
            <section className="relative z-20 w-full max-w-2xl overflow-hidden rounded-vj border border-vj-border bg-vj-surface/90 px-6 py-9 text-center shadow-[0_30px_120px_rgba(0,0,0,0.65)] backdrop-blur-xl sm:px-12 sm:py-12">
                <div className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-vj-yellow/70 to-transparent" />
                <img
                    src={LOGO_URL}
                    alt="Venezuela Juega"
                    width={1480}
                    height={984}
                    className="mx-auto mb-6 h-16 w-16 object-contain drop-shadow-[0_0_24px_rgba(255,208,43,0.16)] sm:h-20 sm:w-20"
                />
                <div className="mb-5 inline-flex items-center gap-2 rounded-vj-sm border border-vj-yellow/35 bg-vj-yellow/10 px-3 py-1 text-xs font-black uppercase tracking-[0.2em] text-vj-yellow">
                    <FontAwesomeIcon icon={faScrewdriverWrench} className="text-xs" aria-hidden="true" />
                    <span>Pausa técnica</span>
                </div>
                <h1 className="text-3xl font-black tracking-tight text-vj-text sm:text-4xl">
                    {isAdminLoginPath ? 'Acceso de administración' : 'Estamos en mantenimiento'}
                </h1>
                <p data-testid="site-maintenance-message" className="mx-auto mt-5 max-w-xl text-sm leading-7 text-vj-text-soft sm:text-base">
                    {isAdminLoginPath
                        ? 'Inicia sesión con una cuenta autorizada para continuar al sitio.'
                        : maintenanceMessage || DEFAULT_MAINTENANCE_MESSAGE}
                </p>

                {isAdminLoginPath ? (
                    <div data-testid="site-maintenance-admin-login" className="mt-8 flex flex-col items-center gap-4">
                        {isAuthenticated ? (
                            <p className="text-sm text-vj-text-soft">Esta cuenta no tiene permisos de administración.</p>
                        ) : (
                            <>
                                <button
                                    type="button"
                                    onClick={handleAdminLogin}
                                    disabled={authBusy || isAuthLoading || !isAuthConfigured}
                                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-vj-sm bg-vj-yellow px-5 py-2.5 text-sm font-black text-vj-ink transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                                >
                                    <span>{authBusy || isAuthLoading ? 'Conectando…' : 'Iniciar sesión como administrador'}</span>
                                    <FontAwesomeIcon icon={faArrowRight} className="text-xs" aria-hidden="true" />
                                </button>
                                {!isAuthConfigured && (
                                    <p className="text-xs text-vj-muted">El acceso con cuenta no está disponible en este momento.</p>
                                )}
                            </>
                        )}
                        {displayedAuthError && (
                            <p role="alert" className="max-w-lg text-sm font-medium text-vj-red">
                                {displayedAuthError}
                            </p>
                        )}
                        <a
                            href="/"
                            className="inline-flex min-h-[44px] items-center text-xs text-vj-text-soft underline decoration-vj-border underline-offset-4 transition-colors hover:text-vj-text"
                        >
                            Volver al aviso de mantenimiento
                        </a>
                    </div>
                ) : (
                    <>
                        <p className="mt-8 text-xs text-vj-muted">
                            Gracias por tu paciencia. Volveremos pronto.
                        </p>
                        <a
                            href="/admin/login"
                            data-testid="site-maintenance-admin-link"
                            className="mt-7 inline-flex min-h-[44px] items-center gap-1.5 rounded-vj-sm px-3 py-1 text-xs font-semibold tracking-wide text-vj-muted transition-colors hover:bg-vj-surface-2 hover:text-vj-text"
                        >
                            Acceso de administración
                        </a>
                    </>
                )}
            </section>
        </main>
    );
};