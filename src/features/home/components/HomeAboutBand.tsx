import { memo } from 'preact/compat';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faInfoCircle, faPlus } from '@fortawesome/free-solid-svg-icons';

interface HomeAboutBandProps {
    aboutEnabled: boolean;
    addGameEnabled: boolean;
    onNavigate: (path: string) => void;
}

export const HomeAboutBand = memo(({
    aboutEnabled,
    addGameEnabled,
    onNavigate,
}: HomeAboutBandProps) => {
    if (!aboutEnabled && !addGameEnabled) return null;

    return (
        <section
            aria-labelledby="home-about-band-heading"
            data-testid="home-about-band"
            className="relative overflow-hidden w-full rounded-vj border border-vj-hairline bg-vj-surface p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 lg:gap-10"
        >
            <div className="absolute top-0 inset-x-0 h-[2px] flex" aria-hidden="true">
                <div className="flex-1 bg-vj-yellow" />
                <div className="flex-1 bg-vj-blue" />
                <div className="flex-1 bg-vj-red" />
            </div>
            <div className="flex flex-col gap-2 min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                    <h2
                        id="home-about-band-heading"
                        className="text-lg font-semibold text-vj-text tracking-tight"
                    >
                        Sobre Venezuela Juega
                    </h2>
                    <span className="text-xs font-mono text-vj-muted">
                        desde 2020
                    </span>
                </div>
                <p className="max-w-[600px] text-sm sm:text-base leading-relaxed text-vj-text-soft">
                    Iniciativa sin fines de lucro que preserva la memoria del desarrollo de videojuegos en Venezuela: fichas de juegos, estudios, jams y la historia detrás de cada proyecto.
                </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
                {aboutEnabled && (
                    <button
                        type="button"
                        onClick={() => onNavigate('/about')}
                        className="vj-btn-secondary text-sm cursor-pointer"
                    >
                        <FontAwesomeIcon icon={faInfoCircle} className="text-vj-muted" aria-hidden="true" />
                        <span>Conoce la iniciativa</span>
                    </button>
                )}
                {addGameEnabled && (
                    <button
                        type="button"
                        onClick={() => onNavigate('/add-game')}
                        className="vj-btn-primary text-sm cursor-pointer"
                    >
                        <FontAwesomeIcon icon={faPlus} aria-hidden="true" />
                        <span>Añadir juego</span>
                    </button>
                )}
            </div>
        </section>
    );
});

export default HomeAboutBand;
