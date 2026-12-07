import { useEffect, useMemo, useState } from 'preact/hooks';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faArrowRight,
    faCalendarAlt,
    faChevronRight,
    faGamepad,
    faLayerGroup,
    faRocket,
    faStar,
    faTrophy,
} from '@fortawesome/free-solid-svg-icons';
import { GameStatus, type Game } from '@/types';
import type { JamEvent } from '@/features/jam/types';
import type { SectionState } from '@/spacetimedb/useSiteConfig';
import {
    formatShortReleaseDate,
    getGameCoverSrc,
    getTopGenres,
    getUpcomingReleasesCount,
    parseReleaseDate,
    selectCalendarShowcaseGames,
    selectCatalogShowcaseGames,
    selectDemoGames,
    selectGenreGames,
    selectHighlightedGames,
    selectJamShowcaseGames,
} from './headerData';
import type { CatalogFilterPreset, MegaMenuTabId } from './types';

interface GamesMegaMenuProps {
    currentPath: string;
    games: Game[];
    jamGames: Game[];
    activeTab: MegaMenuTabId;
    onTabChange: (tab: MegaMenuTabId) => void;
    activeJams: JamEvent[];
    catalogState: SectionState;
    jamsState: SectionState;
    calendarState: SectionState;
    onNavigate: (path: string, source?: string) => void;
    onSelectCatalogFilter: (preset?: CatalogFilterPreset) => void;
    onPrefetch: (path: string) => void;
    onEnsureJamData?: () => void;
    onMouseEnter: () => void;
    onMouseLeave: () => void;
}

interface ShowcaseCardItem {
    game: Game;
    badgeLabel: string;
    badgeClass: string;
}

const MAINTENANCE_STRIPE_STYLE = {
    backgroundImage:
        'repeating-linear-gradient(135deg, rgba(242,182,61,0.10) 0 6px, transparent 6px 12px)',
};

const ShowcaseGameCard = ({
    item,
    hiddenOnTablet,
    onSelect,
}: {
    item: ShowcaseCardItem;
    hiddenOnTablet: boolean;
    onSelect: (slug: string) => void;
}) => {
    const { game, badgeLabel, badgeClass } = item;
    const coverSrc = getGameCoverSrc(game);
    const [imgFailed, setImgFailed] = useState(false);

    useEffect(() => {
        setImgFailed(false);
    }, [coverSrc]);

    const developer = game.developers?.[0] || 'Desarrollo nacional';
    const primaryGenre = game.genre?.[0] || '';

    return (
        <button
            type="button"
            onClick={() => onSelect(game.slug)}
            className={`${hiddenOnTablet ? 'hidden lg:flex' : 'flex'} group/card flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-surface-900/75 hover:border-accent-teal/45 hover:bg-surface-800/90 transition-all duration-200 text-left cursor-pointer focus-visible:ring-2 focus-visible:ring-accent`}
        >
            <div className="relative aspect-[16/9] w-full overflow-hidden bg-surface-950">
                {coverSrc && !imgFailed ? (
                    <img
                        src={coverSrc}
                        alt={game.title}
                        loading="lazy"
                        decoding="async"
                        onError={() => setImgFailed(true)}
                        className="w-full h-full object-cover group-hover/card:scale-105 transition-transform duration-500"
                    />
                ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-surface-800 via-surface-900 to-accent-teal-dark/30">
                        <FontAwesomeIcon
                            icon={faGamepad}
                            className="text-2xl text-accent-teal/55"
                            aria-hidden="true"
                        />
                    </div>
                )}

                <div
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-surface-950/90 via-transparent to-surface-950/25"
                    aria-hidden="true"
                />

                {badgeLabel && (
                    <span
                        className={`absolute top-2 left-2 inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold backdrop-blur-md border shadow-sm ${badgeClass}`}
                    >
                        {badgeLabel}
                    </span>
                )}
            </div>

            <div className="px-2.5 py-2 bg-surface-900/70 flex flex-col gap-0.5 w-full min-w-0">
                <span className="text-xs font-bold text-white truncate group-hover/card:text-accent-teal transition-colors">
                    {game.title}
                </span>
                <div className="flex items-center justify-between gap-2 text-[10px] text-base-content/55 min-w-0">
                    <span className="truncate">{developer}</span>
                    {primaryGenre && (
                        <span className="shrink-0 text-base-content/45 font-medium">
                            {primaryGenre}
                        </span>
                    )}
                </div>
            </div>
        </button>
    );
};

export const GamesMegaMenu = ({
    currentPath,
    games,
    jamGames,
    activeTab,
    onTabChange,
    activeJams,
    catalogState,
    jamsState,
    calendarState,
    onNavigate,
    onSelectCatalogFilter,
    onPrefetch,
    onEnsureJamData,
    onMouseEnter,
    onMouseLeave,
}: GamesMegaMenuProps) => {
    const catalogEnabled = catalogState.status !== 'disabled';
    const jamsEnabled = jamsState.status !== 'disabled';
    const calendarEnabled = calendarState.status !== 'disabled';

    const highlightedGames = useMemo(() => selectHighlightedGames(games, 6), [games]);
    const demoGames = useMemo(() => selectDemoGames(games, 6), [games]);
    const topGenres = useMemo(() => getTopGenres(games, 5), [games]);
    const upcomingCount = useMemo(() => getUpcomingReleasesCount(games), [games]);

    const effectiveTab = useMemo<MegaMenuTabId>(() => {
        if (activeTab === 'jams' && !jamsEnabled) {
            return catalogEnabled ? 'catalog' : 'calendar';
        }
        if (activeTab === 'calendar' && !calendarEnabled) {
            return catalogEnabled ? 'catalog' : 'jams';
        }
        if (
            (activeTab === 'catalog' ||
                activeTab === 'highlights' ||
                activeTab === 'demos' ||
                activeTab.startsWith('genre:')) &&
            !catalogEnabled
        ) {
            return jamsEnabled ? 'jams' : 'calendar';
        }
        return activeTab;
    }, [activeTab, catalogEnabled, jamsEnabled, calendarEnabled]);

    const isCatalogActive =
        currentPath === '/game' ||
        currentPath === '/games' ||
        currentPath === '/catalog' ||
        currentPath === '/catalogo' ||
        currentPath.startsWith('/game/') ||
        currentPath.startsWith('/games/');
    const isJamsActive =
        currentPath === '/jams' ||
        currentPath.startsWith('/jams/') ||
        currentPath.startsWith('/jam/');
    const isCalendarActive =
        currentPath === '/calendar' || currentPath.startsWith('/calendar/');

    const showcase = useMemo(() => {
        if (effectiveTab === 'jams') {
            const list = selectJamShowcaseGames(jamGames, 6);
            return {
                title: 'VIDEOJUEGOS DE GAME JAMS',
                subtitle: 'Prototipos y entregas creadas en maratones venezolanas',
                metricText: `${jamGames.length} ${jamGames.length === 1 ? 'juego' : 'juegos'}`,
                glowColor: 'rgba(249, 115, 22, 0.16)',
                ctaLabel: 'Explorar Game Jams',
                emptyLabel: 'Cargando proyectos de Game Jams...',
                items: list.map<ShowcaseCardItem>((game) => ({
                    game,
                    badgeLabel: game.Jam_Edition ? `Ed. ${game.Jam_Edition}` : 'Game Jam',
                    badgeClass:
                        'bg-accent-orange/20 border-accent-orange/40 text-amber-200',
                })),
                onCta: () => onNavigate('/jams', 'header_megamenu_cta'),
            };
        }

        if (effectiveTab === 'calendar') {
            const entries = selectCalendarShowcaseGames(games, new Date(), 6);
            const totalDated = games.filter((g) => parseReleaseDate(g.releaseDate) !== null).length;
            return {
                title: 'CALENDARIO DE LANZAMIENTOS',
                subtitle: 'Estrenos próximos y lanzamientos recientes de la escena local',
                metricText:
                    upcomingCount > 0
                        ? `${upcomingCount} ${upcomingCount === 1 ? 'próximo' : 'próximos'}`
                        : `${totalDated} fechas`,
                glowColor: 'rgba(242, 182, 61, 0.15)',
                ctaLabel: 'Abrir Calendario Completo',
                emptyLabel: 'Sin fechas de lanzamiento registradas aún.',
                items: entries.map<ShowcaseCardItem>(({ game, date, isUpcoming }) => ({
                    game,
                    badgeLabel: isUpcoming
                        ? `Próximo · ${date.toLocaleDateString('es-VE', { day: 'numeric', month: 'short' })}`
                        : formatShortReleaseDate(date),
                    badgeClass: isUpcoming
                        ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                        : 'bg-surface-950/80 border-white/15 text-base-content/90',
                })),
                onCta: () => onNavigate('/calendar', 'header_megamenu_cta'),
            };
        }

        if (effectiveTab === 'highlights') {
            return {
                title: 'TÍTULOS DESTACADOS',
                subtitle: 'Selección curada de juegos venezolanos imprescindibles',
                metricText: `${highlightedGames.length} destacados`,
                glowColor: 'rgba(242, 182, 61, 0.16)',
                ctaLabel: 'Ver todos los destacados',
                emptyLabel: 'No hay títulos destacados disponibles.',
                items: highlightedGames.map<ShowcaseCardItem>((game) => ({
                    game,
                    badgeLabel: 'Destacado',
                    badgeClass: 'bg-brand-gold/25 border-brand-gold/45 text-brand-gold',
                })),
                onCta: () =>
                    onSelectCatalogFilter({ category: 'highlighted', value: 'true' }),
            };
        }

        if (effectiveTab === 'demos') {
            const totalDemos = games.filter((g) => g.status === GameStatus.RELEASED_DEMO).length;
            return {
                title: 'DEMOS JUGABLES',
                subtitle: 'Prueba adelantos y versiones preliminares ahora mismo',
                metricText: `${totalDemos} ${totalDemos === 1 ? 'demo' : 'demos'}`,
                glowColor: 'rgba(0, 161, 133, 0.17)',
                ctaLabel: 'Filtrar Demos en Catálogo',
                emptyLabel: 'No hay demos registradas en este momento.',
                items: demoGames.map<ShowcaseCardItem>((game) => ({
                    game,
                    badgeLabel: 'Demo',
                    badgeClass: 'bg-accent-teal/25 border-accent-teal/45 text-teal-200',
                })),
                onCta: () =>
                    onSelectCatalogFilter({
                        category: 'status',
                        value: GameStatus.RELEASED_DEMO,
                    }),
            };
        }

        if (effectiveTab.startsWith('genre:')) {
            const genre = effectiveTab.slice('genre:'.length);
            const genreCount = topGenres.find((g) => g.genre === genre)?.count ?? 0;
            const list = selectGenreGames(games, genre, 6);
            return {
                title: `GÉNERO: ${genre.toUpperCase()}`,
                subtitle: `Explora títulos de ${genre} desarrollados en Venezuela`,
                metricText: `${genreCount} ${genreCount === 1 ? 'juego' : 'juegos'}`,
                glowColor: 'rgba(69, 124, 214, 0.17)',
                ctaLabel: `Ver juegos de ${genre}`,
                emptyLabel: `No hay juegos encontrados para ${genre}.`,
                items: list.map<ShowcaseCardItem>((game) => ({
                    game,
                    badgeLabel: game.isHighlighted ? 'Destacado' : game.status,
                    badgeClass: game.isHighlighted
                        ? 'bg-brand-gold/25 border-brand-gold/45 text-brand-gold'
                        : 'bg-surface-950/80 border-white/15 text-base-content/85',
                })),
                onCta: () => onSelectCatalogFilter({ category: 'genre', value: genre }),
            };
        }

        const list = selectCatalogShowcaseGames(games, 6);
        return {
            title: 'CATÁLOGO GENERAL',
            subtitle: 'La base de datos más completa de videojuegos hechos en Venezuela',
            metricText: `${games.length} ${games.length === 1 ? 'juego' : 'juegos'}`,
            glowColor: 'rgba(0, 161, 133, 0.16)',
            ctaLabel: 'Explorar todo el catálogo',
            emptyLabel: 'Cargando catálogo de videojuegos...',
            items: list.map<ShowcaseCardItem>((game) => ({
                game,
                badgeLabel: game.isHighlighted ? 'Destacado' : game.status,
                badgeClass: game.isHighlighted
                    ? 'bg-brand-gold/25 border-brand-gold/45 text-brand-gold'
                    : 'bg-surface-950/80 border-white/15 text-base-content/85',
            })),
            onCta: () => onSelectCatalogFilter(undefined),
        };
    }, [
        effectiveTab,
        games,
        jamGames,
        highlightedGames,
        demoGames,
        topGenres,
        upcomingCount,
        onNavigate,
        onSelectCatalogFilter,
    ]);

    return (
        <div
            id="games-mega-menu"
            role="region"
            aria-label="Menú de Videojuegos"
            onMouseEnter={onMouseEnter}
            onMouseLeave={onMouseLeave}
            className="hidden md:block absolute left-0 right-0 top-full pt-2.5 z-50 px-4"
        >
            <div className="mx-auto w-full max-w-[980px] animate-megamenu-in flex gap-2.5 items-stretch">
                {/* Left Navigation Rail (GOG-inspired grouped rail) */}
                <div className="w-[244px] lg:w-[260px] shrink-0 rounded-2xl bg-base-200/95 backdrop-blur-2xl border border-white/10 shadow-[0_24px_64px_rgba(0,0,0,0.65)] p-2.5 flex flex-col">
                    {catalogEnabled && (
                        <>
                            <button
                                type="button"
                                onMouseEnter={() => {
                                    onTabChange('catalog');
                                    onPrefetch('/games');
                                }}
                                onFocus={() => {
                                    onTabChange('catalog');
                                    onPrefetch('/games');
                                }}
                                onClick={() => onSelectCatalogFilter(undefined)}
                                className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left transition-colors cursor-pointer ${
                                    effectiveTab === 'catalog'
                                        ? 'bg-white/[0.11] text-white'
                                        : 'hover:bg-white/[0.06]'
                                }`}
                            >
                                <span className="flex items-center gap-2 min-w-0">
                                    <FontAwesomeIcon
                                        icon={faLayerGroup}
                                        className="text-xs text-accent-teal shrink-0"
                                        aria-hidden="true"
                                    />
                                    <span className="text-[13px] font-bold text-accent-teal truncate">
                                        Explorar catálogo
                                    </span>
                                </span>
                                <span className="flex items-center gap-1.5 shrink-0">
                                    {games.length > 0 && (
                                        <span className="px-1.5 py-0.5 rounded-md bg-accent-teal/15 text-[10px] font-black text-accent-teal leading-none">
                                            {games.length}
                                        </span>
                                    )}
                                    <FontAwesomeIcon
                                        icon={faChevronRight}
                                        className="text-[10px] text-accent-teal/80"
                                        aria-hidden="true"
                                    />
                                </span>
                            </button>
                            <div className="my-1.5 h-px bg-white/10" aria-hidden="true" />
                        </>
                    )}

                    <span className="text-[10px] font-black uppercase tracking-[0.14em] text-base-content/45 px-2.5 py-1">
                        Secciones
                    </span>

                    <div className="flex flex-col gap-0.5">
                        {catalogEnabled && (
                            <button
                                type="button"
                                onMouseEnter={() => {
                                    onTabChange('catalog');
                                    onPrefetch('/games');
                                }}
                                onFocus={() => {
                                    onTabChange('catalog');
                                    onPrefetch('/games');
                                }}
                                onClick={() => onSelectCatalogFilter(undefined)}
                                aria-current={isCatalogActive ? 'page' : undefined}
                                title={catalogState.status === 'maintenance' ? 'En mantenimiento' : undefined}
                                style={catalogState.status === 'maintenance' ? MAINTENANCE_STRIPE_STYLE : undefined}
                                className={`relative w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left text-[13px] font-semibold transition-colors cursor-pointer ${
                                    effectiveTab === 'catalog'
                                        ? 'bg-white/[0.11] text-white'
                                        : 'text-base-content/80 hover:bg-white/[0.06] hover:text-white'
                                } ${catalogState.status === 'maintenance' ? 'ring-1 ring-brand-gold/25' : ''}`}
                            >
                                <span className="flex items-center gap-2.5 min-w-0">
                                    <FontAwesomeIcon
                                        icon={faGamepad}
                                        className="text-xs text-accent-teal shrink-0"
                                        aria-hidden="true"
                                    />
                                    <span className="truncate">Catálogo general</span>
                                </span>
                                <span className="flex items-center gap-1.5 shrink-0">
                                    {catalogState.status === 'maintenance' ? (
                                        <>
                                            <span className="sr-only">(en mantenimiento)</span>
                                            <span
                                                aria-hidden="true"
                                                className="rounded-sm bg-brand-gold px-1 py-px text-[8px] font-black uppercase leading-none text-surface-950"
                                            >
                                                WIP
                                            </span>
                                        </>
                                    ) : (
                                        games.length > 0 && (
                                            <span className="text-[11px] font-bold text-base-content/50">
                                                {games.length}
                                            </span>
                                        )
                                    )}
                                    <FontAwesomeIcon
                                        icon={faChevronRight}
                                        className={`text-[10px] transition-opacity ${
                                            effectiveTab === 'catalog' ? 'opacity-90' : 'opacity-40'
                                        }`}
                                        aria-hidden="true"
                                    />
                                </span>
                            </button>
                        )}

                        {jamsEnabled && (
                            <button
                                type="button"
                                onMouseEnter={() => {
                                    onTabChange('jams');
                                    onPrefetch('/jams');
                                    onEnsureJamData?.();
                                }}
                                onFocus={() => {
                                    onTabChange('jams');
                                    onPrefetch('/jams');
                                    onEnsureJamData?.();
                                }}
                                onClick={() => onNavigate('/jams', 'header_megamenu')}
                                aria-current={isJamsActive ? 'page' : undefined}
                                title={jamsState.status === 'maintenance' ? 'En mantenimiento' : undefined}
                                style={jamsState.status === 'maintenance' ? MAINTENANCE_STRIPE_STYLE : undefined}
                                className={`relative w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left text-[13px] font-semibold transition-colors cursor-pointer ${
                                    effectiveTab === 'jams'
                                        ? 'bg-white/[0.11] text-white'
                                        : 'text-base-content/80 hover:bg-white/[0.06] hover:text-white'
                                } ${jamsState.status === 'maintenance' ? 'ring-1 ring-brand-gold/25' : ''}`}
                            >
                                <span className="flex items-center gap-2.5 min-w-0">
                                    <FontAwesomeIcon
                                        icon={faTrophy}
                                        className="text-xs text-accent-orange shrink-0"
                                        aria-hidden="true"
                                    />
                                    <span className="truncate">Game Jams</span>
                                </span>
                                <span className="flex items-center gap-1.5 shrink-0">
                                    {jamsState.status === 'maintenance' ? (
                                        <>
                                            <span className="sr-only">(en mantenimiento)</span>
                                            <span
                                                aria-hidden="true"
                                                className="rounded-sm bg-brand-gold px-1 py-px text-[8px] font-black uppercase leading-none text-surface-950"
                                            >
                                                WIP
                                            </span>
                                        </>
                                    ) : (
                                        activeJams.length > 0 && (
                                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/35 text-emerald-300 text-[10px] font-black leading-none">
                                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
                                                {activeJams.length}
                                            </span>
                                        )
                                    )}
                                    <FontAwesomeIcon
                                        icon={faChevronRight}
                                        className={`text-[10px] transition-opacity ${
                                            effectiveTab === 'jams' ? 'opacity-90' : 'opacity-40'
                                        }`}
                                        aria-hidden="true"
                                    />
                                </span>
                            </button>
                        )}

                        {calendarEnabled && (
                            <button
                                type="button"
                                onMouseEnter={() => {
                                    onTabChange('calendar');
                                    onPrefetch('/calendar');
                                }}
                                onFocus={() => {
                                    onTabChange('calendar');
                                    onPrefetch('/calendar');
                                }}
                                onClick={() => onNavigate('/calendar', 'header_megamenu')}
                                aria-current={isCalendarActive ? 'page' : undefined}
                                title={calendarState.status === 'maintenance' ? 'En mantenimiento' : undefined}
                                style={calendarState.status === 'maintenance' ? MAINTENANCE_STRIPE_STYLE : undefined}
                                className={`relative w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left text-[13px] font-semibold transition-colors cursor-pointer ${
                                    effectiveTab === 'calendar'
                                        ? 'bg-white/[0.11] text-white'
                                        : 'text-base-content/80 hover:bg-white/[0.06] hover:text-white'
                                } ${calendarState.status === 'maintenance' ? 'ring-1 ring-brand-gold/25' : ''}`}
                            >
                                <span className="flex items-center gap-2.5 min-w-0">
                                    <FontAwesomeIcon
                                        icon={faCalendarAlt}
                                        className="text-xs text-brand-gold shrink-0"
                                        aria-hidden="true"
                                    />
                                    <span className="truncate">Calendario</span>
                                </span>
                                <span className="flex items-center gap-1.5 shrink-0">
                                    {calendarState.status === 'maintenance' ? (
                                        <>
                                            <span className="sr-only">(en mantenimiento)</span>
                                            <span
                                                aria-hidden="true"
                                                className="rounded-sm bg-brand-gold px-1 py-px text-[8px] font-black uppercase leading-none text-surface-950"
                                            >
                                                WIP
                                            </span>
                                        </>
                                    ) : (
                                        upcomingCount > 0 && (
                                            <span className="px-1.5 py-0.5 rounded-full bg-brand-gold/15 border border-brand-gold/30 text-brand-gold text-[10px] font-black leading-none">
                                                {upcomingCount}
                                            </span>
                                        )
                                    )}
                                    <FontAwesomeIcon
                                        icon={faChevronRight}
                                        className={`text-[10px] transition-opacity ${
                                            effectiveTab === 'calendar' ? 'opacity-90' : 'opacity-40'
                                        }`}
                                        aria-hidden="true"
                                    />
                                </span>
                            </button>
                        )}
                    </div>

                    {catalogEnabled && games.length > 0 && (highlightedGames.length > 0 || demoGames.length > 0) && (
                        <>
                            <div className="my-1.5 h-px bg-white/10" aria-hidden="true" />
                            <div className="flex flex-col gap-0.5">
                                {highlightedGames.length > 0 && (
                                    <button
                                        type="button"
                                        onMouseEnter={() => onTabChange('highlights')}
                                        onFocus={() => onTabChange('highlights')}
                                        onClick={() =>
                                            onSelectCatalogFilter({
                                                category: 'highlighted',
                                                value: 'true',
                                            })
                                        }
                                        className={`w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl text-left text-[13px] font-medium transition-colors cursor-pointer ${
                                            effectiveTab === 'highlights'
                                                ? 'bg-white/[0.11] text-white font-semibold'
                                                : 'text-base-content/75 hover:bg-white/[0.06] hover:text-white'
                                        }`}
                                    >
                                        <span className="flex items-center gap-2.5 min-w-0">
                                            <FontAwesomeIcon
                                                icon={faStar}
                                                className="text-xs text-brand-gold shrink-0"
                                                aria-hidden="true"
                                            />
                                            <span className="truncate">Destacados</span>
                                        </span>
                                        <FontAwesomeIcon
                                            icon={faChevronRight}
                                            className={`text-[10px] ${
                                                effectiveTab === 'highlights' ? 'opacity-90' : 'opacity-35'
                                            }`}
                                            aria-hidden="true"
                                        />
                                    </button>
                                )}

                                {demoGames.length > 0 && (
                                    <button
                                        type="button"
                                        onMouseEnter={() => onTabChange('demos')}
                                        onFocus={() => onTabChange('demos')}
                                        onClick={() =>
                                            onSelectCatalogFilter({
                                                category: 'status',
                                                value: GameStatus.RELEASED_DEMO,
                                            })
                                        }
                                        className={`w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl text-left text-[13px] font-medium transition-colors cursor-pointer ${
                                            effectiveTab === 'demos'
                                                ? 'bg-white/[0.11] text-white font-semibold'
                                                : 'text-base-content/75 hover:bg-white/[0.06] hover:text-white'
                                        }`}
                                    >
                                        <span className="flex items-center gap-2.5 min-w-0">
                                            <FontAwesomeIcon
                                                icon={faRocket}
                                                className="text-xs text-accent-teal shrink-0"
                                                aria-hidden="true"
                                            />
                                            <span className="truncate">Demos jugables</span>
                                        </span>
                                        <FontAwesomeIcon
                                            icon={faChevronRight}
                                            className={`text-[10px] ${
                                                effectiveTab === 'demos' ? 'opacity-90' : 'opacity-35'
                                            }`}
                                            aria-hidden="true"
                                        />
                                    </button>
                                )}
                            </div>
                        </>
                    )}

                    {catalogEnabled && topGenres.length > 0 && (
                        <>
                            <div className="my-1.5 h-px bg-white/10" aria-hidden="true" />
                            <span className="text-[10px] font-black uppercase tracking-[0.14em] text-base-content/45 px-2.5 py-1">
                                Géneros populares
                            </span>
                            <div className="flex flex-col gap-0.5">
                                {topGenres.map(({ genre, count }) => {
                                    const genreTabId: MegaMenuTabId = `genre:${genre}`;
                                    const isActive = effectiveTab === genreTabId;
                                    return (
                                        <button
                                            key={genre}
                                            type="button"
                                            onMouseEnter={() => onTabChange(genreTabId)}
                                            onFocus={() => onTabChange(genreTabId)}
                                            onClick={() =>
                                                onSelectCatalogFilter({
                                                    category: 'genre',
                                                    value: genre,
                                                })
                                            }
                                            className={`w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl text-left text-[13px] transition-colors cursor-pointer ${
                                                isActive
                                                    ? 'bg-white/[0.11] text-white font-semibold'
                                                    : 'text-base-content/75 hover:bg-white/[0.06] hover:text-white'
                                            }`}
                                        >
                                            <span className="truncate">{genre}</span>
                                            <span className="flex items-center gap-1.5 shrink-0">
                                                <span className="text-[11px] font-semibold text-base-content/45">
                                                    {count}
                                                </span>
                                                <FontAwesomeIcon
                                                    icon={faChevronRight}
                                                    className={`text-[10px] ${
                                                        isActive ? 'opacity-90' : 'opacity-30'
                                                    }`}
                                                    aria-hidden="true"
                                                />
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        </>
                    )}
                </div>

                {/* Right Dynamic Showcase Panel */}
                <div className="flex-1 min-w-0 rounded-2xl bg-base-200/95 backdrop-blur-2xl border border-white/10 shadow-[0_24px_64px_rgba(0,0,0,0.65)] p-5 lg:p-6 flex flex-col justify-between relative overflow-hidden">
                    <div
                        className="pointer-events-none absolute -top-12 -right-12 w-72 h-72 rounded-full blur-3xl transition-colors duration-300"
                        style={{ backgroundColor: showcase.glowColor }}
                        aria-hidden="true"
                    />

                    <div className="relative z-10">
                        {/* Showcase Header */}
                        <div className="flex items-start justify-between gap-4">
                            <div className="min-w-0">
                                <h3 className="text-base lg:text-lg font-black uppercase tracking-wide text-white truncate">
                                    {showcase.title}
                                </h3>
                                <p className="text-xs text-base-content/60 mt-0.5 line-clamp-1">
                                    {showcase.subtitle}
                                </p>
                            </div>
                            <span className="shrink-0 inline-flex items-center px-2.5 py-1 rounded-full bg-white/[0.06] border border-white/10 text-[11px] font-bold text-base-content/80">
                                {showcase.metricText}
                            </span>
                        </div>

                        {/* Live Jams Strip (when viewing Game Jams tab & active jams exist) */}
                        {effectiveTab === 'jams' && activeJams.length > 0 && (
                            <div className="mt-3 flex flex-wrap gap-2">
                                {activeJams.slice(0, 2).map((jam) => (
                                    <button
                                        key={jam.slug}
                                        type="button"
                                        onClick={() => onNavigate(`/jam/${jam.slug}`, 'header_megamenu_jam')}
                                        className="flex-1 min-w-[200px] flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl bg-accent-orange/10 hover:bg-accent-orange/20 border border-accent-orange/30 text-left transition-colors cursor-pointer group/jam"
                                    >
                                        <span className="flex items-center gap-2 min-w-0">
                                            <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
                                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                                                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
                                            </span>
                                            <span className="text-xs font-bold text-white truncate">
                                                {jam.shortName || jam.name}
                                            </span>
                                        </span>
                                        <span className="shrink-0 inline-flex items-center gap-1 text-[11px] font-bold text-accent-orange group-hover/jam:translate-x-0.5 transition-transform">
                                            <span>Ver Jam</span>
                                            <FontAwesomeIcon icon={faArrowRight} className="text-[10px]" aria-hidden="true" />
                                        </span>
                                    </button>
                                ))}
                            </div>
                        )}

                        {/* 3x2 Showcase Game Grid (2x2 on md, 3x2 on lg+) */}
                        {showcase.items.length > 0 ? (
                            <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 my-4">
                                {showcase.items.map((item, idx) => (
                                    <ShowcaseGameCard
                                        key={`${effectiveTab}-${item.game.uid || item.game.slug || item.game.id}`}
                                        item={item}
                                        hiddenOnTablet={idx >= 4}
                                        onSelect={(slug) =>
                                            onNavigate(`/game/${slug}`, 'header_megamenu_card')
                                        }
                                    />
                                ))}
                            </div>
                        ) : (
                            <div className="my-6 py-12 rounded-xl border border-white/[0.07] bg-surface-900/40 flex flex-col items-center justify-center gap-2 text-center px-4">
                                <FontAwesomeIcon
                                    icon={faGamepad}
                                    className="text-2xl text-base-content/35"
                                    aria-hidden="true"
                                />
                                <p className="text-xs font-medium text-base-content/60">
                                    {showcase.emptyLabel}
                                </p>
                            </div>
                        )}
                    </div>

                    {/* Full-Width Bottom CTA */}
                    <button
                        type="button"
                        onClick={showcase.onCta}
                        className="relative z-10 w-full py-3 px-4 rounded-xl bg-white/[0.07] hover:bg-white/[0.13] border border-white/10 hover:border-white/20 text-xs font-extrabold uppercase tracking-wider text-white flex items-center justify-center gap-2 transition-all cursor-pointer group/cta"
                    >
                        <span>{showcase.ctaLabel}</span>
                        <FontAwesomeIcon
                            icon={faArrowRight}
                            className="text-xs text-accent-teal group-hover/cta:translate-x-1 transition-transform"
                            aria-hidden="true"
                        />
                    </button>
                </div>
            </div>
        </div>
    );
};

export default GamesMegaMenu;
