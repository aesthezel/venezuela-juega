import { memo } from 'preact/compat';
import { useMemo } from 'preact/hooks';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faArrowRight,
    faBookOpen,
    faCalendarAlt,
    faClock,
    faInfoCircle,
    faPlus,
} from '@fortawesome/free-solid-svg-icons';
import type { Game } from '@/types';
import { getAllDocs } from '@/features/docs/registry';
import { formatShortReleaseDate } from '@/common/components/layout/header/headerData';
import { selectHomeUpcomingGames } from '../homeData';

interface HomeCommunityHubStripProps {
    games: Game[];
    calendarEnabled: boolean;
    catalogEnabled?: boolean;
    gameDetailEnabled?: boolean;
    docsEnabled: boolean;
    aboutEnabled: boolean;
    addGameEnabled: boolean;
    onNavigate: (path: string) => void;
}

export const HomeCommunityHubStrip = memo(({
    games,
    calendarEnabled,
    catalogEnabled = true,
    gameDetailEnabled = true,
    docsEnabled,
    aboutEnabled,
    addGameEnabled,
    onNavigate,
}: HomeCommunityHubStripProps) => {
    const upcomingGames = useMemo(
        () => (calendarEnabled ? selectHomeUpcomingGames(games, new Date(), 3) : []),
        [games, calendarEnabled]
    );

    const docs = useMemo(
        () => (docsEnabled ? getAllDocs().slice(0, 3) : []),
        [docsEnabled]
    );

    const showCalendarCard = calendarEnabled;
    const showDocsCard = docsEnabled;
    const showAboutCard = aboutEnabled || addGameEnabled;

    const cardCount =
        (showCalendarCard ? 1 : 0) + (showDocsCard ? 1 : 0) + (showAboutCard ? 1 : 0);

    if (cardCount === 0) return null;

    const gridCols =
        cardCount === 1
            ? 'grid-cols-1'
            : cardCount === 2
                ? 'grid-cols-1 md:grid-cols-2'
                : 'grid-cols-1 lg:grid-cols-3';

    const canOpenGameDetail = catalogEnabled && gameDetailEnabled;

    return (
        <section
            aria-labelledby="home-community-strip-heading"
            data-testid="home-community-strip"
            className={`grid ${gridCols} gap-4`}
        >
            <h2 id="home-community-strip-heading" className="sr-only">
                Más secciones de Venezuela Juega
            </h2>
            {/* Card 1: Calendar */}
            {showCalendarCard && (
                <div className="rounded-2xl border border-white/[0.08] bg-base-200/60 p-5 sm:p-6 flex flex-col justify-between gap-4">
                    <div className="space-y-4">
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                                <span className="w-9 h-9 rounded-xl bg-brand-gold/15 border border-brand-gold/30 text-brand-gold flex items-center justify-center shrink-0">
                                    <FontAwesomeIcon icon={faCalendarAlt} className="text-sm" aria-hidden="true" />
                                </span>
                                <div>
                                    <h3 className="text-base font-black text-white">Calendario</h3>
                                    <p className="text-xs text-base-content/60">
                                        Lanzamientos recientes y próximos
                                    </p>
                                </div>
                            </div>
                        </div>

                        {upcomingGames.length > 0 ? (
                            <div className="space-y-2">
                                {upcomingGames.map(({ game, date, isUpcoming }) => (
                                    <button
                                        key={game.uid || game.slug || game.id}
                                        type="button"
                                        onClick={() =>
                                            onNavigate(
                                                canOpenGameDetail
                                                    ? `/game/${game.slug}`
                                                    : '/calendar'
                                            )
                                        }
                                        className="w-full p-2.5 rounded-xl bg-surface-900/70 hover:bg-surface-800 border border-white/[0.06] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer group"
                                    >
                                        <span className="text-xs font-bold text-white truncate group-hover:text-accent-teal transition-colors">
                                            {game.title}
                                        </span>
                                        <span
                                            className={`shrink-0 px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                                                isUpcoming
                                                    ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300'
                                                    : 'bg-white/[0.05] border-white/10 text-base-content/70'
                                            }`}
                                        >
                                            {formatShortReleaseDate(date)}
                                        </span>
                                    </button>
                                ))}
                            </div>
                        ) : (
                            <p className="text-xs text-base-content/60">
                                Consulta la línea temporal de estrenos de estudios venezolanos.
                            </p>
                        )}
                    </div>

                    <button
                        type="button"
                        onClick={() => onNavigate('/calendar')}
                        className="min-h-[42px] w-full px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-bold text-white flex items-center justify-center gap-2 transition-colors cursor-pointer group"
                    >
                        <span>Abrir calendario</span>
                        <FontAwesomeIcon
                            icon={faArrowRight}
                            className="text-[10px] text-brand-gold group-hover:translate-x-0.5 transition-transform"
                            aria-hidden="true"
                        />
                    </button>
                </div>
            )}

            {/* Card 2: Resources / Docs */}
            {showDocsCard && (
                <div className="rounded-2xl border border-white/[0.08] bg-base-200/60 p-5 sm:p-6 flex flex-col justify-between gap-4">
                    <div className="space-y-4">
                        <div className="flex items-center gap-2.5">
                            <span className="w-9 h-9 rounded-xl bg-primary/15 border border-primary/30 text-primary flex items-center justify-center shrink-0">
                                <FontAwesomeIcon icon={faBookOpen} className="text-sm" aria-hidden="true" />
                            </span>
                            <div>
                                <h3 className="text-base font-black text-white">
                                    Recursos para creadores
                                </h3>
                                <p className="text-xs text-base-content/60">
                                    Guías legales, negocio y pipeline
                                </p>
                            </div>
                        </div>

                        {docs.length > 0 ? (
                            <div className="space-y-2">
                                {docs.map((doc) => (
                                    <button
                                        key={doc.slug}
                                        type="button"
                                        onClick={() => onNavigate(`/docs/${doc.slug}`)}
                                        className="w-full p-2.5 rounded-xl bg-surface-900/70 hover:bg-surface-800 border border-white/[0.06] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer group"
                                    >
                                        <span className="text-xs font-bold text-white truncate group-hover:text-primary transition-colors">
                                            {doc.title}
                                        </span>
                                        <span className="shrink-0 inline-flex items-center gap-1 text-[10px] font-semibold text-base-content/55">
                                            <FontAwesomeIcon icon={faClock} className="text-[9px]" aria-hidden="true" />
                                            {doc.readingTime ?? 5}m
                                        </span>
                                    </button>
                                ))}
                            </div>
                        ) : (
                            <p className="text-xs text-base-content/60">
                                Documentación abierta para estudios y equipos independientes.
                            </p>
                        )}
                    </div>

                    <button
                        type="button"
                        onClick={() => onNavigate('/docs')}
                        className="min-h-[42px] w-full px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-bold text-white flex items-center justify-center gap-2 transition-colors cursor-pointer group"
                    >
                        <span>Explorar recursos</span>
                        <FontAwesomeIcon
                            icon={faArrowRight}
                            className="text-[10px] text-primary group-hover:translate-x-0.5 transition-transform"
                            aria-hidden="true"
                        />
                    </button>
                </div>
            )}

            {/* Card 3: Initiative & Add Game */}
            {showAboutCard && (
                <div className="rounded-2xl border border-white/[0.08] bg-gradient-to-br from-accent-teal/[0.1] via-base-200/70 to-base-300/60 p-5 sm:p-6 flex flex-col justify-between gap-4">
                    <div className="space-y-3">
                        <div className="flex items-center gap-2.5">
                            <span className="w-9 h-9 rounded-xl bg-accent-teal/15 border border-accent-teal/30 text-accent-teal flex items-center justify-center shrink-0">
                                <FontAwesomeIcon icon={faInfoCircle} className="text-sm" aria-hidden="true" />
                            </span>
                            <div>
                                <h3 className="text-base font-black text-white">
                                    Sobre Venezuela Juega
                                </h3>
                                <p className="text-xs text-base-content/60">
                                    Archivo comunitario desde 2020
                                </p>
                            </div>
                        </div>

                        <p className="text-xs sm:text-sm text-base-content/75 leading-relaxed">
                            Iniciativa sin fines de lucro que preserva la memoria histórica del desarrollo de videojuegos en Venezuela. ¿Falta tu proyecto o estudio?
                        </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                        {aboutEnabled && (
                            <button
                                type="button"
                                onClick={() => onNavigate('/about')}
                                className="flex-1 min-w-[140px] min-h-[42px] px-4 py-2 rounded-xl bg-white/[0.07] hover:bg-white/[0.13] border border-white/10 text-xs font-bold text-white flex items-center justify-center gap-2 transition-colors cursor-pointer"
                            >
                                <span>Conoce la iniciativa</span>
                            </button>
                        )}
                        {addGameEnabled && (
                            <button
                                type="button"
                                onClick={() => onNavigate('/add-game')}
                                className="flex-1 min-w-[140px] min-h-[42px] px-4 py-2 rounded-xl bg-accent-teal hover:bg-accent-teal-dark text-surface-950 hover:text-white text-xs font-black flex items-center justify-center gap-2 transition-colors cursor-pointer"
                            >
                                <FontAwesomeIcon icon={faPlus} className="text-[11px]" aria-hidden="true" />
                                <span>Añadir juego</span>
                            </button>
                        )}
                    </div>
                </div>
            )}
        </section>
    );
});

export default HomeCommunityHubStrip;
