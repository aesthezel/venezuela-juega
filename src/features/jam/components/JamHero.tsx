import { h } from 'preact';
import type { CSSProperties } from 'preact/compat';
import { useRef, useEffect } from 'preact/hooks';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { JamEvent } from '../types';
import { scrollToJamGames } from '../scrollToJamGames';
import JamCountdown from './JamCountdown';

gsap.registerPlugin(ScrollTrigger);

interface JamHeroProps {
    jam: JamEvent;
    /** Whether the jam has games to link to (resolved from the spreadsheet). */
    hasGames?: boolean;
}

const statusLabel: Record<string, string> = {
    upcoming: 'PRÓXIMAMENTE',
    open: 'INSCRIPCIONES ABIERTAS',
    active: 'EN CURSO',
    voting: 'VOTACIÓN ABIERTA',
    ended: 'FINALIZADO',
    draft: 'BORRADOR',
};

const statusColor: Record<string, string> = {
    upcoming: 'badge-warning',
    open: 'badge-success',
    active: 'badge-success',
    voting: 'badge-info',
    ended: 'badge-neutral',
    draft: 'badge-ghost',
};

const JamHero = ({ jam, hasGames = false }: JamHeroProps) => {
    const heroRef = useRef<HTMLDivElement>(null);
    const logoRef = useRef<HTMLDivElement>(null);
    const titleRef = useRef<HTMLHeadingElement>(null);
    const subRef = useRef<HTMLParagraphElement>(null);
    const badgeRef = useRef<HTMLDivElement>(null);
    const ctaRef = useRef<HTMLDivElement>(null);
    const scrollRef = useRef<HTMLButtonElement>(null);
    const registerBtnRef = useRef<HTMLAnchorElement>(null);

    useEffect(() => {
        const ctx = gsap.context(() => {
            const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
            tl.from(badgeRef.current, { y: -20, opacity: 0, duration: 0.5 })
                .from(logoRef.current, { scale: 0.85, opacity: 0, duration: 0.7 }, '-=0.2')
                .from(titleRef.current, { y: 40, opacity: 0, duration: 0.7 }, '-=0.4')
                .from(subRef.current, { y: 30, opacity: 0, duration: 0.6 }, '-=0.4')
                .from(ctaRef.current, { y: 20, opacity: 0, duration: 0.5 }, '-=0.3')
                .from(scrollRef.current, { opacity: 0, duration: 0.6, delay: 0.4 });
        }, heroRef);

        const now = new Date();
        const registrationOpen =
            Boolean(jam.registrationUrl) &&
            (!jam.registrationOpenDate || now >= jam.registrationOpenDate) &&
            (!jam.registrationCloseDate || now <= jam.registrationCloseDate);

        const btn = registerBtnRef.current;
        let pulse: gsap.core.Tween | undefined;
        const hoverHandlers: Array<[string, EventListener]> = [];

        if (btn && registrationOpen && typeof window !== 'undefined' && typeof window.matchMedia === 'function' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            const accent = jam.accentColor ?? '#e34262';
            pulse = gsap.to(btn, {
                scale: 1.04,
                boxShadow: `0 0 22px ${accent}99, 0 0 44px ${accent}44`,
                duration: 1.1,
                yoyo: true,
                repeat: -1,
                ease: 'sine.inOut',
            });
            const onEnter = () => pulse?.pause();
            const onLeave = () => pulse?.resume();
            hoverHandlers.push(['mouseenter', onEnter], ['mouseleave', onLeave]);
            hoverHandlers.forEach(([event, handler]) => btn.addEventListener(event, handler));
        }

        return () => {
            ctx.revert();
            hoverHandlers.forEach(([event, handler]) => btn?.removeEventListener(event, handler));
        };
    }, [jam]);

    const scrollToNextSection = () => {
        const next = heroRef.current?.nextElementSibling;
        if (next) {
            next.scrollIntoView({ behavior: 'smooth' });
        } else {
            window.scrollTo({ top: window.innerHeight, behavior: 'smooth' });
        }
    };

    const gradient = jam.heroGradient;
    const accent = jam.accentColor ?? '#e34262';
    const accentText = jam.accentTextColor ?? '#ffffff';

    // --- Registration window logic ---
    const now = new Date();
    const afterOpen = !jam.registrationOpenDate || now >= jam.registrationOpenDate;
    const beforeClose = !jam.registrationCloseDate || now <= jam.registrationCloseDate;
    const isRegistrationOpen = Boolean(jam.registrationUrl) && afterOpen && beforeClose;

    const isEnded = jam.status === 'ended';

    // Hint text shown when the window is closed
    const registrationHint = jam.registrationUrl
        ? !afterOpen
            ? `Inscripciones desde el ${jam.registrationOpenDate!.toLocaleDateString('es-VE', { day: 'numeric', month: 'short' })}`
            : !beforeClose
                ? 'Inscripciones cerradas'
                : null
        : null;

    const heroStyle: CSSProperties = jam.heroImage
        ? {
            backgroundImage: `url(${jam.heroImage})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
        }
        : {};

    const heroBase = 'relative w-full min-h-[90svh] flex flex-col justify-center items-center overflow-hidden';
    const heroClass = jam.heroImage || !jam.heroGradient
        ? heroBase
        : `${heroBase} bg-gradient-to-br ${gradient}`;

    return (
        <div ref={heroRef} className={heroClass} style={heroStyle}>

            {/* ── Overlays ─────────────────────────────── */}
            {jam.heroImage ? (
                <>
                    <div
                        className="absolute inset-0 z-0"
                        style={{ backgroundColor: 'rgba(10,5,20,0.70)' }}
                    />
                </>
            ) : (
                <div
                    className="absolute inset-0 pointer-events-none z-0"
                    style={{
                        background: `radial-gradient(ellipse 70% 50% at 50% 40%, ${accent}22 0%, transparent 70%)`,
                    }}
                />
            )}

            {/* ── Contenido principal ──────────────────── */}
            <div
                className={[
                    'relative z-10',
                    'w-full max-w-2xl lg:max-w-4xl xl:max-w-5xl',
                    'mx-auto px-4 sm:px-6 lg:px-8',
                    'pt-12 pb-24 sm:pb-32 lg:pb-60',
                    'flex flex-col items-center text-center',
                    'gap-3 sm:gap-4 md:gap-5 lg:gap-7',
                ].join(' ')}
            >

                {/* Badge de estado */}
                <div ref={badgeRef}>
                    <span
                        className={`badge badge-md font-black tracking-widest text-xs uppercase rounded-vj-sm ${statusColor[jam.status] ?? 'badge-neutral'}`}
                    >
                        {statusLabel[jam.status] ?? jam.status.toUpperCase()}
                    </span>
                </div>

                {/* Logo */}
                <div ref={logoRef} className="flex flex-col items-center w-full">
                    {jam.logo ? (
                        <img
                            src={jam.logo}
                            alt={`Logo de ${jam.shortName ?? jam.name}`}
                            className="w-auto object-contain drop-shadow-2xl h-20 sm:h-32 md:h-44 lg:h-56 xl:h-64 max-h-[18svh]"
                        />
                    ) : (
                        <div
                            className="w-14 h-14 sm:w-16 sm:h-16 md:w-20 md:h-20 rounded-vj flex items-center justify-center text-2xl sm:text-3xl md:text-4xl shadow-2xl border border-vj-border/70"
                            style={{
                                background: `linear-gradient(90deg, ${accent}33 0%, ${accent}11 100%)`,
                                boxShadow: `0 0 40px ${accent}44`,
                            }}
                            aria-hidden="true"
                        >
                            🎮
                        </div>
                    )}
                </div>

                {/* Título */}
                <h1
                    ref={titleRef}
                    className="font-black leading-none tracking-tight text-vj-text text-2xl sm:text-4xl md:text-5xl lg:text-6xl xl:text-7xl text-balance"
                    style={{ textShadow: `0 20px 200px ${accent}30` }}
                >
                    {jam.name}
                </h1>

                {/* Tagline */}
                {jam.tagline && (
                    <p
                        ref={subRef}
                        className="font-medium text-vj-text-soft text-sm sm:text-base md:text-lg max-w-xs sm:max-w-sm md:max-w-xl lg:max-w-2xl"
                    >
                        {jam.tagline}
                    </p>
                )}

                {/* Countdown + CTA */}
                <div ref={ctaRef} className="flex flex-col items-center gap-2 sm:gap-3 w-full">
                    {jam.status === 'upcoming' && (
                        jam.startDate ? (
                            <JamCountdown targetDate={jam.startDate} label="para el inicio" />
                        ) : (
                            <div className="flex flex-col items-center gap-1">
                                <span
                                    className="text-2xl sm:text-3xl font-black tracking-[0.3em] uppercase"
                                    style={{ color: accent }}
                                >
                                    TBA
                                </span>
                                <span className="text-xs text-vj-muted uppercase tracking-widest">
                                    Fechas por confirmar
                                </span>
                            </div>
                        )
                    )}

                    {/* Rango de fechas */}
                    {jam.startDate && jam.endDate && (
                        <div className="flex items-center gap-2 text-vj-text-soft">
                            <span className="text-xs font-medium uppercase tracking-widest">
                                {jam.startDate.toLocaleDateString('es-VE', { day: 'numeric', month: 'short' })}
                                {' — '}
                                {jam.endDate.toLocaleDateString('es-VE', { day: 'numeric', month: 'short', year: 'numeric' })}
                            </span>
                        </div>
                    )}

                    {/* CTAs: inscripción / participación o juegos si la jam finalizó */}
                    {isEnded ? (
                        <>
                            {hasGames && (
                                <button
                                    type="button"
                                    onClick={() => scrollToJamGames()}
                                    className="min-h-[44px] px-6 py-2.5 rounded-vj-sm text-sm font-black shadow-2xl mt-1 border-2 cursor-pointer transition-opacity hover:opacity-90"
                                    style={{
                                        backgroundColor: accent,
                                        color: accentText,
                                        borderColor: accent,
                                    }}
                                    aria-label={`Ver los juegos realizados en ${jam.name}`}
                                >
                                    Ver los juegos realizados
                                </button>
                            )}

                            {jam.submissionUrl && (
                                <a
                                    href={jam.submissionUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="min-h-[44px] px-6 py-2.5 rounded-vj-sm text-sm font-black border-2 border-vj-border text-vj-text hover:border-vj-yellow mt-1 inline-flex items-center transition-colors"
                                    aria-label={`Ver ${jam.name} en ${jam.platform ?? 'Itch.io'} (abre en nueva pestaña)`}
                                >
                                    Ver en {jam.platform ?? 'Itch.io'}
                                </a>
                            )}
                        </>
                    ) : (
                        <>
                            {/* Botón de Inscripción (opcional) */}
                            {jam.registrationUrl && (
                                isRegistrationOpen ? (
                                    <a
                                        ref={registerBtnRef}
                                        href={jam.registrationUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="min-h-[44px] px-6 py-2.5 rounded-vj-sm text-sm font-black shadow-2xl mt-1 border-2 inline-flex items-center"
                                        style={{
                                            backgroundColor: accent,
                                            color: accentText,
                                            borderColor: accent,
                                        }}
                                        aria-label={`Inscribirse en ${jam.name} (abre en nueva pestaña)`}
                                    >
                                        {jam.registrationLabel ?? 'Inscribirse'}
                                    </a>
                                ) : (
                                    <div className="flex flex-col items-center gap-1">
                                        <button
                                            type="button"
                                            disabled
                                            className="min-h-[44px] px-6 py-2.5 rounded-vj-sm bg-vj-surface-2 border border-vj-border text-vj-muted text-sm font-black mt-1 opacity-60 cursor-not-allowed"
                                            aria-label={registrationHint ?? 'Inscripciones no disponibles'}
                                        >
                                            {jam.registrationLabel ?? 'Inscribirse'}
                                        </button>
                                        {registrationHint && (
                                            <span className="text-xs text-vj-muted uppercase tracking-widest">
                                                {registrationHint}
                                            </span>
                                        )}
                                    </div>
                                )
                            )}

                            {/* Botón de participación / plataforma */}
                            {jam.submissionUrl ? (
                                <a
                                    href={jam.submissionUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className={[
                                        'min-h-[44px] px-6 py-2.5 rounded-vj-sm text-sm font-black border-2 shadow-lg mt-1 inline-flex items-center transition-colors',
                                        isRegistrationOpen ? 'border-vj-border bg-vj-surface-2/80 text-vj-text hover:border-vj-yellow' : 'border-0 shadow-2xl',
                                    ].join(' ')}
                                    style={isRegistrationOpen ? {} : { backgroundColor: accent, color: accentText }}
                                    aria-label={`Participar en ${jam.name} en ${jam.platform ?? 'Itch.io'} (abre en nueva pestaña)`}
                                >
                                    Participar en {jam.platform ?? 'Itch.io'}
                                </a>
                            ) : (
                                !isRegistrationOpen && !jam.registrationUrl && (
                                    <button
                                        type="button"
                                        disabled
                                        className="min-h-[44px] px-6 py-2.5 rounded-vj-sm bg-vj-surface-2 border border-vj-border text-vj-muted text-sm font-black mt-1 opacity-60 cursor-not-allowed"
                                        aria-label="Inscripciones próximamente"
                                    >
                                        Próximamente en {jam.platform ?? 'Itch.io'}
                                    </button>
                                )
                            )}
                        </>
                    )}
                </div>

            </div>

            {/* ── Scroll CTA ───────────────────────────── */}
            <button
                ref={scrollRef}
                type="button"
                onClick={scrollToNextSection}
                className={[
                    'absolute bottom-5 sm:bottom-8 left-1/2 -translate-x-1/2 z-10',
                    'min-h-[44px] px-3 py-1 rounded-vj-sm flex flex-col items-center gap-1 cursor-pointer',
                    'text-vj-text-soft hover:text-vj-text transition-colors duration-300',
                    'group',
                ].join(' ')}
                aria-label="Bajar para ver más contenido"
            >
                <span className="text-xs font-black uppercase tracking-widest">
                    Descubre más
                </span>
                <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="w-6 h-6 animate-bounce group-hover:scale-110 transition-transform duration-300"
                    aria-hidden="true"
                >
                    <path d="M6 9l6 6 6-6" />
                </svg>
            </button>
        </div>
    );
};

export default JamHero;
