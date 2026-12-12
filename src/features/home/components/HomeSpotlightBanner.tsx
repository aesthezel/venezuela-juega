import { memo } from 'preact/compat';
import { useMemo } from 'preact/hooks';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowRight, faTrophy } from '@fortawesome/free-solid-svg-icons';
import type { Game } from '@/types';
import type { JamEvent } from '@/features/jam/types';
import { getGameCoverSrc } from '@/common/components/layout/header/headerData';

interface HomeSpotlightBannerProps {
    jamGames: Game[];
    activeJams: JamEvent[];
    onNavigate: (path: string) => void;
}

export const HomeSpotlightBanner = memo(({
    jamGames,
    activeJams,
    onNavigate,
}: HomeSpotlightBannerProps) => {
    const backdropSrc = useMemo(() => {
        for (const game of jamGames) {
            const src = getGameCoverSrc(game);
            if (src) return src;
        }
        return '';
    }, [jamGames]);

    const editionLabel = useMemo(() => {
        if (activeJams[0]?.edition) return activeJams[0].edition;
        const years = jamGames
            .map((g) => Number(g.Jam_Edition || String(g.releaseDate || '').slice(0, 4)))
            .filter((y) => Number.isFinite(y) && y >= 2015 && y <= 2035);
        return years.length > 0 ? String(Math.max(...years)) : '2025';
    }, [activeJams, jamGames]);

    if (jamGames.length === 0 && activeJams.length === 0) return null;

    const headline =
        jamGames.length > 0
            ? `${jamGames.length} juegos nacidos en 48 horas`
            : 'Maratones creativas de videojuegos';

    return (
        <section
            aria-labelledby="home-spotlight-heading"
            data-testid="home-spotlight-banner"
            className="relative overflow-hidden rounded-vj border border-vj-border-soft bg-vj-bg-deep min-h-[260px] flex items-end p-6 sm:p-8 lg:p-10 shadow-xl"
        >
            {backdropSrc && (
                <img
                    src={backdropSrc}
                    alt=""
                    aria-hidden="true"
                    loading="lazy"
                    decoding="async"
                    className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-35"
                />
            )}

            <div
                className="pointer-events-none absolute inset-0"
                style={{
                    background:
                        'linear-gradient(180deg, rgba(13,10,25,0.22) 0%, rgba(13,10,25,0.88) 65%, rgba(13,10,25,0.97) 100%)',
                }}
                aria-hidden="true"
            />
            <div
                className="pointer-events-none absolute top-0 left-0 right-0 h-[2px]"
                style={{
                    background: 'linear-gradient(to right, var(--vj-yellow), var(--vj-blue), var(--vj-red))',
                }}
                aria-hidden="true"
            />

            <div className="relative z-10 w-full flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                <div className="max-w-2xl space-y-2.5">
                    <p className="text-xs font-black uppercase tracking-[0.14em] text-vj-yellow">
                        GAME JAMS · {editionLabel}
                    </p>
                    <h2
                        id="home-spotlight-heading"
                        className="text-[length:var(--vj-text-h2)] font-black text-vj-text tracking-tight leading-tight text-balance"
                    >
                        {headline}
                    </h2>
                    <p className="text-sm sm:text-base text-vj-text-soft leading-relaxed">
                        Cada año la comunidad venezolana se encierra un fin de semana a crear. Este es el archivo completo de lo que salió de ahí.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <button
                        type="button"
                        onClick={() => onNavigate('/jams')}
                        className="vj-btn-primary uppercase text-xs cursor-pointer group"
                    >
                        <FontAwesomeIcon icon={faTrophy} aria-hidden="true" />
                        <span>Explorar Game Jams</span>
                        <FontAwesomeIcon
                            icon={faArrowRight}
                            className="text-xs group-hover:translate-x-0.5 transition-transform"
                            aria-hidden="true"
                        />
                    </button>
                    {activeJams[0]?.slug && (
                        <button
                            type="button"
                            onClick={() => onNavigate(`/jam/${activeJams[0].slug}`)}
                            className="vj-btn-secondary text-xs cursor-pointer"
                        >
                            <span>{activeJams[0].shortName || activeJams[0].name}</span>
                        </button>
                    )}
                </div>
            </div>
        </section>
    );
});

export default HomeSpotlightBanner;
