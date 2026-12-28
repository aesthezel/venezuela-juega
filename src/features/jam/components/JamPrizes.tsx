import { h } from 'preact';
import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import type { JamEvent, JamPrizesSection } from '../types';
import { renderRichText } from '../renderRichText';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faChevronLeft, faChevronRight } from '@fortawesome/free-solid-svg-icons';

interface JamPrizesProps {
    jam: JamEvent;
    section?: JamPrizesSection;
}

const SCROLL_AMOUNT = 340;

const JamPrizes = ({ jam, section }: JamPrizesProps) => {
    const items = section?.items ?? jam.prizes ?? [];
    const trackRef = useRef<HTMLDivElement>(null);
    const [canScrollLeft, setCanScrollLeft] = useState(false);
    const [canScrollRight, setCanScrollRight] = useState(false);

    const updateScrollArrows = useCallback(() => {
        const el = trackRef.current;
        if (!el) return;
        setCanScrollLeft(el.scrollLeft > 10);
        setCanScrollRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 10);
    }, []);

    useEffect(() => {
        const el = trackRef.current;
        if (!el || items.length === 0) return;
        updateScrollArrows();
        el.addEventListener('scroll', updateScrollArrows, { passive: true });
        window.addEventListener('resize', updateScrollArrows);
        return () => {
            el.removeEventListener('scroll', updateScrollArrows);
            window.removeEventListener('resize', updateScrollArrows);
        };
    }, [updateScrollArrows, items.length]);

    const scrollPrizes = useCallback(
        (dir: 'left' | 'right') => {
            const el = trackRef.current;
            if (!el) return;
            el.scrollBy({
                left: dir === 'left' ? -SCROLL_AMOUNT : SCROLL_AMOUNT,
                behavior: 'smooth',
            });
            setTimeout(updateScrollArrows, 350);
        },
        [updateScrollArrows]
    );

    if (!items.length) return null;

    const title = section?.title || 'Categorías de premios';
    const subtitle = section?.subtitle ?? 'Reconocemos la excelencia en cada área';

    return (
        <section className="py-20 px-6 bg-vj-surface/40">
            <div className="max-w-5xl mx-auto">
                {/* Header + arrows */}
                <div className="flex items-end justify-between gap-4 mb-4">
                    <div>
                        <h2 className="text-[length:var(--vj-text-h2)] font-semibold text-center sm:text-left text-vj-text mb-4">
                            {title}
                        </h2>
                        {subtitle && (
                            <p className="text-vj-muted text-center sm:text-left text-sm tracking-[0.01em]">
                                {subtitle}
                            </p>
                        )}
                    </div>

                    <div className="hidden sm:flex items-center gap-2 shrink-0 pb-1">
                        <button
                            type="button"
                            onClick={() => scrollPrizes('left')}
                            disabled={!canScrollLeft}
                            aria-label="Premios anteriores"
                            className="w-11 h-11 flex items-center justify-center rounded-vj-sm bg-vj-surface-2 border border-vj-border text-vj-text-soft shadow-lg transition-colors hover:text-vj-text hover:border-vj-yellow disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                        >
                            <FontAwesomeIcon icon={faChevronLeft} className="text-sm" aria-hidden="true" />
                        </button>
                        <button
                            type="button"
                            onClick={() => scrollPrizes('right')}
                            disabled={!canScrollRight}
                            aria-label="Siguientes premios"
                            className="w-11 h-11 flex items-center justify-center rounded-vj-sm bg-vj-surface-2 border border-vj-border text-vj-text-soft shadow-lg transition-colors hover:text-vj-text hover:border-vj-yellow disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                        >
                            <FontAwesomeIcon icon={faChevronRight} className="text-sm" aria-hidden="true" />
                        </button>
                    </div>
                </div>

                {/* Slider */}
                <div className="relative">
                    <div
                        ref={trackRef}
                        className="flex gap-6 overflow-x-auto scrollbar-hide scroll-smooth snap-x snap-mandatory -mx-1 px-1 py-2"
                    >
                        {items.map((prize, i) => (
                            <div key={`${prize.category}-${i}`} className="snap-center shrink-0 w-72 sm:w-80">
                                <div className="bg-vj-surface border border-vj-border rounded-vj p-6 hover:border-vj-cyan/60 transition-colors duration-200 h-full flex flex-col items-center text-center gap-3">
                                    <span className="text-5xl" aria-hidden="true">
                                        {prize.emoji}
                                    </span>
                                    <h3 className={`text-${prize.color ?? 'secondary'} font-semibold text-lg`}>
                                        {prize.category}
                                    </h3>
                                    {prize.description && (
                                        <p className="text-vj-text-soft text-sm leading-relaxed">
                                            {renderRichText(prize.description)}
                                        </p>
                                    )}
                                    <div className="mt-auto pt-2">
                                        <span className="inline-flex items-center rounded-vj-sm border border-vj-border bg-vj-surface-2 text-vj-cyan text-xs font-bold px-2.5 py-0.5">
                                            #{String(i + 1).padStart(2, '0')}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>

                    {canScrollLeft && (
                        <div className="pointer-events-none absolute inset-y-0 left-0 w-12 bg-gradient-to-r from-vj-bg to-transparent z-10" />
                    )}
                    {canScrollRight && (
                        <div className="pointer-events-none absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-vj-bg to-transparent z-10" />
                    )}
                </div>
            </div>
        </section>
    );
};

export default JamPrizes;
