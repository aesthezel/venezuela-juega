import { h } from 'preact';
import type { CSSProperties } from 'preact/compat';
import { useRef, useEffect } from 'preact/hooks';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faGamepad } from '@fortawesome/free-solid-svg-icons';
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
    upcoming: 'Próximamente',
    open: 'Inscripciones abiertas',
    active: 'En curso',
    voting: 'Votación abierta',
    ended: 'Finalizado',
    draft: 'Borrador',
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

        return () => ctx.revert();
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
            {jam.heroImage && (
                <div
                    className="absolute inset-0 z-0"
                    style={{ backgroundColor: 'rgba(14,15,18,0.78)' }}
                />
            )}

            {/* ── Contenido principal ──────────────────── */}
            <div
                className={[
                    'relative z-10',
                    'w-full max-w-2xl lg:max-w-4xl xl:max-w-5xl',
                    'mx-auto px-4 sm:px-6 lg:px-8',
                    'pt-12 pb-24 sm:pb-32 lg:pb-48',
                    'flex flex-col items-center text-center',
                    'gap-4 sm:gap-5 lg:gap-6',
                ].join(' ')}
            >

                {/* Badge de estado */}
                <div ref={badgeRef}>
                    <span
                        className={`badge badge-md font-medium text-xs rounded-md ${statusColor[jam.status] ?? 'badge-neutral'}`}
                    >
                        {statusLabel[jam.status] ?? jam.status}
                    </span>
                </div>

                {/* Logo */}
                <div ref={logoRef} className="flex flex-col items-center w-full">
                    {jam.logo ? (
                        <img
                            src={jam.logo}
                            alt={`Logo de ${jam.shortName ?? jam.name}`}
                            className="w-auto object-contain h-20 sm:h-32 md:h-44 lg:h-52 max-h-[18svh]"
                        />
                    ) : (
                        <div
                            className="w-16 h-16 rounded-vj bg-vj-surface border border-vj-hairline flex items-center justify-center text-vj-muted"
                            aria-hidden="true"
                        >
                            <FontAwesomeIcon icon={faGamepad} className="text-2xl" />
                        </div>
                    )}
                </div>

                {/* Título */}
                <h1
                    ref={titleRef}
                    className="font-semibold leading-[1.06] tracking-tight text-vj-text text-3xl sm:text-4xl md:text-5xl lg:text-6xl text-balance"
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
                                    className="text-2xl sm:text-3xl font-semibold tracking-[0.01em]"
                                    style={{ color: accent }}
                                >
                                    TBA
                                </span>
                                <span className="text-xs text-vj-muted tracking-[0.01em]">
                                    Fechas por confirmar
                                </span>
                            </div>
                        )
                    )}

                    {/* Rango de fechas */}
                    {jam.startDate && jam.endDate && (
                        <div className="flex items-center gap-2 text-vj-text-soft">
                            <span className="text-xs font-medium tracking-[0.01em]">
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
                                    className="min-h-[44px] px-6 py-2.5 rounded-vj-sm text-sm font-semibold shadow-2xl mt-1 border-2 cursor-pointer transition-opacity hover:opacity-90"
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
                                    className="min-h-[44px] px-6 py-2.5 rounded-vj-sm text-sm font-semibold border-2 border-vj-border text-vj-text hover:border-vj-yellow mt-1 inline-flex items-center transition-colors"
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
                                        href={jam.registrationUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="min-h-[44px] px-6 py-2.5 rounded-vj-sm text-sm font-semibold mt-1 border-2 inline-flex items-center transition-colors hover:brightness-105"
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
                                            className="min-h-[44px] px-6 py-2.5 rounded-vj-sm bg-vj-surface-2 border border-vj-border text-vj-muted text-sm font-semibold mt-1 opacity-60 cursor-not-allowed"
                                            aria-label={registrationHint ?? 'Inscripciones no disponibles'}
                                        >
                                            {jam.registrationLabel ?? 'Inscribirse'}
                                        </button>
                                        {registrationHint && (
                                            <span className="text-xs text-vj-muted tracking-[0.01em]">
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
                                        'min-h-[44px] px-6 py-2.5 rounded-vj-sm text-sm font-semibold border-2 shadow-lg mt-1 inline-flex items-center transition-colors',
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
                                        className="min-h-[44px] px-6 py-2.5 rounded-vj-sm bg-vj-surface-2 border border-vj-border text-vj-muted text-sm font-semibold mt-1 opacity-60 cursor-not-allowed"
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
                <span className="text-xs font-medium text-vj-muted">
                    Descubre más
                </span>
                <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="w-5 h-5 text-vj-muted"
                    aria-hidden="true"
                >
                    <path d="M6 9l6 6 6-6" />
                </svg>
            </button>
        </div>
    );
};

export default JamHero;
