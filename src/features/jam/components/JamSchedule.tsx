import { h } from 'preact';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCalendarDays } from '@fortawesome/free-solid-svg-icons';
import { useRef, useEffect } from 'preact/hooks';
import type { JamEvent } from '../types';
import { renderRichText } from '../renderRichText';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

interface JamScheduleProps {
    jam: JamEvent;
}

const JamSchedule = ({ jam }: JamScheduleProps) => {
    const sectionRef = useRef<HTMLElement>(null);

    useEffect(() => {
        const el = sectionRef.current;
        if (!el) return;

        const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (prefersReducedMotion) return;

        const ctx = gsap.context(() => {
            // Línea vertical central: se dibuja al pasar por la sección
            const line = el.querySelector<HTMLElement>('[data-schedule-line]');
            if (line) {
                gsap.fromTo(
                    line,
                    { scaleY: 0 },
                    {
                        scaleY: 1,
                        duration: 1.2,
                        ease: 'power2.out',
                        transformOrigin: 'top center',
                        scrollTrigger: {
                            trigger: el,
                            start: 'top 70%',
                            toggleActions: 'play none none none',
                        },
                    }
                );
            }

            // Tarjetas de cada fase: entran desde afuera, alternando lado
            el.querySelectorAll<HTMLElement>('[data-schedule-card]').forEach((card) => {
                const fromLeft = card.dataset.scheduleFrom === 'left';
                gsap.fromTo(
                    card,
                    { opacity: 0, x: fromLeft ? -220 : 220 },
                    {
                        opacity: 1,
                        x: 0,
                        duration: 1,
                        ease: 'power3.out',
                        immediateRender: true,
                        scrollTrigger: {
                            trigger: card,
                            start: 'top 85%',
                            toggleActions: 'play none none none',
                        },
                    }
                );
            });

            // Iconos centrales: pop con rebote
            el.querySelectorAll<HTMLElement>('[data-schedule-icon]').forEach((icon) => {
                gsap.fromTo(
                    icon,
                    { opacity: 0, scale: 0.5 },
                    {
                        opacity: 1,
                        scale: 1,
                        duration: 0.7,
                        ease: 'back.out(1.7)',
                        immediateRender: true,
                        scrollTrigger: {
                            trigger: icon,
                            start: 'top 90%',
                            toggleActions: 'play none none none',
                        },
                    }
                );
            });
        }, el);

        return () => ctx.revert();
    }, []);

    if (!jam.phases.length) return null;

    const formatDate = (d: Date | null | undefined) => {
        if (!d) return 'TBA';
        return d.toLocaleDateString('es-VE', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
        });
    };

    return (
        <section ref={sectionRef} className="py-24 px-6 bg-vj-bg">
            <div className="max-w-5xl mx-auto">
                <div className="text-center mb-20">
                    <h2 className="text-[length:var(--vj-text-h2)] font-semibold text-center text-vj-text mb-4 font-medium">
                        CRONOGRAMA
                    </h2>
                </div>

                <div className="relative">
                    {/* Línea vertical central simple */}
                    <div
                        data-schedule-line
                        className="absolute left-1/2 top-0 bottom-0 w-[2px] bg-vj-border -translate-x-1/2 hidden md:block"
                    />

                    <div className="flex flex-col gap-12 sm:gap-16">
                        {jam.phases.map((phase, i) => {
                            const isEven = i % 2 === 0;

                            return (
                                <div key={phase.label} className={`flex flex-col md:flex-row items-center justify-between w-full ${isEven ? 'md:flex-row-reverse' : ''}`}>
                                    {/* Espacio vacío en desktop */}
                                    <div className="hidden md:block md:w-5/12" />

                                    {/* Icono central */}
                                    <div
                                        data-schedule-icon
                                        className="relative z-10 flex items-center justify-center w-12 h-12 rounded-full bg-vj-surface border border-vj-hairline text-vj-muted shrink-0 mb-6 md:mb-0"
                                        aria-hidden="true"
                                    >
                                        <FontAwesomeIcon icon={faCalendarDays} className="text-sm" />
                                    </div>

                                    {/* Tarjeta de contenido */}
                                    <div
                                        data-schedule-card
                                        data-schedule-from={isEven ? 'left' : 'right'}
                                        className="w-full md:w-5/12"
                                    >
                                        <div className={`p-6 rounded-vj bg-vj-surface border border-vj-hairline ${isEven ? 'md:text-right' : 'md:text-left'} text-center`}>
                                            <div className="text-vj-muted font-mono text-xs mb-3 tabular-nums">
                                                {formatDate(phase.startDate)}
                                                {phase.endDate && phase.endDate !== phase.startDate && (
                                                    <span> — {formatDate(phase.endDate)}</span>
                                                )}
                                            </div>
                                            <h3 className="text-xl sm:text-2xl font-semibold text-vj-text mb-3 tracking-tight">
                                                {phase.label}
                                            </h3>
                                            {phase.description && (
                                                <p className="text-vj-text-soft leading-relaxed text-base">
                                                    {renderRichText(phase.description)}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>
        </section>
    );
};

export default JamSchedule;
