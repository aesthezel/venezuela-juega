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
            className={`${hiddenOnTablet ? 'hidden lg:flex' : 'flex'} group/card flex-col overflow-hidden rounded-vj border border-vj-border-soft bg-vj-bg-deep/75 hover:border-vj-cyan/50 hover:bg-vj-surface-2/90 transition-all duration-200 text-left cursor-pointer`}
        >
            <div className="relative aspect-[16/9] w-full overflow-hidden bg-vj-bg-deep">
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
                    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-vj-surface via-vj-bg to-vj-cyan/15">
                        <FontAwesomeIcon
                            icon={faGamepad}
                            className="text-2xl text-vj-cyan/60"
                            aria-hidden="true"
                        />
                    </div>
                )}

                <div
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-vj-bg-deep/90 via-transparent to-vj-bg-deep/25"
                    aria-hidden="true"
                />

                {badgeLabel && (
                    <span
                        className={`absolute top-2 left-2 inline-flex items-center px-2 py-0.5 rounded-vj-sm text-xs font-bold backdrop-blur-md border shadow-sm ${badgeClass}`}
                    >
                        {badgeLabel}
                    </span>
                )}
            </div>

            <div className="px-2.5 py-2 bg-vj-surface/75 flex flex-col gap-0.5 w-full min-w-0">
                <span className="text-xs font-bold text-vj-text truncate group-hover/card:text-vj-cyan transition-colors">
                    {game.title}
                </span>
                <div className="flex items-center justify-between gap-2 text-xs text-vj-muted min-w-0">
                    <span className="truncate">{developer}</span>
                    {primaryGenre && (
                        <span className="shrink-0 text-vj-text-soft font-medium">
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
                        'bg-vj-yellow/20 border-vj-yellow/40 text-vj-yellow',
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
                        ? 'bg-vj-lime/20 border-vj-lime/40 text-vj-lime'
                        : 'bg-vj-bg-deep/85 border-vj-border text-vj-text',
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
                    badgeClass: 'bg-vj-yellow/20 border-vj-yellow/45 text-vj-yellow',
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
                    badgeClass: 'bg-vj-cyan/20 border-vj-cyan/45 text-vj-cyan',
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
                        ? 'bg-vj-yellow/20 border-vj-yellow/45 text-vj-yellow'
                        : 'bg-vj-bg-deep/85 border-vj-border text-vj-text',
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
                    ? 'bg-vj-yellow/20 border-vj-yellow/45 text-vj-yellow'
                    : 'bg-vj-bg-deep/85 border-vj-border text-vj-text',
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
                <div className="w-[244px] lg:w-[260px] shrink-0 rounded-vj bg-vj-surface/95 backdrop-blur-2xl border border-vj-border shadow-[0_24px_64px_rgba(0,0,0,0.65)] p-2.5 flex flex-col">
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
                                className={`w-full min-h-[40px] flex items-center justify-between gap-2 px-3 py-2 rounded-vj-sm text-left transition-colors cursor-pointer ${
                                    effectiveTab === 'catalog'
                                        ? 'bg-vj-surface-2 text-vj-text'
                                        : 'hover:bg-vj-surface-2/70'
                                }`}
                            >
                                <span className="flex items-center gap-2 min-w-0">
                                    <FontAwesomeIcon
                                        icon={faLayerGroup}
                                        className="text-xs text-vj-cyan shrink-0"
                                        aria-hidden="true"
                                    />
                                    <span className="text-[13px] font-bold text-vj-cyan truncate">
                                        Explorar catálogo
                                    </span>
                                </span>
                                <span className="flex items-center gap-1.5 shrink-0">
                                    {games.length > 0 && (
                                        <span className="px-1.5 py-0.5 rounded-vj-sm bg-vj-cyan/15 text-xs font-black text-vj-cyan leading-none">
                                            {games.length}
                                        </span>
                                    )}
                                    <FontAwesomeIcon
                                        icon={faChevronRight}
                                        className="text-xs text-vj-cyan/80"
                                        aria-hidden="true"
                                    />
                                </span>
                            </button>
                            <div className="my-1.5 h-px bg-vj-hairline" aria-hidden="true" />
                        </>
                    )}

                    <span className="text-xs font-black uppercase tracking-[0.14em] text-vj-muted px-2.5 py-1">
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
                                className={`relative w-full min-h-[40px] flex items-center justify-between gap-2 px-3 py-2 rounded-vj-sm text-left text-[13px] font-semibold transition-colors cursor-pointer ${
                                    effectiveTab === 'catalog'
                                        ? 'bg-vj-surface-2 text-vj-text'
                                        : 'text-vj-text-soft hover:bg-vj-surface-2/70 hover:text-vj-text'
                                } ${catalogState.status === 'maintenance' ? 'ring-1 ring-vj-yellow/35' : ''}`}
                            >
                                <span className="flex items-center gap-2.5 min-w-0">
                                    <FontAwesomeIcon
                                        icon={faGamepad}
                                        className="text-xs text-vj-cyan shrink-0"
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
                                                className="rounded-vj-sm bg-vj-yellow px-1.5 py-0.5 text-xs font-black uppercase leading-none text-vj-ink"
                                            >
                                                WIP
                                            </span>
                                        </>
                                    ) : (
                                        games.length > 0 && (
                                            <span className="text-xs font-bold text-vj-muted">
                                                {games.length}
                                            </span>
                                        )
                                    )}
                                    <FontAwesomeIcon
                                        icon={faChevronRight}
                                        className={`text-xs transition-opacity ${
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
                                className={`relative w-full min-h-[40px] flex items-center justify-between gap-2 px-3 py-2 rounded-vj-sm text-left text-[13px] font-semibold transition-colors cursor-pointer ${
                                    effectiveTab === 'jams'
                                        ? 'bg-vj-surface-2 text-vj-text'
                                        : 'text-vj-text-soft hover:bg-vj-surface-2/70 hover:text-vj-text'
                                } ${jamsState.status === 'maintenance' ? 'ring-1 ring-vj-yellow/35' : ''}`}
                            >
                                <span className="flex items-center gap-2.5 min-w-0">
                                    <FontAwesomeIcon
                                        icon={faTrophy}
                                        className="text-xs text-vj-yellow shrink-0"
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
                                                className="rounded-vj-sm bg-vj-yellow px-1.5 py-0.5 text-xs font-black uppercase leading-none text-vj-ink"
                                            >
                                                WIP
                                            </span>
                                        </>
                                    ) : (
                                        activeJams.length > 0 && (
                                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-vj-sm bg-vj-lime/15 border border-vj-lime/35 text-vj-lime text-xs font-black leading-none">
                                                <span className="w-1.5 h-1.5 rounded-full bg-vj-lime" aria-hidden="true" />
                                                {activeJams.length}
                                            </span>
                                        )
                                    )}
                                    <FontAwesomeIcon
                                        icon={faChevronRight}
                                        className={`text-xs transition-opacity ${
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
                                className={`relative w-full min-h-[40px] flex items-center justify-between gap-2 px-3 py-2 rounded-vj-sm text-left text-[13px] font-semibold transition-colors cursor-pointer ${
                                    effectiveTab === 'calendar'
                                        ? 'bg-vj-surface-2 text-vj-text'
                                        : 'text-vj-text-soft hover:bg-vj-surface-2/70 hover:text-vj-text'
                                } ${calendarState.status === 'maintenance' ? 'ring-1 ring-vj-yellow/35' : ''}`}
                            >
                                <span className="flex items-center gap-2.5 min-w-0">
                                    <FontAwesomeIcon
                                        icon={faCalendarAlt}
                                        className="text-xs text-vj-yellow shrink-0"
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
                                                className="rounded-vj-sm bg-vj-yellow px-1.5 py-0.5 text-xs font-black uppercase leading-none text-vj-ink"
                                            >
                                                WIP
                                            </span>
                                        </>
                                    ) : (
                                        upcomingCount > 0 && (
                                            <span className="px-1.5 py-0.5 rounded-vj-sm bg-vj-yellow/15 border border-vj-yellow/30 text-vj-yellow text-xs font-black leading-none">
                                                {upcomingCount}
                                            </span>
                                        )
                                    )}
                                    <FontAwesomeIcon
                                        icon={faChevronRight}
                                        className={`text-xs transition-opacity ${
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
                            <div className="my-1.5 h-px bg-vj-hairline" aria-hidden="true" />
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
                                        className={`w-full min-h-[40px] flex items-center justify-between gap-2 px-3 py-1.5 rounded-vj-sm text-left text-[13px] font-medium transition-colors cursor-pointer ${
                                            effectiveTab === 'highlights'
                                                ? 'bg-vj-surface-2 text-vj-text font-semibold'
                                                : 'text-vj-text-soft hover:bg-vj-surface-2/70 hover:text-vj-text'
                                        }`}
                                    >
                                        <span className="flex items-center gap-2.5 min-w-0">
                                            <FontAwesomeIcon
                                                icon={faStar}
                                                className="text-xs text-vj-yellow shrink-0"
                                                aria-hidden="true"
                                            />
                                            <span className="truncate">Destacados</span>
                                        </span>
                                        <FontAwesomeIcon
                                            icon={faChevronRight}
                                            className={`text-xs ${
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
                                        className={`w-full min-h-[40px] flex items-center justify-between gap-2 px-3 py-1.5 rounded-vj-sm text-left text-[13px] font-medium transition-colors cursor-pointer ${
                                            effectiveTab === 'demos'
                                                ? 'bg-vj-surface-2 text-vj-text font-semibold'
                                                : 'text-vj-text-soft hover:bg-vj-surface-2/70 hover:text-vj-text'
                                        }`}
                                    >
                                        <span className="flex items-center gap-2.5 min-w-0">
                                            <FontAwesomeIcon
                                                icon={faRocket}
                                                className="text-xs text-vj-cyan shrink-0"
                                                aria-hidden="true"
                                            />
                                            <span className="truncate">Demos jugables</span>
                                        </span>
                                        <FontAwesomeIcon
                                            icon={faChevronRight}
                                            className={`text-xs ${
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
                            <div className="my-1.5 h-px bg-vj-hairline" aria-hidden="true" />
                            <span className="text-xs font-black uppercase tracking-[0.14em] text-vj-muted px-2.5 py-1">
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
                                            className={`w-full min-h-[40px] flex items-center justify-between gap-2 px-3 py-1.5 rounded-vj-sm text-left text-[13px] transition-colors cursor-pointer ${
                                                isActive
                                                    ? 'bg-vj-surface-2 text-vj-text font-semibold'
                                                    : 'text-vj-text-soft hover:bg-vj-surface-2/70 hover:text-vj-text'
                                            }`}
                                        >
                                            <span className="truncate">{genre}</span>
                                            <span className="flex items-center gap-1.5 shrink-0">
                                                <span className="text-xs font-semibold text-vj-muted">
                                                    {count}
                                                </span>
                                                <FontAwesomeIcon
                                                    icon={faChevronRight}
                                                    className={`text-xs ${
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
                <div className="flex-1 min-w-0 rounded-vj bg-vj-surface/95 backdrop-blur-2xl border border-vj-border shadow-[0_24px_64px_rgba(0,0,0,0.65)] p-5 lg:p-6 flex flex-col justify-between relative overflow-hidden">
                    <div
                        className="pointer-events-none absolute -top-12 -right-12 w-72 h-72 rounded-full blur-3xl transition-colors duration-300"
                        style={{ backgroundColor: showcase.glowColor }}
                        aria-hidden="true"
                    />

                    <div className="relative z-10">
                        {/* Showcase Header */}
                        <div className="flex items-start justify-between gap-4">
                            <div className="min-w-0">
                                <h3 className="text-base lg:text-lg font-black uppercase tracking-wide text-vj-text truncate">
                                    {showcase.title}
                                </h3>
                                <p className="text-xs text-vj-text-soft mt-0.5 line-clamp-1">
                                    {showcase.subtitle}
                                </p>
                            </div>
                            <span className="shrink-0 inline-flex items-center px-2.5 py-1 rounded-vj-sm bg-vj-bg-deep/60 border border-vj-border text-xs font-bold text-vj-text-soft">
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
                                        className="flex-1 min-w-[200px] min-h-[44px] flex items-center justify-between gap-2.5 px-3 py-2 rounded-vj-sm bg-vj-yellow/10 hover:bg-vj-yellow/20 border border-vj-yellow/35 text-left transition-colors cursor-pointer group/jam"
                                    >
                                        <span className="flex items-center gap-2 min-w-0">
                                            <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
                                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-vj-lime opacity-75" />
                                                <span className="relative inline-flex rounded-full h-2 w-2 bg-vj-lime" />
                                            </span>
                                            <span className="text-xs font-bold text-vj-text truncate">
                                                {jam.shortName || jam.name}
                                            </span>
                                        </span>
                                        <span className="shrink-0 inline-flex items-center gap-1 text-xs font-bold text-vj-yellow group-hover/jam:translate-x-0.5 transition-transform">
                                            <span>Ver Jam</span>
                                            <FontAwesomeIcon icon={faArrowRight} className="text-xs" aria-hidden="true" />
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
                            <div className="my-6 py-12 rounded-vj border border-vj-border-soft bg-vj-bg-deep/40 flex flex-col items-center justify-center gap-2 text-center px-4">
                                <FontAwesomeIcon
                                    icon={faGamepad}
                                    className="text-2xl text-vj-muted"
                                    aria-hidden="true"
                                />
                                <p className="text-xs font-medium text-vj-text-soft">
                                    {showcase.emptyLabel}
                                </p>
                            </div>
                        )}
                    </div>

                    {/* Full-Width Bottom CTA */}
                    <button
                        type="button"
                        onClick={showcase.onCta}
                        className="relative z-10 w-full min-h-[44px] py-3 px-4 rounded-vj-sm bg-vj-surface-2 hover:bg-vj-bg-deep border border-vj-border hover:border-vj-yellow text-xs font-extrabold uppercase tracking-wider text-vj-text flex items-center justify-center gap-2 transition-all cursor-pointer group/cta"
                    >
                        <span>{showcase.ctaLabel}</span>
                        <FontAwesomeIcon
                            icon={faArrowRight}
                            className="text-xs text-vj-yellow group-hover/cta:translate-x-1 transition-transform"
                            aria-hidden="true"
                        />
                    </button>
                </div>
            </div>
        </div>
    );
};

export default GamesMegaMenu;
