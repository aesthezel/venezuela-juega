import { memo } from 'preact/compat';
import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faArrowRight,
    faBookOpen,
    faCalendarAlt,
    faChartBar,
    faChevronLeft,
    faChevronRight,
    faGamepad,
    faNewspaper,
    faPause,
    faPlay,
    faPlus,
    faStar,
    faTowerBroadcast,
    faTrophy,
} from '@fortawesome/free-solid-svg-icons';
import type { Game } from '@/types';
import type { JamEvent } from '@/features/jam/types';
import HeroMosaicBackdrop from '@/features/catalog/components/HeroMosaicBackdrop';
import { getGameCoverSrc } from '@/common/components/layout/header/headerData';
import { useSwipeGesture } from '@/common/hooks/useSwipeGesture';
import { prefetchRoute } from '@/utils/routePrefetch';
import { selectHomeFeaturedGames } from '../homeData';

interface HomeHeroProps {
    games: Game[];
    jamGames: Game[];
    activeJams: JamEvent[];
    isConfigLoading?: boolean;
    catalogEnabled: boolean;
    gameDetailEnabled?: boolean;
    jamsEnabled: boolean;
    calendarEnabled: boolean;
    blogEnabled: boolean;
    docsEnabled: boolean;
    streamsEnabled: boolean;
    chartsEnabled: boolean;
    addGameEnabled: boolean;
    isLoading?: boolean;
    onGameClick: (game: Game) => void;
    onNavigate: (path: string) => void;
}

const SLIDE_COUNT = 6;
const AUTO_ADVANCE_MS = 5000;

/**
 * Signed circular offset in [-floor(len/2), floor(len/2)] so cards wrap
 * cleanly around the front of the Apple Music / CoverFlow-style deck.
 */
function getDeckOffset(index: number, activeIndex: number, total: number): number {
    if (total <= 1) return 0;
    let diff = (index - activeIndex) % total;
    if (diff < 0) diff += total;
    if (diff > total / 2) diff -= total;
    return diff;
}

export const HomeHero = memo(({
    games,
    activeJams,
    isConfigLoading = false,
    catalogEnabled,
    gameDetailEnabled = true,
    jamsEnabled,
    calendarEnabled,
    blogEnabled,
    docsEnabled,
    streamsEnabled,
    chartsEnabled,
    addGameEnabled,
    isLoading = false,
    onGameClick,
    onNavigate,
}: HomeHeroProps) => {
    const sectionRef = useRef<HTMLElement>(null);
    const gridRef = useRef<HTMLDivElement>(null);
    const [activeIndex, setActiveIndex] = useState(0);
    const [isHoverOrFocusPaused, setIsHoverOrFocusPaused] = useState(false);
    const [isUserPaused, setIsUserPaused] = useState(false);
    const [isPageVisible, setIsPageVisible] = useState(
        () => typeof document === 'undefined' || !document.hidden
    );
    const [isInViewport, setIsInViewport] = useState(true);
    const [brokenCovers, setBrokenCovers] = useState<Record<string, boolean>>({});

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
    }, []);

    const heroSlides = useMemo(() => {
        const candidates = selectHomeFeaturedGames(games, 18);
        const withWorkingCovers = candidates.filter((g) => {
            const src = getGameCoverSrc(g);
            if (!src) return false;
            const key = String(g.uid || g.slug || g.id);
            return !brokenCovers[key];
        });
        const list = withWorkingCovers.length > 0 ? withWorkingCovers : candidates;
        return list.slice(0, SLIDE_COUNT);
    }, [games, brokenCovers]);

    // Clamp activeIndex when slide list changes
    useEffect(() => {
        if (heroSlides.length > 0 && activeIndex >= heroSlides.length) {
            setActiveIndex(0);
        }
    }, [heroSlides.length, activeIndex]);

    const goPrev = useCallback(() => {
        if (heroSlides.length <= 1) return;
        setActiveIndex((prev) => (prev - 1 + heroSlides.length) % heroSlides.length);
    }, [heroSlides.length]);

    const goNext = useCallback(() => {
        if (heroSlides.length <= 1) return;
        setActiveIndex((prev) => (prev + 1) % heroSlides.length);
    }, [heroSlides.length]);

    const { swipeHandlers, dragOffset, isDragging, isTouching } = useSwipeGesture({
        onSwipeLeft: goNext,
        onSwipeRight: goPrev,
        disabled: heroSlides.length <= 1,
        threshold: 36,
        maxDragOffset: 150,
    });

    const isPaused =
        isHoverOrFocusPaused || isUserPaused || isTouching || !isPageVisible || !isInViewport;

    // Auto-advance stacked deck (respects hover/touch pause & reduced-motion)
    useEffect(() => {
        if (heroSlides.length <= 1 || isPaused) return;
        const reducedMotion =
            typeof window !== 'undefined' &&
            window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        if (reducedMotion) return;

        const timer = window.setInterval(() => {
            setActiveIndex((prev) => (prev + 1) % heroSlides.length);
        }, AUTO_ADVANCE_MS);

        return () => window.clearInterval(timer);
    }, [heroSlides.length, isPaused]);

    const quickLinks = useMemo(
        () => [
            ...(calendarEnabled
                ? [{ path: '/calendar', label: 'Calendario', icon: faCalendarAlt }]
                : []),
            ...(chartsEnabled
                ? [{ path: '/charts', label: 'Métricas', icon: faChartBar }]
                : []),
            ...(addGameEnabled
                ? [{ path: '/add-game', label: 'Añadir juego', icon: faPlus }]
                : []),
            ...(blogEnabled
                ? [{ path: '/blog', label: 'Blog', icon: faNewspaper }]
                : []),
            ...(streamsEnabled
                ? [{ path: '/streams', label: 'Streams', icon: faTowerBroadcast }]
                : []),
            ...(docsEnabled
                ? [{ path: '/docs', label: 'Recursos', icon: faBookOpen }]
                : []),
        ],
        [calendarEnabled, chartsEnabled, addGameEnabled, blogEnabled, streamsEnabled, docsEnabled]
    );

    const handleCardClick = (game: Game, index: number) => {
        if (index !== activeIndex) {
            setActiveIndex(index);
            return;
        }
        if (gameDetailEnabled && game.slug) {
            onNavigate(`/game/${game.slug}`);
            return;
        }
        onGameClick(game);
    };

    return (
        <section
            ref={sectionRef}
            aria-label="Inicio de Venezuela Juega"
            className="relative w-full overflow-hidden border-b border-vj-hairline pt-6 md:pt-8 pb-6 md:pb-8"
        >
            {/* Original venezuelajuega.com tilted portrait mosaic backdrop with parallax */}
            <HeroMosaicBackdrop games={games} gridRef={gridRef} />

            <div className="relative z-10 container mx-auto px-4 sm:px-6 flex flex-col items-center gap-3">
                {/* Main Hero Content over the mosaic (no heavy opaque card hiding the mosaic) */}
                <div
                    onMouseEnter={() => setIsHoverOrFocusPaused(true)}
                    onMouseLeave={() => setIsHoverOrFocusPaused(false)}
                    onFocusIn={() => setIsHoverOrFocusPaused(true)}
                    onFocusOut={(event: FocusEvent) => {
                        const next = event.relatedTarget as Node | null;
                        if (!next || !(event.currentTarget as HTMLElement).contains(next)) {
                            setIsHoverOrFocusPaused(false);
                        }
                    }}
                    className="relative w-full min-h-[420px] lg:min-h-[460px] rounded-vj overflow-hidden flex flex-col lg:flex-row items-stretch"
                >
                    {/* Subtle left-side readability gradient behind copy without hiding mosaic */}
                    <div
                        className="pointer-events-none absolute inset-0"
                        style={{
                            background:
                                'linear-gradient(90deg, rgba(20,21,25,0.88) 0%, rgba(20,21,25,0.62) 48%, rgba(20,21,25,0.12) 78%, transparent 100%)',
                        }}
                        aria-hidden="true"
                    />
                    <div
                        className="pointer-events-none absolute inset-0 lg:hidden"
                        style={{
                            background:
                                'linear-gradient(180deg, rgba(20,21,25,0.92) 0%, rgba(20,21,25,0.72) 65%, rgba(20,21,25,0.94) 100%)',
                        }}
                        aria-hidden="true"
                    />

                    {/* Left Column: Hero Copy */}
                    <div className="relative z-10 w-full lg:w-[54%] max-w-[600px] px-6 sm:px-10 lg:px-12 py-8 lg:py-0 flex flex-col justify-center gap-4">
                        <p className="text-xs font-mono font-medium text-vj-muted">
                            Archivo comunitario desde 2020
                        </p>

                        <h1 className="text-[length:var(--vj-text-display)] font-semibold leading-[1.06] tracking-[-0.025em] text-vj-text text-balance">
                            Explora los videojuegos hechos en Venezuela
                        </h1>

                        <p className="text-base sm:text-lg leading-[1.55] text-vj-text-soft max-w-lg">
                            Archivo vivo, estudios, Game Jams y lanzamientos de la comunidad local en un solo lugar.
                        </p>

                        {/* Primary & Secondary CTAs */}
                        {isConfigLoading ? (
                            <div
                                className="flex flex-wrap items-center gap-3"
                                aria-label="Cargando accesos principales"
                            >
                                <div className="skeleton h-11 w-48 rounded-vj-sm opacity-45" />
                                <div className="skeleton h-11 w-40 rounded-vj-sm opacity-35" />
                            </div>
                        ) : (
                            (catalogEnabled || jamsEnabled) && (
                                <div className="flex flex-wrap items-center gap-3 pt-1">
                                    {catalogEnabled && (
                                        <button
                                            type="button"
                                            onClick={() => onNavigate('/games')}
                                            onMouseEnter={() => prefetchRoute('/games')}
                                            onFocus={() => prefetchRoute('/games')}
                                            className="h-11 px-5 rounded-vj-sm bg-vj-yellow hover:bg-[#f5c61d] active:scale-[0.98] text-vj-ink font-semibold text-sm flex items-center gap-2 transition-[background-color,transform] duration-150 cursor-pointer"
                                        >
                                            <FontAwesomeIcon
                                                icon={faGamepad}
                                                className="text-sm"
                                                aria-hidden="true"
                                            />
                                            <span>Explorar catálogo</span>
                                            {games.length > 0 && (
                                                <span className="px-1.5 py-0.5 rounded-md bg-vj-ink/12 text-vj-ink text-xs font-mono font-medium tabular-nums">
                                                    {games.length}
                                                </span>
                                            )}
                                        </button>
                                    )}

                                    {jamsEnabled && (
                                        <button
                                            type="button"
                                            onClick={() => onNavigate('/jams')}
                                            onMouseEnter={() => prefetchRoute('/jams')}
                                            onFocus={() => prefetchRoute('/jams')}
                                            className="h-11 px-5 rounded-vj-sm bg-vj-surface-2 hover:bg-[#2b2e37] active:scale-[0.98] border border-vj-border text-vj-text font-medium text-sm flex items-center gap-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] transition-[background-color,border-color,transform] duration-150 cursor-pointer"
                                        >
                                            <FontAwesomeIcon
                                                icon={faTrophy}
                                                className="text-vj-muted text-sm"
                                                aria-hidden="true"
                                            />
                                            <span>Ver Game Jams</span>
                                            {activeJams.length > 0 && (
                                                <span className="text-xs font-mono font-medium text-vj-lime tabular-nums">
                                                    {activeJams.length}
                                                </span>
                                            )}
                                        </button>
                                    )}
                                </div>
                            )
                        )}

                        {/* Quick Links inline row */}
                        {!isConfigLoading && quickLinks.length > 0 && (
                            <nav
                                aria-label="Accesos rápidos a secciones"
                                className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1"
                            >
                                {quickLinks.map((link) => (
                                    <button
                                        key={link.path}
                                        type="button"
                                        onClick={() => onNavigate(link.path)}
                                        onMouseEnter={() => prefetchRoute(link.path)}
                                        onFocus={() => prefetchRoute(link.path)}
                                        className="vj-hit-44 inline-flex items-center gap-2 min-h-[32px] py-1 rounded-vj-sm text-sm font-medium text-vj-muted hover:text-vj-text transition-colors cursor-pointer"
                                    >
                                        <FontAwesomeIcon
                                            icon={link.icon}
                                            className="text-xs opacity-80"
                                            aria-hidden="true"
                                        />
                                        <span>{link.label}</span>
                                    </button>
                                ))}
                            </nav>
                        )}
                    </div>

                    {/* Right Column: Apple Music / CoverFlow Stacked Card Slider */}
                    <div className="relative z-10 flex-1 min-h-[290px] lg:min-h-0 flex flex-col items-center justify-center gap-4 px-6 pb-7 lg:py-6 lg:pr-10 lg:pl-2">
                        {isLoading && heroSlides.length === 0 ? (
                            <div className="skeleton w-full max-w-[340px] h-[250px] rounded-vj opacity-40" />
                        ) : heroSlides.length > 0 ? (
                            <div
                                className="relative w-full max-w-[440px] h-[255px] sm:h-[285px] lg:h-[310px] flex items-center justify-center select-none touch-pan-y"
                                style={{ perspective: '1100px' }}
                                role="region"
                                aria-roledescription="carousel"
                                aria-label="Juegos destacados en portada"
                                data-testid="hero-stacked-slider"
                                {...swipeHandlers}
                                onKeyDown={(e) => {
                                    if (e.key === 'ArrowLeft') {
                                        e.preventDefault();
                                        goPrev();
                                    } else if (e.key === 'ArrowRight') {
                                        e.preventDefault();
                                        goNext();
                                    }
                                }}
                            >
                                {heroSlides.map((game, index) => {
                                    const offset = getDeckOffset(index, activeIndex, heroSlides.length);
                                    const absOffset = Math.abs(offset);
                                    const isVisible = absOffset <= 2;
                                    const isActive = offset === 0;
                                    const key = String(game.uid || game.slug || game.id);
                                    const coverSrc = getGameCoverSrc(game);
                                    const developerName = game.developers?.[0] || 'Desarrollo venezolano';

                                    // Apple Music / CoverFlow stacked card geometry
                                    const translateX =
                                        offset === 0
                                            ? 0
                                            : offset > 0
                                              ? 26 + (offset - 1) * 20
                                              : -22 + (offset + 1) * 16;
                                    const scale = isActive ? 1 : absOffset === 1 ? 0.89 : 0.78;
                                    const rotateY =
                                        offset === 0 ? 0 : offset > 0 ? -12 - (offset - 1) * 4 : 12;
                                    const opacity = !isVisible
                                        ? 0
                                        : isActive
                                          ? 1
                                          : absOffset === 1
                                            ? 0.72
                                            : 0.4;
                                    const zIndex = 30 - absOffset * 10;

                                    const dragShiftPx = isDragging
                                        ? isActive
                                            ? dragOffset
                                            : dragOffset * 0.45
                                        : 0;
                                    const dragRotateY = isDragging && isActive ? dragOffset * -0.06 : 0;

                                    return (
                                        <button
                                            key={key}
                                            type="button"
                                            onClick={() => handleCardClick(game, index)}
                                            onMouseEnter={() => {
                                                if (isActive && gameDetailEnabled && game.slug) {
                                                    prefetchRoute(`/game/${game.slug}`);
                                                }
                                            }}
                                            onFocus={() => {
                                                if (isActive && gameDetailEnabled && game.slug) {
                                                    prefetchRoute(`/game/${game.slug}`);
                                                }
                                            }}
                                            tabIndex={isActive ? 0 : -1}
                                            aria-label={isActive ? undefined : `Mostrar ${game.title} en el slider`}
                                            aria-current={isActive ? 'true' : undefined}
                                            className={`group absolute w-[76%] sm:w-[74%] h-[236px] sm:h-[264px] lg:h-[284px] rounded-vj overflow-hidden border text-left ${
                                                isDragging
                                                    ? 'transition-none'
                                                    : 'transition-[transform,opacity,border-color] duration-400 ease-[cubic-bezier(0.22,1,0.36,1)]'
                                            } cursor-pointer ${
                                                isActive
                                                    ? 'border-vj-border shadow-[0_24px_48px_-12px_rgba(0,0,0,0.75)]'
                                                    : 'border-vj-hairline shadow-[0_12px_28px_-12px_rgba(0,0,0,0.6)] hover:border-vj-border'
                                            }`}
                                            style={{
                                                transform: `translateX(calc(${translateX}% + ${dragShiftPx}px)) scale(${scale}) rotateY(${rotateY + dragRotateY}deg)`,
                                                opacity,
                                                zIndex,
                                                pointerEvents: isVisible ? 'auto' : 'none',
                                                transformStyle: 'preserve-3d',
                                            }}
                                        >
                                            <div className="relative w-full h-full bg-vj-bg-deep">
                                                {coverSrc && !brokenCovers[key] ? (
                                                    <img
                                                        src={coverSrc}
                                                        alt=""
                                                        draggable={false}
                                                        loading={isActive ? 'eager' : 'lazy'}
                                                        decoding="async"
                                                        onError={() =>
                                                            setBrokenCovers((prev) => ({
                                                                ...prev,
                                                                [key]: true,
                                                            }))
                                                        }
                                                        className="w-full h-full object-cover"
                                                    />
                                                ) : (
                                                    <div className="w-full h-full flex items-center justify-center bg-vj-surface-2">
                                                        <FontAwesomeIcon
                                                            icon={faGamepad}
                                                            className="text-3xl text-vj-muted/50"
                                                            aria-hidden="true"
                                                        />
                                                    </div>
                                                )}

                                                {/* Card bottom gradient for readable title/studio */}
                                                <div
                                                    className="pointer-events-none absolute inset-0"
                                                    style={{
                                                        background:
                                                            'linear-gradient(180deg, rgba(14,15,18,0.08) 0%, rgba(14,15,18,0.22) 50%, rgba(14,15,18,0.94) 100%)',
                                                    }}
                                                    aria-hidden="true"
                                                />

                                                {isActive && game.isHighlighted && (
                                                    <span className="absolute top-3 left-3 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-vj-yellow text-vj-ink text-xs font-semibold">
                                                        <FontAwesomeIcon
                                                            icon={faStar}
                                                            className="text-[11px]"
                                                            aria-hidden="true"
                                                        />
                                                        Destacado
                                                    </span>
                                                )}

                                                {isActive && (
                                                    <div className="absolute bottom-0 inset-x-0 p-4 flex items-end justify-between gap-3">
                                                        <div className="min-w-0">
                                                            <h2 className="text-base sm:text-lg font-semibold text-vj-text leading-snug line-clamp-2 group-hover:text-vj-yellow transition-colors">
                                                                {game.title}
                                                            </h2>
                                                            <p className="text-xs text-vj-text-soft truncate mt-0.5">
                                                                {' '}{developerName}
                                                            </p>
                                                        </div>
                                                        <span className="shrink-0 w-8 h-8 rounded-md bg-vj-yellow text-vj-ink flex items-center justify-center">
                                                            <FontAwesomeIcon
                                                                icon={faArrowRight}
                                                                className="text-xs"
                                                                aria-hidden="true"
                                                            />
                                                        </span>
                                                    </div>
                                                )}
                                            </div>
                                        </button>
                                    );
                                })}

                                {/* Subtle Prev / Next Deck Controls */}
                                {heroSlides.length > 1 && (
                                    <>
                                        <button
                                            type="button"
                                            onClick={goPrev}
                                            aria-label="Juego anterior en el slider"
                                            className="vj-hit-44 absolute left-0 top-1/2 -translate-y-1/2 z-40 w-10 h-10 rounded-vj-sm bg-vj-bg-deep/85 hover:bg-vj-surface-2 border border-vj-border hover:border-vj-yellow text-vj-text flex items-center justify-center backdrop-blur-sm transition-colors cursor-pointer"
                                        >
                                            <FontAwesomeIcon
                                                icon={faChevronLeft}
                                                className="text-xs"
                                                aria-hidden="true"
                                            />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={goNext}
                                            aria-label="Siguiente juego en el slider"
                                            className="vj-hit-44 absolute right-0 top-1/2 -translate-y-1/2 z-40 w-10 h-10 rounded-vj-sm bg-vj-bg-deep/85 hover:bg-vj-surface-2 border border-vj-border hover:border-vj-yellow text-vj-text flex items-center justify-center backdrop-blur-sm transition-colors cursor-pointer"
                                        >
                                            <FontAwesomeIcon
                                                icon={faChevronRight}
                                                className="text-xs"
                                                aria-hidden="true"
                                            />
                                        </button>
                                    </>
                                )}
                            </div>
                        ) : null}

                        {/* Hero Pagination Dash Bar + Pause/Play Control */}
                        {heroSlides.length > 1 && (
                            <div className="flex items-center justify-center gap-2">
                                <div
                                    className="flex items-center justify-center gap-1"
                                    role="tablist"
                                    aria-label="Seleccionar diapositiva destacada"
                                >
                                    {heroSlides.map((game, index) => {
                                        const isCurrent = index === activeIndex;
                                        return (
                                            <button
                                                key={String(game.uid || game.slug || game.id)}
                                                type="button"
                                                role="tab"
                                                aria-selected={isCurrent}
                                                aria-label={`Ver ${game.title}`}
                                                onClick={() => setActiveIndex(index)}
                                                className="vj-hit-44 min-w-[28px] min-h-[28px] inline-flex items-center justify-center rounded-vj-sm cursor-pointer"
                                            >
                                                <span
                                                    aria-hidden="true"
                                                    className={`block h-1 rounded-vj-sm transition-colors duration-300 ${
                                                        isCurrent
                                                            ? 'w-6 bg-vj-yellow'
                                                            : 'w-4 bg-vj-border hover:bg-vj-muted'
                                                    }`}
                                                />
                                            </button>
                                        );
                                    })}
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setIsUserPaused((prev) => !prev)}
                                    aria-pressed={isUserPaused}
                                    aria-label={isUserPaused ? 'Reanudar carrusel de portada' : 'Pausar carrusel de portada'}
                                    className="vj-hit-44 min-w-[28px] min-h-[28px] px-2 rounded-vj-sm bg-vj-surface/80 hover:bg-vj-surface-2 border border-vj-border hover:border-vj-yellow text-vj-text-soft hover:text-vj-text inline-flex items-center justify-center transition-colors cursor-pointer"
                                >
                                    <FontAwesomeIcon
                                        icon={isUserPaused ? faPlay : faPause}
                                        className="text-xs"
                                        aria-hidden="true"
                                    />
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </section>
    );
});

export default HomeHero;
