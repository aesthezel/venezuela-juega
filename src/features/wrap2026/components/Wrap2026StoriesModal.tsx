import { createPortal } from 'preact/compat';
import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { RefObject } from 'preact';
import gsap from 'gsap';
import confetti from 'canvas-confetti';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faChevronLeft,
    faChevronRight,
    faPause,
    faPlay,
    faXmark,
} from '@fortawesome/free-solid-svg-icons';
import type { Game, JamSettingRow } from '@/types';
import { useSpacetimeDB } from '@/spacetimedb/connection';
import { useSwipeGesture } from '@/common/hooks/useSwipeGesture';
import {
    WRAP_2026_CANONICAL_URL,
    WRAP_2026_SHARE_PATH,
    WRAP_2026_SLIDES,
    buildWrap2026ShareText,
    computeWrap2026Stats,
} from '../wrap2026Analytics';
import { downloadWrap2026StoryCard, readWrapPalette } from '../wrap2026ShareCard';
import Wrap2026SlideView from './Wrap2026SlideViews';

export interface Wrap2026StoriesModalProps {
    isOpen: boolean;
    games: Game[];
    jamGames: Game[];
    jamSettings?: JamSettingRow[];
    catalogEnabled: boolean;
    chartsEnabled: boolean;
    developerEnabled: boolean;
    gameDetailEnabled: boolean;
    returnFocusRef?: RefObject<HTMLButtonElement>;
    onClose: () => void;
    onNavigate: (path: string) => void;
    onGameClick: (game: Game) => void;
}

const HOLD_THRESHOLD_MS = 180;
const TAP_MAX_MOVE_PX = 10;

export const Wrap2026StoriesModal = ({
    isOpen,
    games,
    jamGames,
    jamSettings = [],
    catalogEnabled,
    chartsEnabled,
    developerEnabled,
    gameDetailEnabled,
    returnFocusRef,
    onClose,
    onNavigate,
    onGameClick,
}: Wrap2026StoriesModalProps) => {
    const { gameStatsMap } = useSpacetimeDB();
    const [activeIndex, setActiveIndex] = useState(0);
    const [isUserPaused, setIsUserPaused] = useState(false);
    const [isHoldPaused, setIsHoldPaused] = useState(false);
    const [isEndedOnFinale, setIsEndedOnFinale] = useState(false);
    const [copiedShare, setCopiedShare] = useState(false);
    const [copiedLink, setCopiedLink] = useState(false);
    const [downloadFeedback, setDownloadFeedback] = useState<string | null>(null);
    const [brokenBackdrops, setBrokenBackdrops] = useState<Record<string, boolean>>({});

    const stageRef = useRef<HTMLDivElement>(null);
    const backdropImgRef = useRef<HTMLImageElement>(null);
    const closeBtnRef = useRef<HTMLButtonElement>(null);
    const progressBarRefs = useRef<Array<HTMLSpanElement | null>>([]);
    const progressTweenRef = useRef<gsap.core.Tween | null>(null);
    const confettiPlayedRef = useRef(false);
    const holdTimerRef = useRef<number | null>(null);
    const pointerStateRef = useRef<{
        startTime: number;
        startX: number;
        startY: number;
        didHold: boolean;
        ignored: boolean;
    }>({
        startTime: 0,
        startX: 0,
        startY: 0,
        didHold: false,
        ignored: false,
    });

    const stats = useMemo(
        () =>
            computeWrap2026Stats({
                games,
                jamGames,
                jamSettings,
                gameStatsMap,
            }),
        [games, jamGames, jamSettings, gameStatsMap]
    );

    const activeSlide = WRAP_2026_SLIDES[activeIndex] ?? WRAP_2026_SLIDES[0];
    const activeBackdrop = stats.slideBackdrops[activeSlide.id] ?? null;
    const showBackdrop = Boolean(activeBackdrop && !brokenBackdrops[activeBackdrop.url]);

    const goToSlide = useCallback((index: number) => {
        const clamped = Math.max(0, Math.min(WRAP_2026_SLIDES.length - 1, index));
        setActiveIndex(clamped);
        setIsEndedOnFinale(false);
    }, []);

    const goPrev = useCallback(() => {
        setIsEndedOnFinale(false);
        setActiveIndex((prev) => Math.max(0, prev - 1));
    }, []);

    const goNext = useCallback(() => {
        setActiveIndex((prev) => {
            if (prev >= WRAP_2026_SLIDES.length - 1) {
                setIsEndedOnFinale(true);
                return prev;
            }
            setIsEndedOnFinale(false);
            return prev + 1;
        });
    }, []);

    const handleRestart = useCallback(() => {
        confettiPlayedRef.current = false;
        setCopiedShare(false);
        setCopiedLink(false);
        setDownloadFeedback(null);
        setIsEndedOnFinale(false);
        setIsUserPaused(false);
        setActiveIndex(0);
    }, []);

    const handleCopyShare = useCallback(async () => {
        const text = buildWrap2026ShareText(stats);
        try {
            if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(text);
            }
            setCopiedShare(true);
            window.setTimeout(() => setCopiedShare(false), 2400);
        } catch {
            setCopiedShare(true);
            window.setTimeout(() => setCopiedShare(false), 2400);
        }
    }, [stats]);

    const handleCopyLink = useCallback(async () => {
        const shareUrl =
            typeof window !== 'undefined' &&
            window.location.origin &&
            window.location.origin !== 'null'
                ? `${window.location.origin}${WRAP_2026_SHARE_PATH}`
                : WRAP_2026_CANONICAL_URL;
        try {
            if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(shareUrl);
            }
            setCopiedLink(true);
            window.setTimeout(() => setCopiedLink(false), 2400);
        } catch {
            setCopiedLink(true);
            window.setTimeout(() => setCopiedLink(false), 2400);
        }
    }, []);

    const handleDownloadCard = useCallback(async () => {
        const ok = await downloadWrap2026StoryCard(stats);
        setDownloadFeedback(
            ok
                ? 'Tarjeta descargada (1080 × 1920).'
                : 'No se pudo generar la imagen en este navegador.'
        );
        window.setTimeout(() => setDownloadFeedback(null), 3200);
    }, [stats]);

    const handleNavigateFromWrap = useCallback(
        (path: string) => {
            onClose();
            onNavigate(path);
        },
        [onClose, onNavigate]
    );

    const handleOpenGameFromWrap = useCallback(
        (game: Game) => {
            onClose();
            onGameClick(game);
        },
        [onClose, onGameClick]
    );

    const { swipeHandlers } = useSwipeGesture({
        onSwipeLeft: goNext,
        onSwipeRight: goPrev,
        threshold: 36,
    });

    // Lock body scroll & restore focus to banner trigger on unmount/close
    useEffect(() => {
        if (!isOpen) return;
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        const triggerEl = returnFocusRef?.current ?? null;
        window.setTimeout(() => closeBtnRef.current?.focus(), 0);

        return () => {
            document.body.style.overflow = prevOverflow;
            if (holdTimerRef.current !== null) {
                window.clearTimeout(holdTimerRef.current);
                holdTimerRef.current = null;
            }
            triggerEl?.focus?.();
        };
    }, [isOpen, returnFocusRef]);

    // Global keyboard controls
    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                event.preventDefault();
                onClose();
            } else if (event.key === 'ArrowRight') {
                event.preventDefault();
                goNext();
            } else if (event.key === 'ArrowLeft') {
                event.preventDefault();
                goPrev();
            } else if (event.key === 'Home') {
                event.preventDefault();
                goToSlide(0);
            } else if (event.key === 'End') {
                event.preventDefault();
                goToSlide(WRAP_2026_SLIDES.length - 1);
            } else if (event.key === ' ' || event.code === 'Space') {
                const target = event.target as HTMLElement | null;
                if (target && (target.tagName === 'BUTTON' || target.tagName === 'A')) return;
                event.preventDefault();
                setIsUserPaused((prev) => !prev);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isOpen, onClose, goNext, goPrev, goToSlide]);

    // GSAP per-slide entrance timeline + progress segment tween
    useEffect(() => {
        if (!isOpen) return;
        const stageEl = stageRef.current;
        const activeBarEl = progressBarRefs.current[activeIndex];
        const prefersReducedMotion =
            typeof window !== 'undefined' &&
            typeof window.matchMedia === 'function' &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        const runSlideAnimations = (reduceMotion: boolean) => {
            if (!stageEl) return;

            if (reduceMotion) {
                gsap.set(stageEl.querySelectorAll('[data-wrap-anim]'), {
                    clearProps: 'transform,opacity,visibility',
                    autoAlpha: 1,
                });
                gsap.set(stageEl.querySelectorAll('[data-wrap-card]'), {
                    clearProps: 'transform,opacity,visibility',
                    autoAlpha: 1,
                });
                gsap.set(stageEl.querySelectorAll('[data-wrap-bar-x]'), {
                    scaleX: 1,
                });
                gsap.set(stageEl.querySelectorAll('[data-wrap-bar-y]'), {
                    scaleY: 1,
                });
                if (activeBarEl) {
                    gsap.set(activeBarEl, { scaleX: 1, transformOrigin: 'left center' });
                }
                return;
            }

            const tl = gsap.timeline({ defaults: { ease: 'power2.out' } });

            if (backdropImgRef.current) {
                tl.fromTo(
                    backdropImgRef.current,
                    { autoAlpha: 0, scale: 1.07 },
                    { autoAlpha: 0.52, scale: 1.03, duration: 0.65, ease: 'power2.out' },
                    0
                );
            }

            const riseEls = stageEl.querySelectorAll('[data-wrap-anim="rise"]');
            if (riseEls.length > 0) {
                tl.fromTo(
                    riseEls,
                    { y: 12, autoAlpha: 0 },
                    { y: 0, autoAlpha: 1, duration: 0.36, stagger: 0.05 },
                    0
                );
            }

            const scaleEls = stageEl.querySelectorAll('[data-wrap-anim="scale"]');
            if (scaleEls.length > 0) {
                tl.fromTo(
                    scaleEls,
                    { y: 10, autoAlpha: 0 },
                    { y: 0, autoAlpha: 1, duration: 0.4, ease: 'power2.out' },
                    0.06
                );
            }

            const cardEls = stageEl.querySelectorAll('[data-wrap-card]');
            if (cardEls.length > 0) {
                tl.fromTo(
                    cardEls,
                    { y: 10, autoAlpha: 0 },
                    { y: 0, autoAlpha: 1, duration: 0.34, stagger: 0.04 },
                    0.1
                );
            }

            const barXEls = stageEl.querySelectorAll('[data-wrap-bar-x]');
            if (barXEls.length > 0) {
                tl.fromTo(
                    barXEls,
                    { scaleX: 0 },
                    {
                        scaleX: 1,
                        transformOrigin: 'left center',
                        duration: 0.65,
                        stagger: 0.06,
                    },
                    0.18
                );
            }

            const barYEls = stageEl.querySelectorAll('[data-wrap-bar-y]');
            if (barYEls.length > 0) {
                tl.fromTo(
                    barYEls,
                    { scaleY: 0 },
                    {
                        scaleY: 1,
                        transformOrigin: 'bottom center',
                        duration: 0.58,
                        stagger: 0.035,
                    },
                    0.15
                );
            }

            const countEls = stageEl.querySelectorAll<HTMLElement>('[data-wrap-count]');
            countEls.forEach((el) => {
                const rawTarget = Number(el.dataset.wrapCount || '0');
                const suffix = el.dataset.wrapSuffix || '';
                if (!Number.isFinite(rawTarget)) return;
                const proxy = { value: 0 };
                tl.to(
                    proxy,
                    {
                        value: rawTarget,
                        duration: 0.9,
                        ease: 'power2.out',
                        onUpdate: () => {
                            el.textContent = `${Math.round(proxy.value).toLocaleString('es-VE')}${suffix}`;
                        },
                        onComplete: () => {
                            el.textContent = `${rawTarget.toLocaleString('es-VE')}${suffix}`;
                        },
                    },
                    0.1
                );
            });

            if (activeBarEl) {
                progressTweenRef.current = gsap.fromTo(
                    activeBarEl,
                    { scaleX: 0, transformOrigin: 'left center' },
                    {
                        scaleX: 1,
                        duration: activeSlide.durationSec,
                        ease: 'none',
                        paused: isUserPaused || isHoldPaused || isEndedOnFinale,
                        onComplete: () => {
                            if (activeIndex < WRAP_2026_SLIDES.length - 1) {
                                setActiveIndex((prev) =>
                                    prev < WRAP_2026_SLIDES.length - 1 ? prev + 1 : prev
                                );
                            } else {
                                setIsEndedOnFinale(true);
                            }
                        },
                    }
                );
            }
        };

        let mm: gsap.MatchMedia | null = null;
        if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
            mm = gsap.matchMedia();
            mm.add(
                { reduceMotion: '(prefers-reduced-motion: reduce)' },
                (context) => {
                    const reduceMotion = Boolean(context.conditions?.reduceMotion);
                    runSlideAnimations(reduceMotion);
                },
                stageEl ?? undefined
            );
        } else {
            runSlideAnimations(prefersReducedMotion);
        }

        // Trigger controlled celebratory confetti once when entering finale
        if (
            activeSlide.id === 'finale' &&
            !confettiPlayedRef.current &&
            !prefersReducedMotion
        ) {
            confettiPlayedRef.current = true;
            try {
                const palette = readWrapPalette();
                void confetti({
                    particleCount: 55,
                    spread: 70,
                    origin: { y: 0.65 },
                    colors: [palette.yellow, palette.blue, palette.red, palette.cyan, palette.lime],
                    disableForReducedMotion: true,
                });
            } catch {
                /* ignore if canvas confetti is unavailable */
            }
        }

        return () => {
            if (progressTweenRef.current) {
                progressTweenRef.current.kill();
                progressTweenRef.current = null;
            }
            if (mm) {
                mm.revert();
            }
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isOpen, activeIndex, activeSlide.durationSec, activeSlide.id]);

    // Sync pause/resume state on active progress tween
    useEffect(() => {
        const tween = progressTweenRef.current;
        if (!tween) return;
        if (isUserPaused || isHoldPaused || isEndedOnFinale) {
            tween.pause();
        } else {
            tween.play();
        }
    }, [isUserPaused, isHoldPaused, isEndedOnFinale]);

    const handlePointerDown = useCallback((event: PointerEvent) => {
        const target = event.target as HTMLElement | null;
        const ignored = Boolean(
            target?.closest('[data-wrap-interactive="true"], button, a')
        );
        pointerStateRef.current = {
            startTime: Date.now(),
            startX: event.clientX,
            startY: event.clientY,
            didHold: false,
            ignored,
        };
        if (ignored) return;

        if (holdTimerRef.current !== null) {
            window.clearTimeout(holdTimerRef.current);
        }
        holdTimerRef.current = window.setTimeout(() => {
            pointerStateRef.current.didHold = true;
            setIsHoldPaused(true);
            holdTimerRef.current = null;
        }, HOLD_THRESHOLD_MS);
    }, []);

    const handlePointerUp = useCallback(
        (event: PointerEvent) => {
            if (holdTimerRef.current !== null) {
                window.clearTimeout(holdTimerRef.current);
                holdTimerRef.current = null;
            }
            const state = pointerStateRef.current;
            if (state.ignored) return;

            if (state.didHold) {
                setIsHoldPaused(false);
                return;
            }

            const elapsed = Date.now() - state.startTime;
            const moved = Math.hypot(
                event.clientX - state.startX,
                event.clientY - state.startY
            );
            if (elapsed >= HOLD_THRESHOLD_MS || moved >= TAP_MAX_MOVE_PX) return;

            const rect = stageRef.current?.getBoundingClientRect();
            if (!rect || rect.width <= 0) return;
            const relX = (event.clientX - rect.left) / rect.width;
            if (relX < 0.32) {
                goPrev();
            } else {
                goNext();
            }
        },
        [goNext, goPrev]
    );

    const handlePointerCancel = useCallback(() => {
        if (holdTimerRef.current !== null) {
            window.clearTimeout(holdTimerRef.current);
            holdTimerRef.current = null;
        }
        if (pointerStateRef.current.didHold) {
            setIsHoldPaused(false);
        }
    }, []);

    if (!isOpen) return null;

    const modalContent = (
        <div
            data-testid="wrap-2026-stories-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Presentación interactiva: La industria en 2026"
            className="fixed inset-0 z-[220] flex items-center justify-center p-0 sm:p-4 md:p-6 lg:p-8"
        >
            <button
                type="button"
                tabIndex={-1}
                aria-label="Cerrar La industria en 2026"
                onClick={onClose}
                className="fixed inset-0 backdrop-blur-sm cursor-default"
                style={{
                    background:
                        'color-mix(in srgb, var(--vj-bg-deep) 92%, transparent)',
                }}
            />

            <div className="sr-only" aria-live="polite">
                Diapositiva {activeIndex + 1} de {WRAP_2026_SLIDES.length}: {activeSlide.label}
            </div>

            <div className="relative z-10 w-full h-[100dvh] sm:h-[min(90dvh,820px)] sm:max-w-[760px] lg:max-w-[1160px] flex items-center justify-center gap-3 lg:gap-5">
                <button
                    type="button"
                    onClick={goPrev}
                    disabled={activeIndex === 0}
                    aria-label="Diapositiva anterior"
                    className="hidden md:flex shrink-0 min-w-[48px] min-h-[48px] rounded-vj-sm border border-vj-hairline bg-vj-surface hover:border-vj-border disabled:opacity-35 text-vj-text items-center justify-center transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                    <FontAwesomeIcon icon={faChevronLeft} aria-hidden="true" />
                </button>

                <div
                    ref={stageRef}
                    onPointerDown={handlePointerDown}
                    onPointerUp={handlePointerUp}
                    onPointerCancel={handlePointerCancel}
                    onPointerLeave={handlePointerCancel}
                    {...swipeHandlers}
                    className="relative w-full h-full sm:max-w-[680px] lg:max-w-[1020px] rounded-none sm:rounded-vj border-0 sm:border sm:border-vj-border bg-vj-bg overflow-hidden flex flex-col select-none touch-pan-y"
                >
                    {/* Contextual game cover / screenshot backdrop */}
                    {showBackdrop && activeBackdrop && (
                        <div
                            aria-hidden="true"
                            data-testid="wrap-2026-slide-backdrop"
                            className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
                        >
                            <img
                                key={activeBackdrop.url}
                                ref={backdropImgRef}
                                src={activeBackdrop.url}
                                alt=""
                                loading="eager"
                                decoding="async"
                                onError={() =>
                                    setBrokenBackdrops((prev) => ({
                                        ...prev,
                                        [activeBackdrop.url]: true,
                                    }))
                                }
                                className="w-full h-full object-cover object-center opacity-50 blur-[1.5px] scale-[1.03]"
                            />
                            <div
                                className="absolute inset-0"
                                style={{
                                    background:
                                        'linear-gradient(180deg, color-mix(in srgb, var(--vj-bg-deep) 74%, transparent) 0%, color-mix(in srgb, var(--vj-bg) 48%, transparent) 46%, color-mix(in srgb, var(--vj-bg-deep) 80%, transparent) 100%)',
                                }}
                            />
                            <div
                                className="hidden lg:block absolute inset-0"
                                style={{
                                    background:
                                        'linear-gradient(90deg, color-mix(in srgb, var(--vj-bg-deep) 58%, transparent) 0%, color-mix(in srgb, var(--vj-bg) 22%, transparent) 58%, color-mix(in srgb, var(--vj-bg-deep) 40%, transparent) 100%)',
                                }}
                            />
                        </div>
                    )}

                    {/* Story Progress Bar & Minimal Controls */}
                    <header
                        data-wrap-interactive="true"
                        className="relative z-20 px-4 sm:px-8 lg:px-10 pt-4 sm:pt-6 pb-3 space-y-3 border-b border-vj-hairline"
                    >
                        <div
                            className="flex items-center gap-1.5"
                            role="tablist"
                            aria-label="Progreso de La industria en 2026"
                        >
                            {WRAP_2026_SLIDES.map((slide, idx) => {
                                const isCompleted = idx < activeIndex;
                                const isCurrent = idx === activeIndex;
                                return (
                                    <button
                                        key={slide.id}
                                        type="button"
                                        role="tab"
                                        aria-selected={isCurrent}
                                        aria-label={`Ir a diapositiva ${idx + 1} de ${WRAP_2026_SLIDES.length}: ${slide.label}`}
                                        onClick={() => goToSlide(idx)}
                                        className="vj-hit-44 flex-1 py-1.5 flex items-center cursor-pointer"
                                    >
                                        <span className="relative block w-full h-1 rounded-vj-pill bg-vj-surface-2 overflow-hidden">
                                            <span
                                                ref={(el) => {
                                                    progressBarRefs.current[idx] = el;
                                                }}
                                                className={`block h-full w-full origin-left ${
                                                    isCompleted || isCurrent
                                                        ? 'bg-vj-yellow'
                                                        : 'bg-vj-surface-2'
                                                }`}
                                                style={{
                                                    transform: isCompleted
                                                        ? 'scaleX(1)'
                                                        : isCurrent
                                                          ? undefined
                                                          : 'scaleX(0)',
                                                }}
                                            />
                                        </span>
                                    </button>
                                );
                            })}
                        </div>

                        <div className="flex items-center justify-between gap-3">
                            <div className="min-w-0 flex items-baseline gap-3">
                                <h2 className="text-sm sm:text-base font-semibold text-vj-text truncate leading-tight">
                                    La industria en 2026
                                </h2>
                                <p className="text-xs font-mono text-vj-muted truncate tabular-nums">
                                    {activeIndex + 1} / {WRAP_2026_SLIDES.length} {activeSlide.label}
                                </p>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                                <button
                                    type="button"
                                    onClick={() => setIsUserPaused((prev) => !prev)}
                                    aria-pressed={isUserPaused}
                                    aria-label={
                                        isUserPaused
                                            ? 'Reanudar La industria en 2026'
                                            : 'Pausar La industria en 2026'
                                    }
                                    className="min-w-[44px] min-h-[44px] rounded-vj-sm text-vj-text-soft hover:text-vj-text hover:bg-vj-surface flex items-center justify-center transition-colors cursor-pointer"
                                >
                                    <FontAwesomeIcon
                                        icon={isUserPaused ? faPlay : faPause}
                                        className="text-xs"
                                        aria-hidden="true"
                                    />
                                </button>
                                <button
                                    ref={closeBtnRef}
                                    type="button"
                                    onClick={onClose}
                                    aria-label="Cerrar La industria en 2026"
                                    className="min-w-[44px] min-h-[44px] rounded-vj-sm text-vj-text-soft hover:text-vj-text hover:bg-vj-surface flex items-center justify-center transition-colors cursor-pointer"
                                >
                                    <FontAwesomeIcon icon={faXmark} aria-hidden="true" />
                                </button>
                            </div>
                        </div>
                    </header>

                    {/* Active Story Slide */}
                    <div className="relative z-10 flex-1 min-h-0 overflow-y-auto pb-[env(safe-area-inset-bottom)]">
                        <Wrap2026SlideView
                            key={activeSlide.id}
                            slideId={activeSlide.id}
                            stats={stats}
                            catalogEnabled={catalogEnabled}
                            chartsEnabled={chartsEnabled}
                            developerEnabled={developerEnabled}
                            gameDetailEnabled={gameDetailEnabled}
                            copiedShare={copiedShare}
                            copiedLink={copiedLink}
                            downloadFeedback={downloadFeedback}
                            onCopyShare={handleCopyShare}
                            onCopyLink={handleCopyLink}
                            onDownloadCard={handleDownloadCard}
                            onRestart={handleRestart}
                            onNavigateFromWrap={handleNavigateFromWrap}
                            onOpenGameFromWrap={handleOpenGameFromWrap}
                        />
                    </div>

                    {showBackdrop && activeBackdrop && (
                        <p
                            aria-hidden="true"
                            className="hidden sm:block pointer-events-none absolute bottom-3 right-6 z-10 text-xs font-mono text-vj-muted/80 truncate max-w-[45%]"
                        >
                            Fondo: {activeBackdrop.gameTitle}
                        </p>
                    )}
                </div>

                <button
                    type="button"
                    onClick={goNext}
                    disabled={activeIndex >= WRAP_2026_SLIDES.length - 1}
                    aria-label="Siguiente diapositiva"
                    className="hidden md:flex shrink-0 min-w-[48px] min-h-[48px] rounded-vj-sm border border-vj-hairline bg-vj-surface hover:border-vj-border disabled:opacity-35 text-vj-text items-center justify-center transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                    <FontAwesomeIcon icon={faChevronRight} aria-hidden="true" />
                </button>
            </div>
        </div>
    );

    return typeof document !== 'undefined'
        ? createPortal(modalContent, document.body)
        : modalContent;
};

export default Wrap2026StoriesModal;
