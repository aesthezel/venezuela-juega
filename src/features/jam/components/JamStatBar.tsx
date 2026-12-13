import { h } from 'preact';
import { useRef, useEffect } from 'preact/hooks';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { JamEvent } from '../types';

gsap.registerPlugin(ScrollTrigger);

interface JamStatBarProps {
    jam: JamEvent;
}

const JamStatBar = ({ jam }: JamStatBarProps) => {
    const stats = jam.stats;
    if (!stats || (!stats.participants && !stats.submissions && !stats.countries)) return null;

    const sectionRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const el = sectionRef.current;
        if (!el) return;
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
    }, []);

    const items = [
        stats.participants && { value: stats.participants, label: 'Participantes' },
        stats.submissions && { value: stats.submissions, label: 'Juegos enviados' },
        stats.countries && { value: stats.countries, label: 'Países' },
    ].filter(Boolean) as { value: number; label: string }[];

    return (
        <div ref={sectionRef} className="py-12 px-4 bg-vj-bg-deep border-y border-vj-border">
            <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-vj-border shadow-xl w-full max-w-3xl mx-auto bg-vj-surface border border-vj-border rounded-vj overflow-hidden">
                {items.map(({ value, label }) => (
                    <div key={label} className="jam-stat-item p-6 text-center">
                        <div className="text-vj-yellow text-4xl font-black tabular-nums">
                            {value.toLocaleString()}+
                        </div>
                        <div className="uppercase tracking-widest text-xs font-bold text-vj-muted mt-1">{label}</div>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default JamStatBar;
