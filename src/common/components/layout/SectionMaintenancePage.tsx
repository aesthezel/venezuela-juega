import { route } from 'preact-router';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faHome, faScrewdriverWrench } from '@fortawesome/free-solid-svg-icons';
import type { Game } from '@/types';
import HeroMosaicBackdrop from '@/features/catalog/components/HeroMosaicBackdrop';

const DEFAULT_SECTION_MAINTENANCE_MESSAGE =
    'Estamos actualizando esta sección. Vuelve pronto.';
const LOGO_URL = '/brand/venezuela-juega-white.png';

interface SectionMaintenancePageProps {
    sectionLabel?: string;
    message?: string;
    hideHomeButton?: boolean;
    games?: Game[];
}

export const SectionMaintenancePage = ({
    sectionLabel,
    message,
    hideHomeButton = false,
    games = [],
}: SectionMaintenancePageProps) => {
    const trimmedMessage = typeof message === 'string' ? message.trim() : '';

    return (
        <section
            data-testid="section-maintenance-screen"
            className="relative isolate flex min-h-[calc(100vh-var(--header-height,5rem))] w-full items-center justify-center overflow-hidden bg-vj-bg-deep px-4 py-12 text-vj-text sm:py-16 -mb-24"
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
            <div className="relative z-20 w-full max-w-2xl overflow-hidden rounded-vj border border-vj-border bg-vj-surface/90 px-6 py-9 text-center shadow-[0_30px_120px_rgba(0,0,0,0.65)] backdrop-blur-xl sm:px-12 sm:py-12">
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
                    <span>{sectionLabel ? `${sectionLabel} · En mantenimiento` : 'En mantenimiento'}</span>
                </div>
                <h1 className="text-3xl font-black tracking-tight text-vj-text sm:text-4xl">
                    Sección en mantenimiento
                </h1>
                <p
                    data-testid="section-maintenance-message"
                    className="mx-auto mt-5 max-w-xl text-sm leading-7 text-vj-text-soft sm:text-base"
                >
                    {trimmedMessage || DEFAULT_SECTION_MAINTENANCE_MESSAGE}
                </p>
                <p className="mt-8 text-xs text-vj-muted">
                    Gracias por tu paciencia. Volveremos pronto.
                </p>
                {!hideHomeButton && (
                    <div className="mt-7 flex justify-center">
                        <button
                            type="button"
                            onClick={() => route('/')}
                            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-vj-sm bg-vj-yellow px-5 py-2.5 text-sm font-black text-vj-ink transition-all hover:brightness-110 cursor-pointer"
                        >
                            <FontAwesomeIcon icon={faHome} className="text-xs" aria-hidden="true" />
                            <span>Volver al inicio</span>
                        </button>
                    </div>
                )}
            </div>
        </section>
    );
};

export default SectionMaintenancePage;
