import { h } from 'preact';
import { useRef, useEffect, useMemo } from 'preact/hooks';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { JamEvent, JamStatsSection } from '../types';

gsap.registerPlugin(ScrollTrigger);

interface JamStatBarProps {
    jam: JamEvent;
    section?: JamStatsSection;
}

const JamStatBar = ({ jam, section }: JamStatBarProps) => {
    const sectionRef = useRef<HTMLDivElement>(null);

    const items = useMemo(() => {
        if (section?.items?.length) {
            return section.items
                .filter((item) => Number.isFinite(item.value))
                .map((item) => ({
                    value: item.value,
                    label: item.label,
                    suffix: item.suffix === undefined ? '+' : item.suffix,
                }));
        }
        const stats = jam.stats;
        if (!stats) return [];
        return [
            stats.participants ? { value: stats.participants, label: 'Participantes', suffix: '+' } : null,
            stats.submissions ? { value: stats.submissions, label: 'Juegos enviados', suffix: '+' } : null,
            stats.countries ? { value: stats.countries, label: 'Países', suffix: '+' } : null,
        ].filter(Boolean) as { value: number; label: string; suffix: string }[];
    }, [section?.items, jam.stats]);

    useEffect(() => {
        const el = sectionRef.current;
        if (!el || items.length === 0) return;
        const reducedMotion =
            typeof window !== 'undefined' &&
            typeof window.matchMedia === 'function' &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (reducedMotion) return;

        const ctx = gsap.context(() => {
            gsap.from('.jam-stat-item', {
                y: 40,
                opacity: 0,
                duration: 0.6,
                stagger: 0.15,
                ease: 'power3.out',
                scrollTrigger: {
                    trigger: el,
                    start: 'top 80%',
                },
            });
        }, el);
        return () => ctx.revert();
    }, [items.length]);

    if (items.length === 0) return null;

    const colClass =
        items.length === 1
            ? 'sm:grid-cols-1'
            : items.length === 2
              ? 'sm:grid-cols-2'
              : 'sm:grid-cols-3';

    return (
        <div ref={sectionRef} className="py-12 px-4 bg-vj-bg-deep border-y border-vj-border">
            {section?.title && (
                <h2 className="text-center text-xs font-semibold text-vj-muted tracking-[0.01em] mb-6">
                    {section.title}
                </h2>
            )}
            <div
                className={`grid grid-cols-1 ${colClass} divide-y sm:divide-y-0 sm:divide-x divide-vj-border shadow-xl w-full max-w-3xl mx-auto bg-vj-surface border border-vj-border rounded-vj overflow-hidden`}
            >
                {items.map(({ value, label, suffix }, idx) => (
                    <div key={`${label}-${idx}`} className="jam-stat-item p-6 text-center">
                        <div className="text-vj-yellow text-4xl font-semibold tabular-nums">
                            {value.toLocaleString()}
                            {suffix}
                        </div>
                        <div className="tracking-[0.01em] text-xs font-bold text-vj-muted mt-1">
                            {label}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default JamStatBar;
