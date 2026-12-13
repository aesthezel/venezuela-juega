import { useCallback, useEffect, useState } from 'preact/hooks';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faChevronLeft,
    faChevronRight,
    faCircleCheck,
    faEye,
    faFire,
    faGamepad,
    faPause,
    faPlay,
    faStar,
    faTrophy,
    faUsers,
} from '@fortawesome/free-solid-svg-icons';
import type { Game } from '@/types';
import { useSwipeGesture } from '@/common/hooks/useSwipeGesture';
import { STREAM_CATEGORIES, type StreamItem } from '../types';
import StreamPlatformBadge from './StreamPlatformBadge';

interface StreamsHeroSliderProps {
    slides: StreamItem[];
    gamesBySlug: Map<string, Game>;
    onSelectStream: (stream: StreamItem) => void;
    onGameClick?: (game: Game) => void;
}

function getCategoryLabel(category: StreamItem['category']): string {
    return STREAM_CATEGORIES.find((c) => c.value === category)?.label ?? category;
}

function getInitials(name: string): string {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'VJ';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

const AUTO_ADVANCE_MS = 7000;

const StreamsHeroSlider = ({
    slides,
    gamesBySlug,
    onSelectStream,
    onGameClick,
}: StreamsHeroSliderProps) => {
    const [activeIndex, setActiveIndex] = useState(0);
    const [isPaused, setIsPaused] = useState(false);
    const [isPausedManually, setIsPausedManually] = useState(false);

    useEffect(() => {
        if (slides.length === 0) {
            setActiveIndex(0);
            return;
        }
        if (activeIndex >= slides.length) {
            setActiveIndex(0);
        }
    }, [slides.length, activeIndex]);

    const goPrev = useCallback(() => {
        if (slides.length <= 1) return;
        setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length);
    }, [slides.length]);

    const goNext = useCallback(() => {
        if (slides.length <= 1) return;
        setActiveIndex((prev) => (prev + 1) % slides.length);
    }, [slides.length]);

    const { swipeHandlers, dragOffset, isDragging, isTouching } = useSwipeGesture({
        onSwipeLeft: goNext,
        onSwipeRight: goPrev,
        disabled: slides.length <= 1,
        threshold: 40,
        maxDragOffset: 100,
        resistance: 0.45,
    });

    useEffect(() => {
        if (slides.length <= 1 || isPaused || isPausedManually || isTouching) return;
        if (
            typeof window !== 'undefined' &&
            typeof window.matchMedia === 'function' &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ) {
            return;
        }
        const timer = setInterval(() => {
            setActiveIndex((prev) => (prev + 1) % slides.length);
        }, AUTO_ADVANCE_MS);
        return () => clearInterval(timer);
    }, [slides.length, isPaused, isPausedManually, isTouching]);

    if (slides.length === 0) return null;

    const safeIndex = activeIndex < slides.length ? activeIndex : 0;
    const current = slides[safeIndex];
    const linkedGame = current.gameSlug
        ? gamesBySlug.get(current.gameSlug.toLowerCase())
        : undefined;
    const coverImageUrl = linkedGame?.imageUrl || undefined;
    const siteViewers = current.siteViewerCount ?? 0;
    const externalViewers = current.viewerCount ?? 0;

    return (
        <section
            aria-label="Escaparate de transmisiones destacadas y más vistas"
            aria-roledescription="carousel"
            data-testid="streams-hero-slider"
            onMouseEnter={() => setIsPaused(true)}
            onMouseLeave={() => setIsPaused(false)}
            onFocusCapture={() => setIsPaused(true)}
            onBlurCapture={() => setIsPaused(false)}
            onKeyDown={(e) => {
                if (e.key === 'ArrowLeft') {
                    e.preventDefault();
                    goPrev();
                } else if (e.key === 'ArrowRight') {
                    e.preventDefault();
                    goNext();
                }
            }}
            {...swipeHandlers}
            className="relative rounded-vj border border-surface-700 bg-base-200/80 overflow-hidden shadow-2xl touch-pan-y"
        >
            {/* Ambient background */}
            <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
                {coverImageUrl ? (
                    <img
                        src={coverImageUrl}
                        alt=""
                        className="w-full h-full object-cover opacity-20 scale-110 blur-2xl"
                    />
                ) : null}
                <div
                    className={`absolute inset-0 bg-gradient-to-br ${
                        current.thumbnailGradient || 'from-accent-teal/20 via-base-200/90 to-base-100'
                    }`}
                />
                <div className="absolute inset-0 bg-gradient-to-r from-base-100/95 via-base-100/85 to-base-100/60" />
            </div>

            <div className="relative z-10 p-5 sm:p-7 lg:p-8 space-y-6">
                {/* Top Header Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-base-100/85 border border-surface-700 text-xs font-black text-white uppercase tracking-wider">
                            <FontAwesomeIcon icon={faFire} className="text-brand-gold" aria-hidden="true" />
                            <span>Destacados y más vistos</span>
                        </span>
                        <span className="text-xs text-base-content/65 hidden sm:inline">
                            Haz clic en una transmisión para abrir el reproductor y el chat en vivo
                        </span>
                    </div>

                    {slides.length > 1 && (
                        <div className="flex items-center gap-2">
                            <span className="text-xs font-mono text-base-content/60 tabular-nums">
                                {safeIndex + 1} / {slides.length}
                            </span>
                            <button
                                type="button"
                                onClick={() => setIsPausedManually((paused) => !paused)}
                                aria-label={
                                    isPausedManually
                                        ? 'Reanudar rotación automática de transmisiones'
                                        : 'Pausar rotación automática de transmisiones'
                                }
                                aria-pressed={isPausedManually}
                                className="min-w-11 min-h-11 rounded-vj-sm border border-surface-700 bg-base-100/80 hover:border-accent-teal/60 hover:text-white text-base-content/80 flex items-center justify-center transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal"
                            >
                                <FontAwesomeIcon
                                    icon={isPausedManually ? faPlay : faPause}
                                    className="text-xs"
                                    aria-hidden="true"
                                />
                            </button>
                            <button
                                type="button"
                                onClick={goPrev}
                                aria-label="Stream anterior"
                                className="min-w-11 min-h-11 rounded-vj-sm border border-surface-700 bg-base-100/80 hover:border-accent-teal/60 hover:text-white text-base-content/80 flex items-center justify-center transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal"
                            >
                                <FontAwesomeIcon icon={faChevronLeft} className="text-xs" aria-hidden="true" />
                            </button>
                            <button
                                type="button"
                                onClick={goNext}
                                aria-label="Siguiente stream"
                                className="min-w-11 min-h-11 rounded-vj-sm border border-surface-700 bg-base-100/80 hover:border-accent-teal/60 hover:text-white text-base-content/80 flex items-center justify-center transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal"
                            >
                                <FontAwesomeIcon icon={faChevronRight} className="text-xs" aria-hidden="true" />
                            </button>
                        </div>
                    )}
                </div>

                {/* Active Slide Body */}
                <div
                    className={`grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center ${
                        isDragging ? 'transition-none' : 'transition-transform duration-200'
                    }`}
                    style={isDragging ? { transform: `translateX(${dragOffset}px)` } : undefined}
                >
                    {/* Left Column: Metadata & CTA */}
                    <div className="lg:col-span-7 space-y-4">
                        <div className="flex flex-wrap items-center gap-2">
                            {current.status === 'live' ? (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-brand-red text-xs font-black tracking-wide">
                                    <span className="w-2 h-2 rounded-full bg-white animate-pulse" aria-hidden="true" />
                                    EN VIVO
                                </span>
                            ) : current.status === 'scheduled' ? (
                                <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-brand-gold/20 border border-brand-gold/40 text-brand-gold text-xs font-bold">
                                    PROGRAMADO
                                </span>
                            ) : (
                                <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-base-300 text-base-content/80 text-xs font-bold">
                                    VOD
                                </span>
                            )}

                            <StreamPlatformBadge platform={current.platform} size="sm" />

                            {current.isHighlighted ? (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-brand-gold/15 border border-brand-gold/40 text-brand-gold text-xs font-bold">
                                    <FontAwesomeIcon icon={faStar} className="text-xs" aria-hidden="true" />
                                    {current.highlightBadge || 'Destacado'}
                                </span>
                            ) : (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-accent-teal/15 border border-accent-teal/40 text-accent-teal text-xs font-bold">
                                    <FontAwesomeIcon icon={faEye} className="text-xs" aria-hidden="true" />
                                    Más visto en la página
                                </span>
                            )}

                            <span className="px-2.5 py-1 rounded-full bg-base-100/70 border border-surface-700 text-xs font-semibold text-base-content/75">
                                {getCategoryLabel(current.category)}
                            </span>
                        </div>

                        <div className="space-y-2">
                            <h2 className="text-2xl sm:text-3xl font-black text-white leading-tight text-balance">
                                {current.title}
                            </h2>
                            {current.description && (
                                <p className="text-sm text-base-content/80 leading-relaxed line-clamp-2">
                                    {current.description}
                                </p>
                            )}
                        </div>

                        {/* Streamer + Viewer Metrics */}
                        <div className="flex flex-wrap items-center gap-4">
                            <div className="flex items-center gap-2.5">
                                {current.streamer.avatarUrl ? (
                                    <img
                                        src={current.streamer.avatarUrl}
                                        alt={`Avatar de ${current.streamer.displayName}`}
                                        className="w-10 h-10 rounded-full object-cover border border-surface-700 bg-base-300"
                                    />
                                ) : (
                                    <span
                                        aria-hidden="true"
                                        className="w-10 h-10 rounded-full bg-accent-teal/15 border border-accent-teal/40 text-accent-teal font-black text-xs flex items-center justify-center"
                                    >
                                        {getInitials(current.streamer.displayName)}
                                    </span>
                                )}
                                <div className="leading-tight">
                                    <div className="flex items-center gap-1.5 text-sm font-bold text-white">
                                        <span>{current.streamer.displayName}</span>
                                        {current.streamer.isVerified && (
                                            <FontAwesomeIcon
                                                icon={faCircleCheck}
                                                className="text-accent-teal text-xs"
                                                aria-hidden="true"
                                            />
                                        )}
                                    </div>
                                    <span className="text-xs text-base-content/60">
                                        @{current.streamer.handle}
                                    </span>
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                                <span
                                    data-testid="hero-slider-site-viewers"
                                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-accent-teal/15 border border-accent-teal/35 text-accent-teal text-xs font-bold tabular-nums"
                                >
                                    <FontAwesomeIcon icon={faUsers} className="text-xs" aria-hidden="true" />
                                    {siteViewers} {siteViewers === 1 ? 'visita aquí' : 'visitas aquí'}
                                </span>
                                {externalViewers > 0 && (
                                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-base-100/75 border border-surface-700 text-base-content/80 text-xs font-semibold tabular-nums">
                                        <FontAwesomeIcon icon={faEye} className="text-xs" aria-hidden="true" />
                                        {externalViewers.toLocaleString()} espectadores
                                    </span>
                                )}
                            </div>
                        </div>

                        {/* Tournament / Linked Game */}
                        {(current.tournament || linkedGame || current.gameTitle) && (
                            <div className="flex flex-wrap items-center gap-2">
                                {current.tournament && (
                                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-vj-sm bg-brand-gold/10 border border-brand-gold/30 text-brand-gold text-xs font-bold">
                                        <FontAwesomeIcon icon={faTrophy} className="text-xs" aria-hidden="true" />
                                        {current.tournament.name}
                                        {current.tournament.matchLabel ? ` · ${current.tournament.matchLabel}` : ''}
                                    </span>
                                )}
                                {linkedGame ? (
                                    <button
                                        type="button"
                                        onClick={() => onGameClick?.(linkedGame)}
                                        className="inline-flex min-h-11 items-center gap-1.5 px-3 py-1 rounded-vj-sm bg-base-100/80 border border-surface-700 hover:border-accent-teal/50 text-xs font-bold text-white transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal"
                                    >
                                        <FontAwesomeIcon icon={faGamepad} className="text-accent-teal text-xs" aria-hidden="true" />
                                        <span>{linkedGame.title}</span>
                                    </button>
                                ) : current.gameTitle ? (
                                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-vj-sm bg-base-100/70 border border-surface-700 text-xs font-semibold text-base-content/80">
                                        <FontAwesomeIcon icon={faGamepad} className="text-accent-teal text-xs" aria-hidden="true" />
                                        <span>{current.gameTitle}</span>
                                    </span>
                                ) : null}
                            </div>
                        )}

                        {/* Primary CTA */}
                        <div className="flex flex-wrap items-center gap-3 pt-1">
                            <button
                                type="button"
                                data-testid="hero-slider-watch-btn"
                                onClick={() => onSelectStream(current)}
                                className="inline-flex items-center gap-2.5 min-h-11 px-6 rounded-vj-sm bg-accent-teal text-surface-950 font-black text-sm hover:brightness-110 shadow-lg transition-all cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal"
                            >
                                <FontAwesomeIcon icon={faPlay} className="text-xs" aria-hidden="true" />
                                <span>Ver transmisión</span>
                            </button>
                        </div>
                    </div>

                    {/* Right Column: Clickable Visual Preview */}
                    <div className="lg:col-span-5">
                        <button
                            type="button"
                            onClick={() => onSelectStream(current)}
                            aria-label={`Ver transmisión: ${current.title}`}
                            className="group relative w-full aspect-video rounded-vj overflow-hidden border border-surface-700/90 bg-base-100 shadow-xl text-left cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal"
                        >
                            {coverImageUrl ? (
                                <img
                                    src={coverImageUrl}
                                    alt={`Portada de ${linkedGame?.title || current.title}`}
                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                                />
                            ) : (
                                <div
                                    className={`w-full h-full bg-gradient-to-br ${
                                        current.thumbnailGradient || 'from-accent-teal/30 via-base-200 to-base-100'
                                    } flex flex-col items-center justify-center p-6 text-center`}
                                >
                                    <span className="text-xs font-black uppercase tracking-widest text-white/70">
                                        {getCategoryLabel(current.category)}
                                    </span>
                                    <span className="mt-1 text-lg font-black text-white line-clamp-2">
                                        {current.streamer.displayName}
                                    </span>
                                </div>
                            )}

                            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />

                            <span
                                aria-hidden="true"
                                className="absolute inset-0 flex items-center justify-center"
                            >
                                <span className="w-14 h-14 rounded-full bg-accent-teal/95 text-surface-950 flex items-center justify-center shadow-2xl group-hover:scale-110 transition-transform">
                                    <FontAwesomeIcon icon={faPlay} className="text-lg ml-0.5" aria-hidden="true" />
                                </span>
                            </span>

                            <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
                                <span className="text-xs font-bold text-white truncate">
                                    {linkedGame?.title || current.gameTitle || current.streamer.displayName}
                                </span>
                                <span className="px-2 py-0.5 rounded-md bg-black/70 text-xs font-bold text-accent-teal whitespace-nowrap">
                                    Abrir sala
                                </span>
                            </div>
                        </button>
                    </div>
                </div>

                {/* Slide Selector Strip */}
                {slides.length > 1 && (
                    <div
                        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-2 border-t border-surface-700/70"
                        role="tablist"
                        aria-label="Seleccionar transmisión del escaparate"
                    >
                        {slides.map((item, idx) => {
                            const selected = idx === safeIndex;
                            const viewers = item.siteViewerCount ?? 0;
                            return (
                                <button
                                    key={item.id}
                                    type="button"
                                    role="tab"
                                    aria-selected={selected}
                                    onClick={() => setActiveIndex(idx)}
                                    className={`flex min-h-11 items-center gap-2.5 p-2.5 rounded-vj-sm border text-left transition-all cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal ${
                                        selected
                                            ? 'border-accent-teal bg-accent-teal/15 text-white'
                                            : 'border-surface-700/80 bg-base-100/60 text-base-content/75 hover:border-surface-500 hover:text-white'
                                    }`}
                                >
                                    <span
                                        className={`w-2 h-2 rounded-full flex-shrink-0 ${
                                            item.status === 'live' ? 'bg-brand-red' : 'bg-base-content/40'
                                        }`}
                                        aria-hidden="true"
                                    />
                                    <div className="min-w-0 flex-1">
                                        <p className="text-xs font-bold truncate">{item.title}</p>
                                        <p className="text-xs text-base-content/60 truncate">
                                            {item.streamer.displayName}
                                            {item.isHighlighted ? ' · ★ Destacado' : ` · ${viewers} visitas`}
                                        </p>
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                )}
            </div>
        </section>
    );
};

export default StreamsHeroSlider;
