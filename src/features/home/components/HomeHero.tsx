import { memo } from 'preact/compat';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faArrowRight,
    faBookOpen,
    faCalendarAlt,
    faChartBar,
    faGamepad,
    faNewspaper,
    faPlus,
    faStar,
    faTowerBroadcast,
    faTrophy,
} from '@fortawesome/free-solid-svg-icons';
import type { Game } from '@/types';
import type { JamEvent } from '@/features/jam/types';
import HeroMosaicBackdrop from '@/features/catalog/components/HeroMosaicBackdrop';
import { getGameCoverSrc } from '@/common/components/layout/header/headerData';
import { selectHomeFeaturedGames } from '../homeData';

interface HomeHeroProps {
    games: Game[];
    jamGames: Game[];
    activeJams: JamEvent[];
    isConfigLoading?: boolean;
    catalogEnabled: boolean;
    gameDetailEnabled?: boolean;
    jamsEnabled: boolean;
    calendarEnabled: boolean;
    blogEnabled: boolean;
    docsEnabled: boolean;
    streamsEnabled: boolean;
    chartsEnabled: boolean;
    addGameEnabled: boolean;
    isLoading?: boolean;
    onGameClick: (game: Game) => void;
    onNavigate: (path: string) => void;
}

const HomeHeroTitle = memo(() => (
    <h1
        className="text-center text-4xl sm:text-6xl md:text-7xl font-extrabold leading-[1.06] tracking-tight drop-shadow-2xl bg-clip-text text-transparent"
        style={{
            backgroundImage: 'linear-gradient(to right, #f2b63d 0%, #457cd6 50%, #e34262 100%)',
            WebkitBackgroundClip: 'text',
            backgroundClip: 'text',
        }}
    >
        VENEZUELA <span className="block sm:inline">JUEGA</span>
    </h1>
));

const HeroFeaturedCard = ({
    game,
    onClick,
}: {
    game: Game;
    onClick: (game: Game) => void;
}) => {
    const coverSrc = getGameCoverSrc(game);
    const [imgError, setImgError] = useState(false);

    useEffect(() => {
        setImgError(false);
    }, [coverSrc]);

    return (
        <button
            type="button"
            onClick={() => onClick(game)}
            className="group relative flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-surface-900/75 hover:border-accent-teal/45 hover:bg-surface-800/90 transition-all duration-300 text-left cursor-pointer shadow-lg hover:-translate-y-0.5"
        >
            <div className="relative aspect-[16/9] w-full overflow-hidden bg-surface-950">
                {coverSrc && !imgError ? (
                    <img
                        src={coverSrc}
                        alt={game.title}
                        loading="lazy"
                        decoding="async"
                        onError={() => setImgError(true)}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-surface-800 via-surface-900 to-accent-teal-dark/30">
                        <FontAwesomeIcon
                            icon={faGamepad}
                            className="text-2xl text-accent-teal/60"
                            aria-hidden="true"
                        />
                    </div>
                )}
                <div
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-surface-950/90 via-transparent to-surface-950/20"
                    aria-hidden="true"
                />
                {game.isHighlighted && (
                    <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-brand-gold/25 border border-brand-gold/45 text-brand-gold text-[10px] font-black uppercase tracking-wider backdrop-blur-md">
                        <FontAwesomeIcon icon={faStar} className="text-[9px]" aria-hidden="true" />
                        Destacado
                    </span>
                )}
            </div>

            <div className="p-3 flex flex-col gap-0.5 min-w-0 w-full">
                <h3 className="text-sm font-bold text-white truncate group-hover:text-accent-teal transition-colors">
                    {game.title}
                </h3>
                <p className="text-[11px] text-base-content/60 truncate">
                    {game.developers?.[0] || 'Desarrollo venezolano'}
                </p>
            </div>
        </button>
    );
};

export const HomeHero = memo(({
    games,
    jamGames,
    activeJams,
    isConfigLoading = false,
    catalogEnabled,
    gameDetailEnabled = true,
    jamsEnabled,
    calendarEnabled,
    blogEnabled,
    docsEnabled,
    streamsEnabled,
    chartsEnabled,
    addGameEnabled,
    isLoading = false,
    onGameClick,
    onNavigate,
}: HomeHeroProps) => {
    const featuredGames = useMemo(() => selectHomeFeaturedGames(games, 4), [games]);
    const totalTitles =
        (catalogEnabled ? games.length : 0) + (jamsEnabled ? jamGames.length : 0);

    const quickPills = useMemo(
        () => [
            ...(calendarEnabled
                ? [{ path: '/calendar', label: 'Calendario', icon: faCalendarAlt, tone: 'text-brand-gold' }]
                : []),
            ...(blogEnabled
                ? [{ path: '/blog', label: 'Blog', icon: faNewspaper, tone: 'text-accent-teal' }]
                : []),
            ...(docsEnabled
                ? [{ path: '/docs', label: 'Recursos', icon: faBookOpen, tone: 'text-primary' }]
                : []),
            ...(streamsEnabled
                ? [{ path: '/streams', label: 'Streams', icon: faTowerBroadcast, tone: 'text-brand-red' }]
                : []),
            ...(chartsEnabled
                ? [{ path: '/charts', label: 'Métricas', icon: faChartBar, tone: 'text-accent-indigo' }]
                : []),
            ...(addGameEnabled
                ? [{ path: '/add-game', label: 'Añadir juego', icon: faPlus, tone: 'text-emerald-400' }]
                : []),
        ],
        [calendarEnabled, blogEnabled, docsEnabled, streamsEnabled, chartsEnabled, addGameEnabled]
    );

    return (
        <section
            aria-label="Inicio de Venezuela Juega"
            className="relative w-full overflow-hidden border-b border-white/[0.07] bg-surface-950"
        >
            <HeroMosaicBackdrop games={games} />

            <div className="relative z-10 container mx-auto px-4 sm:px-6 pt-20 pb-12 md:pt-28 md:pb-16 flex flex-col items-center">
                {/* Status Badge */}
                <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-4 py-1.5 text-[11px] sm:text-xs font-bold uppercase tracking-widest text-base-content/80 backdrop-blur-md shadow-lg">
                    <span className="relative flex h-2 w-2" aria-hidden="true">
                        <span className="animate-ping motion-reduce:animate-none absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
                    </span>
                    <span>
                        Hub de la industria venezolana
                        {!isConfigLoading && totalTitles > 0 ? ` · ${totalTitles} videojuegos` : ''}
                    </span>
                </div>

                {/* Title */}
                <HomeHeroTitle />

                {/* Subtitle */}
                <p className="mt-4 mb-7 text-center max-w-2xl text-sm sm:text-base md:text-lg font-light leading-relaxed text-base-content/75">
                    Descubre videojuegos creados en Venezuela, explora maratones Game Jam, sigue la actividad de la comunidad y consulta métricas del ecosistema local.
                </p>

                {/* Primary CTAs */}
                {isConfigLoading ? (
                    <div
                        className="flex flex-wrap items-center justify-center gap-3 mb-6"
                        aria-label="Cargando accesos principales"
                    >
                        <div className="skeleton h-12 w-48 rounded-xl opacity-45" />
                        <div className="skeleton h-12 w-40 rounded-xl opacity-35" />
                    </div>
                ) : (
                    (catalogEnabled || jamsEnabled) && (
                        <div className="flex flex-wrap items-center justify-center gap-3 mb-6">
                            {catalogEnabled && (
                                <button
                                    type="button"
                                    onClick={() => onNavigate('/games')}
                                    className="min-h-[48px] px-6 py-3 rounded-xl bg-accent-teal hover:bg-accent-teal-dark text-surface-950 hover:text-white font-black text-sm flex items-center gap-2.5 shadow-[0_12px_32px_rgba(0,161,133,0.28)] transition-all duration-200 cursor-pointer group"
                                >
                                    <FontAwesomeIcon icon={faGamepad} aria-hidden="true" />
                                    <span>Explorar catálogo</span>
                                    {games.length > 0 && (
                                        <span className="px-2 py-0.5 rounded-full bg-surface-950/20 text-xs font-black">
                                            {games.length}
                                        </span>
                                    )}
                                    <FontAwesomeIcon
                                        icon={faArrowRight}
                                        className="text-xs group-hover:translate-x-0.5 transition-transform"
                                        aria-hidden="true"
                                    />
                                </button>
                            )}

                            {jamsEnabled && (
                                <button
                                    type="button"
                                    onClick={() => onNavigate('/jams')}
                                    className="min-h-[48px] px-5 py-3 rounded-xl bg-white/[0.07] hover:bg-white/[0.13] border border-white/15 hover:border-accent-orange/50 text-white font-bold text-sm flex items-center gap-2.5 backdrop-blur-md transition-all duration-200 cursor-pointer group"
                                >
                                    <FontAwesomeIcon
                                        icon={faTrophy}
                                        className="text-accent-orange"
                                        aria-hidden="true"
                                    />
                                    <span>Ver Game Jams</span>
                                    {activeJams.length > 0 && (
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/35 text-emerald-300 text-[11px] font-black">
                                            <span
                                                className="w-1.5 h-1.5 rounded-full bg-emerald-400"
                                                aria-hidden="true"
                                            />
                                            {activeJams.length}
                                        </span>
                                    )}
                                </button>
                            )}
                        </div>
                    )
                )}

                {/* Quick Jump Section Pills */}
                {isConfigLoading ? (
                    <div
                        className="flex flex-wrap items-center justify-center gap-2 max-w-3xl"
                        aria-label="Cargando accesos rápidos"
                    >
                        {[1, 2, 3, 4, 5].map((i) => (
                            <div key={i} className="skeleton h-10 w-24 rounded-full opacity-35" />
                        ))}
                    </div>
                ) : (
                    quickPills.length > 0 && (
                        <nav
                            aria-label="Accesos rápidos a secciones"
                            className="flex flex-wrap items-center justify-center gap-2 max-w-3xl"
                        >
                            {quickPills.map((pill) => (
                                <button
                                    key={pill.path}
                                    type="button"
                                    onClick={() => onNavigate(pill.path)}
                                    className="min-h-[44px] px-3.5 py-2 rounded-full bg-surface-900/70 hover:bg-surface-800 border border-white/10 hover:border-white/25 text-xs font-semibold text-base-content/85 hover:text-white flex items-center gap-2 backdrop-blur-md transition-colors cursor-pointer"
                                >
                                    <FontAwesomeIcon
                                        icon={pill.icon}
                                        className={`text-xs ${pill.tone}`}
                                        aria-hidden="true"
                                    />
                                    <span>{pill.label}</span>
                                </button>
                            ))}
                        </nav>
                    )
                )}

                {/* Featured Catalog Strip */}
                {(isConfigLoading || (catalogEnabled && (featuredGames.length > 0 || isLoading))) && (
                    <div className="w-full max-w-6xl mt-10 pt-8 border-t border-white/[0.08]">
                        <div className="flex items-center justify-between gap-3 mb-4">
                            <div className="flex items-center gap-2">
                                <FontAwesomeIcon
                                    icon={faStar}
                                    className="text-xs text-brand-gold"
                                    aria-hidden="true"
                                />
                                <h2 className="text-xs sm:text-sm font-black uppercase tracking-[0.14em] text-white/90">
                                    Destacados del catálogo
                                </h2>
                            </div>
                            {!isConfigLoading && (
                                <button
                                    type="button"
                                    onClick={() => onNavigate('/games')}
                                    className="min-h-[44px] px-3 py-1.5 rounded-lg text-xs font-bold text-accent-teal hover:text-white hover:bg-white/[0.06] flex items-center gap-1.5 transition-colors cursor-pointer"
                                >
                                    <span>Ver catálogo completo</span>
                                    <FontAwesomeIcon icon={faArrowRight} className="text-[10px]" aria-hidden="true" />
                                </button>
                            )}
                        </div>

                        {isConfigLoading || (isLoading && featuredGames.length === 0) ? (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                                {[1, 2, 3, 4].map((i) => (
                                    <div
                                        key={i}
                                        className="rounded-2xl border border-white/10 bg-surface-900/60 overflow-hidden"
                                    >
                                        <div className="skeleton aspect-[16/9] w-full rounded-none opacity-40" />
                                        <div className="p-3 space-y-2">
                                            <div className="skeleton h-4 w-3/4 opacity-40" />
                                            <div className="skeleton h-3 w-1/2 opacity-30" />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                                {featuredGames.map((game) => (
                                    <HeroFeaturedCard
                                        key={game.uid || game.slug || game.id}
                                        game={game}
                                        onClick={
                                            gameDetailEnabled
                                                ? onGameClick
                                                : () => onNavigate('/games')
                                        }
                                    />
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </div>
        </section>
    );
});

export default HomeHero;
