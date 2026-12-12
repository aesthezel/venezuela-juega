import { memo } from 'preact/compat';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faHeart, faInfoCircle, faPlus } from '@fortawesome/free-solid-svg-icons';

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
            className="w-full rounded-vj border border-vj-border bg-vj-bg-deep p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 lg:gap-10"
        >
            <div className="flex flex-col gap-2.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                    <FontAwesomeIcon
                        icon={faHeart}
                        className="text-base text-vj-red shrink-0"
                        aria-hidden="true"
                    />
                    <h2
                        id="home-about-band-heading"
                        className="text-lg font-bold text-vj-text tracking-tight"
                    >
                        Sobre Venezuela Juega
                    </h2>
                    <span className="px-2 py-0.5 rounded-vj-sm bg-vj-hairline text-xs font-black uppercase tracking-[0.08em] text-vj-muted">
                        DESDE 2020 · SIN FINES DE LUCRO
                    </span>
                </div>
                <p className="max-w-[600px] text-sm sm:text-base leading-relaxed text-vj-text-soft">
                    Iniciativa sin fines de lucro que preserva la memoria del desarrollo de videojuegos en Venezuela: fichas de juegos, estudios, jams y la historia detrás de cada proyecto.
                </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                {aboutEnabled && (
                    <button
                        type="button"
                        onClick={() => onNavigate('/about')}
                        className="vj-btn-secondary text-xs uppercase tracking-[0.04em] cursor-pointer"
                    >
                        <FontAwesomeIcon icon={faInfoCircle} className="text-vj-muted" aria-hidden="true" />
                        <span>Conoce la iniciativa</span>
                    </button>
                )}
                {addGameEnabled && (
                    <button
                        type="button"
                        onClick={() => onNavigate('/add-game')}
                        className="vj-btn-primary text-xs uppercase tracking-[0.04em] cursor-pointer"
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
