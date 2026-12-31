import { useState, useEffect, useCallback, useMemo, useRef } from 'preact/hooks';
import { Game } from '@/types';
import HighlightCard from './HighlightCard';
import { IndicatorLeftIcon, IndicatorRightIcon } from '@/components/icons';
import { useSwipeGesture } from '@/common/hooks/useSwipeGesture';

interface HighlightsProps {
    games: Game[];
    onGameClick: (game: Game) => void;
}

const Highlights = ({ games, onGameClick }: HighlightsProps) => {
    const highlightedGames = useMemo(() =>
            games.filter(game => game.isHighlighted === true),
        [games]
    );

    const prefersReducedMotion =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const sectionRef = useRef<HTMLElement>(null);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [isUserPaused, setIsUserPaused] = useState(prefersReducedMotion);
    const [isHoverOrFocusPaused, setIsHoverOrFocusPaused] = useState(false);
    const [isPageVisible, setIsPageVisible] = useState(
        () => typeof document === 'undefined' || !document.hidden
    );
    const [isInViewport, setIsInViewport] = useState(true);

    const hasMultipleGames = highlightedGames.length > 1;

    useEffect(() => {
        if (typeof document === 'undefined') return;
        const handleVisibilityChange = () => {
            setIsPageVisible(!document.hidden);
        };
        document.addEventListener('visibilitychange', handleVisibilityChange);
        return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
    }, []);

    useEffect(() => {
        const el = sectionRef.current;
        if (!el || typeof IntersectionObserver === 'undefined') return;
        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry) setIsInViewport(entry.isIntersecting);
            },
            { threshold: 0.1 }
        );
        observer.observe(el);
        return () => observer.disconnect();
    }, [highlightedGames.length]);
    const safeIndex =
        highlightedGames.length > 0
            ? Math.min(currentIndex, highlightedGames.length - 1)
            : 0;

    useEffect(() => {
        if (currentIndex !== safeIndex) {
            setCurrentIndex(safeIndex);
        }
    }, [currentIndex, safeIndex]);

    const goToNext = useCallback(() => {
        if (!hasMultipleGames) return;
        setCurrentIndex(prevIndex => (prevIndex >= highlightedGames.length - 1 ? 0 : prevIndex + 1));
    }, [highlightedGames.length, hasMultipleGames]);

    const goToPrevious = useCallback(() => {
        if (!hasMultipleGames) return;
        setCurrentIndex(prevIndex => (prevIndex <= 0 ? highlightedGames.length - 1 : prevIndex - 1));
    }, [highlightedGames.length, hasMultipleGames]);

    const { swipeHandlers, dragOffset, isDragging, isTouching } = useSwipeGesture({
        onSwipeLeft: goToNext,
        onSwipeRight: goToPrevious,
        disabled: !hasMultipleGames,
        threshold: 40,
    });

    const isPaused =
        isUserPaused || isHoverOrFocusPaused || isTouching || !isPageVisible || !isInViewport;

    useEffect(() => {
        if (!hasMultipleGames || isPaused) return;
        const timer = setInterval(goToNext, 5000);
        return () => clearInterval(timer);
    }, [hasMultipleGames, isPaused, goToNext]);

    if (highlightedGames.length === 0) {
        return null;
    }

    return (
        <section ref={sectionRef} className="mb-12" aria-labelledby="highlights-title">
            <div className="flex items-center justify-between gap-3 mb-3">
                <h2 id="highlights-title" className="text-[length:var(--vj-text-h3)] font-semibold text-vj-text tracking-tight">
                    Juegos destacados
                </h2>
                {hasMultipleGames && (
                    <button
                        type="button"
                        onClick={() => setIsUserPaused(prev => !prev)}
                        aria-pressed={isUserPaused}
                        aria-label={isUserPaused ? 'Reanudar destacados' : 'Pausar destacados'}
                        className="vj-hit-44 min-h-[36px] px-3 rounded-vj-sm border border-vj-border bg-vj-surface-2 hover:border-vj-yellow text-vj-text text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                        {isUserPaused ? (
                            <>
                                <svg className="w-3.5 h-3.5 text-vj-yellow" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                    <path d="M8 5v14l11-7z" />
                                </svg>
                                <span>Reanudar</span>
                            </>
                        ) : (
                            <>
                                <svg className="w-3.5 h-3.5 text-vj-cyan" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                    <path d="M6 5h4v14H6zm8 0h4v14h-4z" />
                                </svg>
                                <span>Pausar</span>
                            </>
                        )}
                    </button>
                )}
            </div>

            <div
                className="relative group touch-pan-y select-none"
                role="region"
                aria-roledescription="carousel"
                aria-label="Carrusel de juegos destacados"
                data-testid="highlights-slider"
                onMouseEnter={() => setIsHoverOrFocusPaused(true)}
                onMouseLeave={() => setIsHoverOrFocusPaused(false)}
                onFocusCapture={() => setIsHoverOrFocusPaused(true)}
                onBlurCapture={() => setIsHoverOrFocusPaused(false)}
                onKeyDown={(e) => {
                    if (e.key === 'ArrowLeft') {
                        e.preventDefault();
                        goToPrevious();
                    } else if (e.key === 'ArrowRight') {
                        e.preventDefault();
                        goToNext();
                    }
                }}
                {...swipeHandlers}
            >
                <div className="w-full h-60 sm:h-64 overflow-hidden rounded-vj border border-vj-border/60 bg-vj-surface">
                    <div
                        className={`flex h-full ${
                            isDragging
                                ? 'transition-none'
                                : 'transition-transform duration-700 ease-in-out motion-reduce:transition-none'
                        }`}
                        style={{
                            transform: isDragging
                                ? `translateX(calc(-${safeIndex * 100}% + ${dragOffset}px))`
                                : `translateX(-${safeIndex * 100}%)`,
                        }}
                    >
                        {highlightedGames.map(game => (
                            <div key={game.id} className="w-full h-full flex-shrink-0">
                                <HighlightCard game={game} onClick={onGameClick} fullWidth />
                            </div>
                        ))}
                    </div>
                </div>

                {hasMultipleGames && (
                    <>
                        <button
                            type="button"
                            onClick={goToPrevious}
                            className="absolute top-1/2 left-2 md:-left-5 -translate-y-1/2 z-10 w-11 h-11 rounded-vj-sm bg-vj-bg-deep/90 hover:bg-vj-surface-2 border border-vj-border hover:border-vj-yellow text-vj-text flex items-center justify-center shadow-lg transition-colors cursor-pointer"
                            aria-label="Juego destacado anterior"
                        >
                            <span aria-hidden="true">
                                <IndicatorLeftIcon />
                            </span>
                        </button>

                        <button
                            type="button"
                            onClick={goToNext}
                            className="absolute top-1/2 right-2 md:-right-5 -translate-y-1/2 z-10 w-11 h-11 rounded-vj-sm bg-vj-bg-deep/90 hover:bg-vj-surface-2 border border-vj-border hover:border-vj-yellow text-vj-text flex items-center justify-center shadow-lg transition-colors cursor-pointer"
                            aria-label="Siguiente juego destacado"
                        >
                            <span aria-hidden="true">
                                <IndicatorRightIcon />
                            </span>
                        </button>

                        <div className="absolute bottom-1 left-1/2 -translate-x-1/2 flex z-10">
                            {highlightedGames.map((_, index) => (
                                <button
                                    key={index}
                                    type="button"
                                    onClick={() => setCurrentIndex(index)}
                                    className="w-11 h-11 flex items-center justify-center cursor-pointer"
                                    aria-current={safeIndex === index ? 'true' : undefined}
                                    aria-label={`Ir al juego ${index + 1}`}
                                >
                                    <span
                                        className={`block h-2.5 rounded-vj-sm transition-colors duration-300 ${
                                            safeIndex === index ? 'w-5 bg-vj-yellow' : 'w-2.5 bg-vj-muted/70 hover:bg-vj-text-soft'
                                        }`}
                                    />
                                </button>
                            ))}
                        </div>
                    </>
                )}
            </div>
        </section>
    );
};

export default Highlights;