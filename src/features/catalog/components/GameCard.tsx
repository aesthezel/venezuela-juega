import { memo } from 'preact/compat';
import { useState, useMemo, useRef, useEffect, useCallback } from 'preact/hooks';
import { Game } from '@/types';
import { useGameStats } from '../hooks/useGameStats';
import { useFireflyPresence } from '@/hooks/FireflyContext';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faHeart as faHeartSolid } from '@fortawesome/free-solid-svg-icons';
import { faHeart as faHeartReg } from '@fortawesome/free-regular-svg-icons';
import { CoverImage, StatusBadge } from '@/components';
import { getTrailerInfo } from '@/utils';

const HOVER_TRAILER_DEBOUNCE_MS = 400;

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
    const hoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const trailerInfo = useMemo(() => getTrailerInfo(game.trailerUrl), [game.trailerUrl]);
    const fireflyCount = useFireflyPresence(game.slug);

    const prefersReducedMotion =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Lightweight length / line-break check instead of ResizeObserver + Canvas 2D pretext
    const needsExpansion = useMemo(() => {
        const desc = game.description?.trim();
        if (!desc) return false;
        const maxLines = layout === 'masonry' ? 6 : 2;
        const charThreshold = layout === 'masonry' ? 240 : 90;
        if (desc.length > charThreshold) return true;
        let lineBreaks = 0;
        for (let i = 0; i < desc.length; i++) {
            if (desc.charCodeAt(i) === 10) {
                lineBreaks += 1;
                if (lineBreaks >= maxLines) return true;
            }
        }
        return false;
    }, [game.description, layout]);

    useEffect(() => {
        return () => {
            if (hoverTimerRef.current !== null) {
                clearTimeout(hoverTimerRef.current);
                hoverTimerRef.current = null;
            }
        };
    }, []);

    const handleMouseEnter = useCallback(() => {
        if (!trailerInfo || prefersReducedMotion) return;
        if (hoverTimerRef.current !== null) clearTimeout(hoverTimerRef.current);
        hoverTimerRef.current = setTimeout(() => {
            hoverTimerRef.current = null;
            setIsHovered(true);
        }, HOVER_TRAILER_DEBOUNCE_MS);
    }, [trailerInfo, prefersReducedMotion]);

    const handleMouseLeave = useCallback(() => {
        if (hoverTimerRef.current !== null) {
            clearTimeout(hoverTimerRef.current);
            hoverTimerRef.current = null;
        }
        setIsHovered(false);
    }, []);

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
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
            className={`relative bg-vj-surface border overflow-hidden rounded-vj transition-colors duration-150 group flex flex-col focus-within:border-vj-yellow ${
                fireflyCount > 0
                    ? 'border-vj-cyan/50'
                    : 'border-vj-hairline hover:border-vj-border'
            }`}
            style={{
                contain: 'layout paint',
                contentVisibility: 'auto',
                containIntrinsicSize: '600px',
            }}
        >
            {/* Firefly presence indicator */}
            {fireflyCount > 0 && (
                <div className="absolute top-2.5 left-2.5 z-20 pointer-events-none flex items-center gap-1.5 bg-vj-bg-deep/90 rounded-md px-2 py-1 border border-vj-hairline">
                    <span className="inline-flex rounded-full h-1.5 w-1.5 bg-vj-cyan" aria-hidden="true" />
                    <span className="text-xs font-mono font-medium text-vj-text tabular-nums">{fireflyCount}</span>
                </div>
            )}

            <div className="relative aspect-video w-full overflow-hidden bg-vj-surface-2">
                <CoverImage
                    src={game.imageUrl}
                    alt={game.title}
                    className="w-full h-full object-cover block"
                    imgClassName="w-full h-full object-cover block"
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
                    <div className="absolute inset-0 bg-vj-bg-deep/0 group-hover:bg-vj-bg-deep/25 transition-colors duration-200 z-[8] pointer-events-none" />
                )}
            </div>

            <div className="p-5 flex flex-col flex-grow">
                <div className="flex justify-between items-start gap-3">
                    <h3 id={`game-title-${game.id}`} className="min-w-0 flex-1">
                        <button
                            type="button"
                            onClick={onClick}
                            className="w-full text-left text-lg font-semibold text-vj-text hover:text-vj-yellow truncate block transition-colors cursor-pointer after:content-[''] after:absolute after:inset-0 after:z-10"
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
                        className={`relative z-20 shrink-0 vj-hit-44 min-h-[36px] min-w-[44px] px-2.5 rounded-vj-sm inline-flex items-center justify-center gap-1.5 transition-colors duration-150 ${
                            hasLiked ? 'text-vj-red bg-vj-red/12' : 'text-vj-text-soft hover:text-vj-text hover:bg-vj-surface-2'
                        } ${!isReady ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
                        title={!isReady ? "Iniciando conexión..." : (hasLiked ? "Quitar me gusta" : "Me gusta")}
                    >
                        <span className="text-xs font-mono font-medium tabular-nums" aria-hidden="true">{totalHearts > 0 ? totalHearts : ''}</span>
                        <FontAwesomeIcon 
                            icon={hasLiked ? faHeartSolid : faHeartReg}
                            aria-hidden="true"
                            className="text-sm"
                        />
                    </button>
                </div>
                
                <p
                    className={`text-vj-text-soft mt-2 text-sm leading-relaxed ${isExpanded ? '' : (layout === 'masonry' ? 'line-clamp-[6]' : 'line-clamp-2')}`}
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
                        <span key={g} className="inline-flex items-center rounded-vj-sm border border-vj-border bg-vj-surface-2 text-vj-cyan text-xs font-bold tracking-[0.01em] px-2.5 py-1">
                            {g}
                        </span>
                    ))}
                </div>
            </div>
        </article>
    );
};

export default memo(GameCard);