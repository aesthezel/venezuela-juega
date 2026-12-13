import { memo } from 'preact/compat';
import { useState, useMemo } from 'preact/hooks';
import { Game } from '@/types';
import { useMeasure, useTextLayout, useGameStats } from '@/hooks';
import { useFireflyPresence } from '@/hooks/FireflyContext';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faHeart as faHeartSolid } from '@fortawesome/free-solid-svg-icons';
import { faHeart as faHeartReg } from '@fortawesome/free-regular-svg-icons';
import { CoverImage, StatusBadge } from '@/components';
import { getTrailerInfo } from '@/utils';

interface GameCardProps {
    game: Game;
    onClick: () => void;
    layout?: 'grid' | 'masonry';
}

const GameCard = ({ game, onClick, layout = 'grid' }: GameCardProps) => {
    // Real-time stats and activity via custom hook (prevents memory leaks and handles sync)
    const { totalHearts, hasLiked, toggleLike, isReady } = useGameStats(game.slug);
    
    const [isExpanded, setIsExpanded] = useState(false);
    const [isHovered, setIsHovered] = useState(false);
    const trailerInfo = useMemo(() => getTrailerInfo(game.trailerUrl), [game.trailerUrl]);
    const fireflyCount = useFireflyPresence(game.slug);

    const prefersReducedMotion =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const { ref: containerRef, width: containerWidth } = useMeasure<HTMLElement>();
    
    const { lineCount } = useTextLayout(game.description, containerWidth - 40, { // -40 for p-5 padding
        fontSize: 14,
        lineHeight: 20
    });

    const maskLines = layout === 'masonry' ? 6 : 2;
    const needsExpansion = lineCount > maskLines;

    const handleMouseEnter = () => setIsHovered(true);
    const handleMouseLeave = () => setIsHovered(false);

    const handleReadMoreClick = (e: MouseEvent) => {
        e.stopPropagation();
        setIsExpanded(prev => !prev);
    };

    const handleToggleLike = (e: MouseEvent) => {
        e.stopPropagation();
        toggleLike();
    };

    const showHoverTrailer = isHovered && !prefersReducedMotion && !!trailerInfo;
    const likeButtonLabel = !isReady
        ? `Iniciando conexión…${totalHearts > 0 ? ` · ${totalHearts}` : ''}`
        : `${hasLiked ? `Quitar me gusta a ${game.title}` : `Dar me gusta a ${game.title}`}${totalHearts > 0 ? ` · ${totalHearts}` : ''}`;

    return (
        <article
            ref={containerRef}
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
            className={`relative bg-vj-surface border overflow-hidden rounded-vj shadow-xl transition-all duration-300 hover:-translate-y-1 group flex flex-col focus-within:border-vj-yellow ${
                fireflyCount > 0
                    ? 'border-vj-cyan/50 ring-1 ring-vj-cyan/40'
                    : 'border-vj-border/60 hover:border-vj-cyan/60'
            }`}
            style={{
                contain: 'layout paint',
                contentVisibility: 'auto',
                containIntrinsicSize: '600px',
                ...(fireflyCount > 0 ? {
                    boxShadow: `0 0 ${Math.min(fireflyCount * 8, 30)}px rgba(34, 211, 238, ${Math.min(fireflyCount * 0.08, 0.3)})`,
                } : {})
            }}
        >
            {/* Firefly presence indicator */}
            {fireflyCount > 0 && (
                <div className="absolute top-2.5 left-2.5 z-20 pointer-events-none flex items-center gap-1.5 bg-vj-bg-deep/90 backdrop-blur-sm rounded-vj-sm px-2 py-1 border border-vj-cyan/40 shadow-[0_0_12px_rgba(34,211,238,0.2)]">
                    <span className="relative flex h-2 w-2" aria-hidden="true">
                        <span className="animate-ping motion-reduce:animate-none absolute inline-flex h-full w-full rounded-full bg-vj-cyan opacity-75" />
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-vj-cyan shadow-[0_0_6px_#22d3ee]" />
                    </span>
                    <span className="text-xs font-bold text-vj-cyan tracking-wide">{fireflyCount}</span>
                </div>
            )}

            <div className="relative aspect-video w-full overflow-hidden bg-vj-surface-2">
                <CoverImage
                    src={game.imageUrl}
                    alt={game.title}
                    className="w-full h-full object-cover block"
                    imgClassName="w-full h-full object-cover block transition-transform duration-500 group-hover:scale-105"
                    width={460}
                    height={259}
                />
                {showHoverTrailer && trailerInfo && (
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
                <div className="absolute top-2.5 right-2.5 z-20 pointer-events-none">
                    <StatusBadge status={game.status} size="xs" variant="solid" />
                </div>
                {layout !== 'masonry' && (
                    <div className="absolute inset-0 bg-vj-bg-deep/0 group-hover:bg-vj-bg-deep/35 transition-all duration-300 z-[8] pointer-events-none" />
                )}
            </div>

            <div className="p-5 flex flex-col flex-grow">
                <div className="flex justify-between items-start gap-3">
                    <h3 id={`game-title-${game.id}`} className="min-w-0 flex-1">
                        <button
                            type="button"
                            onClick={onClick}
                            className="w-full text-left text-xl font-bold text-vj-text hover:text-vj-yellow truncate block transition-colors cursor-pointer after:content-[''] after:absolute after:inset-0 after:z-10"
                        >
                            {game.title}
                        </button>
                    </h3>
                    <button
                        type="button"
                        onClick={handleToggleLike}
                        disabled={!isReady}
                        aria-pressed={hasLiked}
                        aria-label={likeButtonLabel}
                        className={`relative z-20 shrink-0 vj-hit-44 min-h-[36px] min-w-[44px] px-2.5 rounded-vj-sm inline-flex items-center justify-center gap-1.5 transition-all duration-300 group/like ${
                            hasLiked ? 'text-vj-red bg-vj-red/15' : 'text-vj-text-soft hover:text-vj-text hover:bg-vj-surface-2'
                        } ${!isReady ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
                        title={!isReady ? "Iniciando conexión..." : (hasLiked ? "Quitar me gusta" : "Me gusta")}
                    >
                        <span className="text-xs font-bold" aria-hidden="true">{totalHearts > 0 ? totalHearts : ''}</span>
                        <FontAwesomeIcon 
                            icon={hasLiked ? faHeartSolid : faHeartReg}
                            aria-hidden="true"
                            className={`text-base transition-transform duration-300 ${hasLiked ? "scale-110 drop-shadow-[0_0_8px_rgba(255,59,78,0.4)]" : "group-hover/like:scale-110"}`} 
                        />
                    </button>
                </div>
                
                <p
                    className={`text-vj-text-soft mt-2 text-sm leading-relaxed transition-all duration-300 ease-in-out ${isExpanded ? '' : (layout === 'masonry' ? 'line-clamp-[6]' : 'line-clamp-2')}`}
                >
                    {game.description}
                </p>

                {needsExpansion && (
                    <div className="mt-2">
                        <button
                            type="button"
                            onClick={handleReadMoreClick}
                            aria-expanded={isExpanded}
                            className="relative z-20 vj-hit-44 min-h-[36px] px-2 py-1 rounded-vj-sm text-xs font-bold text-vj-cyan hover:text-vj-yellow hover:underline inline-flex items-center transition-colors cursor-pointer"
                        >
                            {isExpanded ? 'Leer menos' : 'Leer más'}
                        </button>
                    </div>
                )}

                <div className="mt-auto pt-4 flex flex-wrap gap-2">
                    {game.genre.slice(0, 2).map(g => (
                        <span key={g} className="inline-flex items-center rounded-vj-sm border border-vj-border bg-vj-surface-2 text-vj-cyan text-xs font-bold uppercase tracking-wider px-2.5 py-1">
                            {g}
                        </span>
                    ))}
                </div>
            </div>
        </article>
    );
};

export default memo(GameCard);