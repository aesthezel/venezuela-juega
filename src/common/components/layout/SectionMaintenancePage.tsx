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
            className="relative isolate flex min-h-[calc(100vh-var(--header-height,5rem))] w-full items-center justify-center overflow-hidden bg-surface-950 px-4 py-12 text-base-content sm:py-16 -mb-24"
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
            <div className="relative z-20 w-full max-w-2xl overflow-hidden rounded-[2rem] border border-white/10 bg-surface-950/75 px-6 py-9 text-center shadow-[0_30px_120px_rgba(0,0,0,0.65)] backdrop-blur-xl sm:px-12 sm:py-12">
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
                    <span>{sectionLabel ? `${sectionLabel} · En mantenimiento` : 'En mantenimiento'}</span>
                </div>
                <h1 className="text-3xl font-black tracking-tight text-white sm:text-4xl">
                    Sección en mantenimiento
                </h1>
                <p
                    data-testid="section-maintenance-message"
                    className="mx-auto mt-5 max-w-xl text-sm leading-7 text-base-content/80 sm:text-base"
                >
                    {trimmedMessage || DEFAULT_SECTION_MAINTENANCE_MESSAGE}
                </p>
                <p className="mt-8 text-xs text-base-content/55">
                    Gracias por tu paciencia. Volveremos pronto.
                </p>
                {!hideHomeButton && (
                    <div className="mt-7 flex justify-center">
                        <button
                            type="button"
                            onClick={() => route('/')}
                            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-brand-gold px-5 py-2.5 text-sm font-black text-surface-950 transition-colors hover:bg-brand-gold/90 cursor-pointer"
                        >
                            <FontAwesomeIcon icon={faHome} className="text-xs" />
                            <span>Volver al inicio</span>
                        </button>
                    </div>
                )}
            </div>
        </section>
    );
};

export default SectionMaintenancePage;
