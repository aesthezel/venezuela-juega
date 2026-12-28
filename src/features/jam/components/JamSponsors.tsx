import { h } from 'preact';
import { useRef, useEffect } from 'preact/hooks';
import { gsap } from 'gsap';
import type { JamEvent, JamSponsorsSection } from '../types';

interface JamSponsorsProps {
    jam: JamEvent;
    section?: JamSponsorsSection;
}

const JamSponsors = ({ jam, section }: JamSponsorsProps) => {
    const rowRef = useRef<HTMLDivElement>(null);
    const items = section?.items ?? jam.sponsors;

    useEffect(() => {
        const row = rowRef.current;
        if (!row || items.length === 0) return;
        if (
            typeof window === 'undefined' ||
            typeof window.matchMedia !== 'function' ||
            window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ) {
            return;
        }

        const wiggle = (logo: HTMLElement) => {
            gsap.to(logo, {
                keyframes: [
                    { x: -6, rotate: -5, duration: 0.1 },
                    { x: 6, rotate: 5, duration: 0.1 },
                    { x: -5, rotate: -4, duration: 0.1 },
                    { x: 5, rotate: 4, duration: 0.1 },
                    { x: -3, rotate: -2.5, duration: 0.1 },
                    { x: 3, rotate: 2.5, duration: 0.1 },
                    { x: 0, rotate: 0, duration: 0.13 },
                ],
                ease: 'none',
            });
        };

        const findLogo = (target: EventTarget | null): HTMLElement | null =>
            target instanceof HTMLElement ? target.closest<HTMLElement>('[data-sponsor-logo]') : null;

        const onMouseOver = (e: MouseEvent) => {
            const logo = findLogo(e.target);
            if (logo && row.contains(logo)) wiggle(logo);
        };

        const onMouseOut = (e: MouseEvent) => {
            const logo = findLogo(e.target);
            if (!logo) return;
            const related = e.relatedTarget instanceof Node ? e.relatedTarget : null;
            if (related && logo.contains(related)) return;
            gsap.killTweensOf(logo);
        };

        row.addEventListener('mouseover', onMouseOver);
        row.addEventListener('mouseout', onMouseOut);
        return () => {
            row.removeEventListener('mouseover', onMouseOver);
            row.removeEventListener('mouseout', onMouseOut);
            gsap.killTweensOf(row.querySelectorAll('[data-sponsor-logo]'));
        };
    }, [items.length]);

    if (!items.length) return null;

    const title = section?.title || 'Sponsors y aliados';
    const subtitle = section?.subtitle || '';

    return (
        <section className="py-14 px-6 bg-vj-surface/40 border-y border-vj-border/60">
            <div className="max-w-4xl mx-auto flex flex-col items-center gap-6">
                <div className="text-center space-y-1">
                    <h2 className="text-xs tracking-[0.01em] text-vj-muted font-bold">
                        {title}
                    </h2>
                    {subtitle && (
                        <p className="text-sm text-vj-text-soft">{subtitle}</p>
                    )}
                </div>
                <div ref={rowRef} className="flex flex-wrap items-center justify-center gap-10 sm:gap-14">
                    {items.map((s, idx) =>
                        s.url ? (
                            <a
                                key={`${s.name}-${idx}`}
                                href={s.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                data-sponsor-logo
                                className="min-h-[44px] inline-flex items-center px-2 rounded-vj-sm opacity-90 hover:opacity-100 transition-opacity"
                                aria-label={`Visitar sitio de ${s.name}`}
                            >
                                <img
                                    src={s.logo}
                                    alt={s.name}
                                    className={s.height ? 'w-auto object-contain' : 'h-12 w-auto object-contain'}
                                    style={s.height ? { height: s.height } : undefined}
                                />
                            </a>
                        ) : (
                            <span key={`${s.name}-${idx}`} data-sponsor-logo className="opacity-90">
                                <img
                                    src={s.logo}
                                    alt={s.name}
                                    className={s.height ? 'w-auto object-contain' : 'h-12 w-auto object-contain'}
                                    style={s.height ? { height: s.height } : undefined}
                                />
                            </span>
                        )
                    )}
                </div>
            </div>
        </section>
    );
};

export default JamSponsors;
