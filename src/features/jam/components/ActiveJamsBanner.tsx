import { h } from 'preact';
import { memo } from 'preact/compat';
import { useRef, useEffect, useMemo, useState } from 'preact/hooks';
import { route } from 'preact-router';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowRight, faPause, faPlay } from '@fortawesome/free-solid-svg-icons';
import { useJamSummaries } from '../hooks/useJamSummaries';
import type { JamEvent, JamStatus } from '../types';

const isJamActiveOrUpcoming = (jam: JamEvent): boolean => {
    // 1. Descartar si la jam está finalizada o en borrador
    if (jam.status === 'ended' || jam.status === 'draft') return false;

    // 2. Solo permitir estados en curso o próximamente
    const activeOrUpcomingStatuses: JamStatus[] = ['upcoming', 'open', 'active', 'voting'];
    if (!activeOrUpcomingStatuses.includes(jam.status)) return false;

    // 3. Si la fecha de culminación ya expiró, no mostrar
    const now = new Date();
    if (jam.endDate && now > jam.endDate) return false;

    return true;
};

const MARQUEE_PX_PER_SECOND = 55;

const ActiveJamsBanner = () => {
    const barRef = useRef<HTMLDivElement>(null);
    const trackRef = useRef<HTMLDivElement>(null);
    const [marqueeReady, setMarqueeReady] = useState(false);
    const [groupWidth, setGroupWidth] = useState(0);
    const [isUserPaused, setIsUserPaused] = useState(false);
    const [isHoverOrFocusPaused, setIsHoverOrFocusPaused] = useState(false);

    const { jams: allJams } = useJamSummaries({ fallbackSource: 'all' });
    const activeJams = useMemo(() => allJams.filter(isJamActiveOrUpcoming), [allJams]);

    useEffect(() => {
        if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
            setMarqueeReady(true);
            return;
        }
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        setMarqueeReady(true);
    }, []);

    useEffect(() => {
        const track = trackRef.current;
        if (!track || !marqueeReady) return;
        const fragment = track.firstElementChild as HTMLElement | null;
        if (!fragment) return;

        const measure = () => {
            const w = fragment.offsetWidth;
            setGroupWidth((prev) => (prev === w ? prev : w));
        };
        measure();
        const ro = new ResizeObserver(measure);
        ro.observe(fragment);
        return () => ro.disconnect();
    }, [marqueeReady]);

    if (activeJams.length === 0) return null;

    const isPaused = isUserPaused || isHoverOrFocusPaused;

    const renderGroup = (ariaHidden: boolean) => (
        <div
            aria-hidden={ariaHidden || undefined}
            className={`flex items-center gap-x-5 ${marqueeReady ? 'shrink-0 pr-6' : 'flex-wrap justify-center gap-y-2'}`}
        >
            <span className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.01em] text-vj-yellow">
                <span className="relative flex h-2 w-2" aria-hidden="true">
                    <span className="animate-ping motion-reduce:animate-none absolute inline-flex h-full w-full rounded-full bg-vj-yellow opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-vj-yellow" />
                </span>
                Jams activas
            </span>
            {activeJams.map((jam) => (
                <button
                    key={jam.slug}
                    type="button"
                    tabIndex={ariaHidden ? -1 : undefined}
                    data-banner-cta="chip"
                    onClick={() => route(`/jam/${jam.slug}`)}
                    className="vj-hit-44 inline-flex items-center gap-2 px-3 py-1.5 min-h-[36px] rounded-vj-sm bg-vj-surface-2 border border-vj-border text-vj-text text-xs font-bold whitespace-nowrap cursor-pointer transition-colors hover:bg-vj-yellow/10 hover:border-vj-yellow/60"
                >
                    <span>{jam.shortName ?? jam.name}</span>
                    {jam.registrationCloseDate && jam.registrationCloseDate > new Date() && (
                        <span className="text-vj-text-soft font-medium text-xs tracking-[0.01em]">
                            Inscríbete antes del {jam.registrationCloseDate.toLocaleDateString('es-VE', { day: 'numeric', month: 'short' })}
                        </span>
                    )}
                    <FontAwesomeIcon icon={faArrowRight} className="text-xs text-vj-yellow" aria-hidden="true" />
                </button>
            ))}
            <button
                type="button"
                tabIndex={ariaHidden ? -1 : undefined}
                data-banner-cta="text"
                onClick={() => route('/jams')}
                className="vj-hit-44 text-xs font-bold tracking-[0.01em] text-vj-text-soft hover:text-vj-yellow whitespace-nowrap cursor-pointer transition-colors min-h-[36px] px-2 rounded-vj-sm"
            >
                Ver todas
            </button>
        </div>
    );

    return (
        <div
            ref={barRef}
            onMouseEnter={() => setIsHoverOrFocusPaused(true)}
            onMouseLeave={() => setIsHoverOrFocusPaused(false)}
            onFocusCapture={() => setIsHoverOrFocusPaused(true)}
            onBlurCapture={() => setIsHoverOrFocusPaused(false)}
            className="relative z-30 w-full bg-vj-surface/95 md:backdrop-blur-md border-b border-vj-border px-4 py-2 overflow-hidden"
        >
            <div
                className="pointer-events-none absolute inset-0 opacity-60"
                style={{
                    background:
                        'linear-gradient(90deg, rgba(255,208,43,0.08) 0%, rgba(47,107,255,0.06) 50%, rgba(255,59,78,0.08) 100%)',
                }}
            />
            <div className="relative max-w-6xl mx-auto flex items-center gap-3">
                <div
                    className={`flex-1 min-w-0 overflow-hidden ${marqueeReady ? 'mask-fade-edges' : 'flex flex-wrap items-center justify-center'}`}
                >
                    {marqueeReady ? (
                        <div
                            ref={trackRef}
                            className="vj-marquee flex w-max"
                            style={{
                                animationPlayState: isPaused ? 'paused' : 'running',
                                ...(groupWidth > 0 ? {
                                    '--marquee-distance': `-${groupWidth}px`,
                                    animationDuration: `${groupWidth / MARQUEE_PX_PER_SECOND}s`,
                                } : {}),
                            } as Record<string, string>}
                        >
                            {renderGroup(false)}
                            {renderGroup(true)}
                        </div>
                    ) : (
                        renderGroup(false)
                    )}
                </div>

                {marqueeReady && (
                    <button
                        type="button"
                        onClick={() => setIsUserPaused((prev) => !prev)}
                        aria-pressed={isUserPaused}
                        aria-label={isUserPaused ? 'Reanudar barra de jams' : 'Pausar barra de jams'}
                        className="shrink-0 vj-hit-44 min-h-[32px] px-2.5 rounded-vj-sm border border-vj-border bg-vj-surface-2 hover:border-vj-yellow text-vj-text text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                        <FontAwesomeIcon icon={isUserPaused ? faPlay : faPause} className="text-xs" aria-hidden="true" />
                        <span className="hidden sm:inline">{isUserPaused ? 'Reanudar' : 'Pausar'}</span>
                    </button>
                )}
            </div>
        </div>
    );
};

export default memo(ActiveJamsBanner);
