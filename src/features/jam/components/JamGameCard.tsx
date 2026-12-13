import { memo } from 'preact/compat';
import { useState, useMemo } from 'preact/hooks';
import { Game } from '@/types';
import { CoverImage } from '@/components';
import { getTrailerInfo } from '@/utils';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faTrophy, faUsers } from '@fortawesome/free-solid-svg-icons';

interface JamGameCardProps {
    game: Game;
    onGameClick?: (game: Game) => void;
    /** Solid accent color used for the title on hover and the bottom bar */
    accentColor?: string;
}

/**
 * Compact card used to showcase games made in a jam. Shared by the jam venue
 * listings and the "Juegos de esta edición" section on jam detail pages.
 */
const JamGameCard = ({ game, onGameClick, accentColor = '#FFD02B' }: JamGameCardProps) => {
    const [hovered, setHovered] = useState(false);
    const trailerInfo = useMemo(() => getTrailerInfo(game.trailerUrl), [game.trailerUrl]);
    const descriptionText = game.pitch || game.description;
    const prefersReducedMotion =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    return (
        <article
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
            className="group relative bg-vj-surface rounded-vj overflow-hidden border border-vj-border/70 hover:border-vj-cyan/70 focus-within:border-vj-yellow transition-all duration-300 hover:shadow-xl hover:-translate-y-0.5 flex flex-col"
        >
            {/* Cover image */}
            <div className="relative aspect-video overflow-hidden bg-vj-surface-2 flex-shrink-0">
                <CoverImage
                    src={game.imageHero || game.imageCover || game.imageUrl}
                    alt={game.title}
                    className="w-full h-full"
                    imgClassName="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />

                {hovered && !prefersReducedMotion && trailerInfo && (
                    trailerInfo.type === 'youtube' ? (
                        <iframe
                            src={`https://www.youtube.com/embed/${trailerInfo.id}?autoplay=1&mute=1&controls=0&modestbranding=1&showinfo=0&loop=1&playlist=${trailerInfo.id}&rel=0`}
                            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[130%] h-[130%] pointer-events-none opacity-0 transition-opacity duration-700 z-[5] max-w-none"
                            allow="autoplay; encrypted-media"
                            title={`${game.title} trailer`}
                            onLoad={(e) => {
                                if (e.target instanceof HTMLIFrameElement) {
                                    e.target.classList.remove('opacity-0');
                                    e.target.classList.add('opacity-100');
                                }
                            }}
                        />
                    ) : (
                        <video
                            src={trailerInfo.url}
                            autoPlay
                            muted
                            loop
                            playsInline
                            className="absolute inset-0 w-full h-full object-cover pointer-events-none opacity-0 transition-opacity duration-700 z-[5]"
                            onCanPlay={(e) => {
                                if (e.target instanceof HTMLVideoElement) {
                                    e.target.classList.remove('opacity-0');
                                    e.target.classList.add('opacity-100');
                                }
                            }}
                        />
                    )
                )}

                <div className="absolute inset-0 bg-gradient-to-t from-vj-bg-deep/80 via-transparent to-transparent z-[8] pointer-events-none" />

                {game.isHighlighted && (
                    <div className="absolute top-2.5 right-2.5 bg-vj-yellow px-2.5 py-1 rounded-vj-sm flex items-center gap-1.5 text-xs font-black text-vj-ink shadow-lg z-20 pointer-events-none">
                        <FontAwesomeIcon icon={faTrophy} className="text-xs" aria-hidden="true" />
                        Destacado
                    </div>
                )}
            </div>

            {/* Content */}
            <div className="p-4 flex flex-col gap-2 flex-1">
                <h3>
                    <button
                        type="button"
                        onClick={() => onGameClick?.(game)}
                        className="w-full text-left text-sm font-bold leading-tight text-vj-text transition-colors duration-200 line-clamp-2 cursor-pointer after:content-[''] after:absolute after:inset-0 after:z-10"
                        style={hovered ? { color: accentColor } : undefined}
                    >
                        {game.title}
                    </button>
                </h3>

                {game.developers?.length > 0 && (
                    <div className="flex items-center gap-1.5 min-w-0">
                        <FontAwesomeIcon icon={faUsers} className="text-vj-muted text-xs flex-shrink-0" aria-hidden="true" />
                        <p className="text-xs text-vj-muted truncate">
                            {Array.isArray(game.developers) ? game.developers.join(', ') : game.developers}
                        </p>
                    </div>
                )}

                {descriptionText ? (
                    <p className="text-xs text-vj-text-soft leading-relaxed flex-1 line-clamp-2">
                        {descriptionText}
                    </p>
                ) : <div className="flex-1" />}

                {game.genre?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                        {game.genre.slice(0, 3).map((genre) => (
                            <span key={genre} className="text-xs px-2 py-0.5 bg-vj-surface-2 text-vj-text-soft rounded-vj-sm border border-vj-border">
                                {genre}
                            </span>
                        ))}
                    </div>
                )}
            </div>

            {/* Accent bar at bottom */}
            <div
                className="h-0.5 transition-all duration-500 ease-out"
                style={{
                    width: hovered ? '100%' : '0%',
                    background: `linear-gradient(to right, ${accentColor}, transparent)`,
                }}
            />
        </article>
    );
};

export default memo(JamGameCard);
