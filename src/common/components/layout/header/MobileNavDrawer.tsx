import { memo } from 'preact/compat';
import { useMemo } from 'preact/hooks';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faCalendarAlt,
    faChartBar,
    faChevronRight,
    faGamepad,
    faHeart,
    faInfoCircle,
    faPlus,
    faTrophy,
    faXmark,
} from '@fortawesome/free-solid-svg-icons';
import { GameStatus, type Game } from '@/types';
import type { SectionState } from '@/spacetimedb/useSiteConfig';
import {
    getTopGenres,
    getUpcomingReleasesCount,
} from './headerData';
import type { CatalogFilterPreset, CommunityMenuItem } from './types';

interface MobileNavDrawerProps {
    isOpen: boolean;
    logoUrl: string;
    currentPath: string;
    games: Game[];
    activeJamCount: number;
    catalogState: SectionState;
    jamsState: SectionState;
    calendarState: SectionState;
    communityItems: CommunityMenuItem[];
    chartsState: SectionState;
    aboutState: SectionState;
    addGameState: SectionState;
    onClose: () => void;
    onNavigate: (path: string, source?: string) => void;
    onSelectCatalogFilter: (preset?: CatalogFilterPreset) => void;
}

const MAINTENANCE_STRIPE_STYLE = {
    backgroundImage:
        'repeating-linear-gradient(135deg, rgba(242,182,61,0.10) 0 6px, transparent 6px 12px)',
};

export const MobileNavDrawer = memo(({
    isOpen,
    logoUrl,
    currentPath,
    games,
    activeJamCount,
    catalogState,
    jamsState,
    calendarState,
    communityItems,
    chartsState,
    aboutState,
    addGameState,
    onClose,
    onNavigate,
    onSelectCatalogFilter,
}: MobileNavDrawerProps) => {
    const catalogEnabled = catalogState.status !== 'disabled';
    const jamsEnabled = jamsState.status !== 'disabled';
    const calendarEnabled = calendarState.status !== 'disabled';
    const hasVideojuegosGroup = catalogEnabled || jamsEnabled || calendarEnabled;

    const chartsEnabled = chartsState.status !== 'disabled';
    const aboutEnabled = aboutState.status !== 'disabled';
    const hasPlatformGroup = chartsEnabled || aboutEnabled;

    const hasHighlights = useMemo(
        () => games.some((g) => Boolean(g.isHighlighted)),
        [games]
    );
    const hasDemos = useMemo(
        () => games.some((g) => g.status === GameStatus.RELEASED_DEMO),
        [games]
    );
    const topGenres = useMemo(() => (isOpen ? getTopGenres(games, 3) : []), [games, isOpen]);
    const upcomingCount = useMemo(
        () => (isOpen ? getUpcomingReleasesCount(games) : 0),
        [games, isOpen]
    );

    const tabIdx = isOpen ? undefined : -1;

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
    const isChartsActive =
        currentPath === '/charts' || currentPath.startsWith('/charts/');
    const isAboutActive =
        currentPath === '/about' ||
        currentPath === '/credits' ||
        currentPath.startsWith('/about/');

    return (
        <div
            aria-hidden={!isOpen}
            className={`fixed inset-0 z-[110] transition-all duration-300 md:hidden ${
                isOpen ? 'visible' : 'invisible pointer-events-none'
            }`}
        >
            {/* Backdrop Overlay */}
            <div
                className={`absolute inset-0 bg-base-100/70 backdrop-blur-sm transition-opacity duration-300 ${
                    isOpen ? 'opacity-100' : 'opacity-0'
                }`}
                onClick={onClose}
                aria-hidden="true"
            />

            {/* Compact Sidebar Panel */}
            <div
                id="mobile-navigation"
                role={isOpen ? 'dialog' : undefined}
                aria-modal={isOpen ? 'true' : undefined}
                aria-label="Menú de navegación"
                className={`absolute top-0 right-0 h-[100dvh] w-[min(320px,88vw)] bg-surface-900/98 backdrop-blur-2xl border-l border-white/10 shadow-2xl transition-transform duration-300 ease-out flex flex-col ${
                    isOpen ? 'translate-x-0' : 'translate-x-full'
                }`}
            >
                {/* Compact Header */}
                <div className="px-4 py-3 flex items-center justify-between border-b border-white/10 shrink-0">
                    <button
                        type="button"
                        tabIndex={tabIdx}
                        onClick={() => onNavigate('/', 'mobile_header_logo')}
                        className="cursor-pointer hover:opacity-80 transition-opacity p-1"
                        aria-label="Ir al inicio"
                    >
                        <img
                            src={logoUrl}
                            alt="Venezuela Juega"
                            width="1000"
                            height="1000"
                            className="h-6 w-auto"
                        />
                    </button>
                    <button
                        type="button"
                        tabIndex={tabIdx}
                        onClick={onClose}
                        className="w-11 h-11 flex items-center justify-center rounded-xl bg-white/[0.06] text-base-content/75 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                        aria-label="Cerrar menú de navegación"
                    >
                        <FontAwesomeIcon icon={faXmark} />
                    </button>
                </div>

                {/* Scrollable Grouped Navigation */}
                <nav
                    className="flex-1 overflow-y-auto px-3.5 py-3.5 space-y-4 custom-scrollbar"
                    aria-label="Navegación móvil"
                >
                    {/* Group 1: Videojuegos */}
                    {hasVideojuegosGroup && (
                        <div>
                            <p className="text-[10px] font-black uppercase tracking-[0.14em] text-base-content/45 px-2 mb-1.5">
                                Videojuegos
                            </p>
                            <div className="flex flex-col gap-1">
                                {catalogEnabled && (
                                    <button
                                        type="button"
                                        tabIndex={tabIdx}
                                        onClick={() => onSelectCatalogFilter(undefined)}
                                        aria-current={isCatalogActive ? 'page' : undefined}
                                        title={
                                            catalogState.status === 'maintenance'
                                                ? 'En mantenimiento'
                                                : undefined
                                        }
                                        style={
                                            catalogState.status === 'maintenance'
                                                ? MAINTENANCE_STRIPE_STYLE
                                                : undefined
                                        }
                                        className={`w-full min-h-[44px] px-3 py-2 rounded-xl flex items-center gap-3 text-left transition-colors cursor-pointer ${
                                            isCatalogActive
                                                ? 'bg-accent-teal-dark/25 text-white ring-1 ring-accent-teal-dark/45'
                                                : 'bg-white/[0.03] text-base-content/85 hover:bg-white/[0.08] hover:text-white'
                                        } ${
                                            catalogState.status === 'maintenance'
                                                ? 'opacity-85 ring-1 ring-brand-gold/30'
                                                : ''
                                        }`}
                                    >
                                        <span className="w-8 h-8 rounded-lg bg-accent-teal/15 text-accent-teal flex items-center justify-center shrink-0">
                                            <FontAwesomeIcon
                                                icon={faGamepad}
                                                className="text-xs"
                                                aria-hidden="true"
                                            />
                                        </span>
                                        <span className="text-sm font-bold flex-1 truncate">
                                            Catálogo general
                                        </span>
                                        {catalogState.status === 'maintenance' ? (
                                            <>
                                                <span className="sr-only">(en mantenimiento)</span>
                                                <span
                                                    aria-hidden="true"
                                                    className="px-1.5 py-0.5 rounded bg-brand-gold/20 text-brand-gold text-[9px] font-black uppercase"
                                                >
                                                    WIP
                                                </span>
                                            </>
                                        ) : (
                                            games.length > 0 && (
                                                <span className="px-2 py-0.5 rounded-full bg-white/[0.07] text-[10px] font-bold text-base-content/70">
                                                    {games.length}
                                                </span>
                                            )
                                        )}
                                    </button>
                                )}

                                {jamsEnabled && (
                                    <button
                                        type="button"
                                        tabIndex={tabIdx}
                                        onClick={() => onNavigate('/jams', 'mobile_header')}
                                        aria-current={isJamsActive ? 'page' : undefined}
                                        title={
                                            jamsState.status === 'maintenance'
                                                ? 'En mantenimiento'
                                                : undefined
                                        }
                                        style={
                                            jamsState.status === 'maintenance'
                                                ? MAINTENANCE_STRIPE_STYLE
                                                : undefined
                                        }
                                        className={`w-full min-h-[44px] px-3 py-2 rounded-xl flex items-center gap-3 text-left transition-colors cursor-pointer ${
                                            isJamsActive
                                                ? 'bg-accent-orange/20 text-white ring-1 ring-accent-orange/40'
                                                : 'bg-white/[0.03] text-base-content/85 hover:bg-white/[0.08] hover:text-white'
                                        } ${
                                            jamsState.status === 'maintenance'
                                                ? 'opacity-85 ring-1 ring-brand-gold/30'
                                                : ''
                                        }`}
                                    >
                                        <span className="w-8 h-8 rounded-lg bg-accent-orange/15 text-accent-orange flex items-center justify-center shrink-0">
                                            <FontAwesomeIcon
                                                icon={faTrophy}
                                                className="text-xs"
                                                aria-hidden="true"
                                            />
                                        </span>
                                        <span className="text-sm font-bold flex-1 truncate">
                                            Game Jams
                                        </span>
                                        {jamsState.status === 'maintenance' ? (
                                            <>
                                                <span className="sr-only">(en mantenimiento)</span>
                                                <span
                                                    aria-hidden="true"
                                                    className="px-1.5 py-0.5 rounded bg-brand-gold/20 text-brand-gold text-[9px] font-black uppercase"
                                                >
                                                    WIP
                                                </span>
                                            </>
                                        ) : (
                                            activeJamCount > 0 && (
                                                <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-accent-teal text-surface-950 text-[10px] font-black">
                                                    {activeJamCount}
                                                </span>
                                            )
                                        )}
                                    </button>
                                )}

                                {calendarEnabled && (
                                    <button
                                        type="button"
                                        tabIndex={tabIdx}
                                        onClick={() => onNavigate('/calendar', 'mobile_header')}
                                        aria-current={isCalendarActive ? 'page' : undefined}
                                        title={
                                            calendarState.status === 'maintenance'
                                                ? 'En mantenimiento'
                                                : undefined
                                        }
                                        style={
                                            calendarState.status === 'maintenance'
                                                ? MAINTENANCE_STRIPE_STYLE
                                                : undefined
                                        }
                                        className={`w-full min-h-[44px] px-3 py-2 rounded-xl flex items-center gap-3 text-left transition-colors cursor-pointer ${
                                            isCalendarActive
                                                ? 'bg-brand-gold/20 text-white ring-1 ring-brand-gold/40'
                                                : 'bg-white/[0.03] text-base-content/85 hover:bg-white/[0.08] hover:text-white'
                                        } ${
                                            calendarState.status === 'maintenance'
                                                ? 'opacity-85 ring-1 ring-brand-gold/30'
                                                : ''
                                        }`}
                                    >
                                        <span className="w-8 h-8 rounded-lg bg-brand-gold/15 text-brand-gold flex items-center justify-center shrink-0">
                                            <FontAwesomeIcon
                                                icon={faCalendarAlt}
                                                className="text-xs"
                                                aria-hidden="true"
                                            />
                                        </span>
                                        <span className="text-sm font-bold flex-1 truncate">
                                            Calendario
                                        </span>
                                        {calendarState.status === 'maintenance' ? (
                                            <>
                                                <span className="sr-only">(en mantenimiento)</span>
                                                <span
                                                    aria-hidden="true"
                                                    className="px-1.5 py-0.5 rounded bg-brand-gold/20 text-brand-gold text-[9px] font-black uppercase"
                                                >
                                                    WIP
                                                </span>
                                            </>
                                        ) : (
                                            upcomingCount > 0 && (
                                                <span className="px-2 py-0.5 rounded-full bg-brand-gold/15 text-brand-gold text-[10px] font-bold">
                                                    {upcomingCount}
                                                </span>
                                            )
                                        )}
                                    </button>
                                )}
                            </div>

                            {/* Horizontal Scrollable Quick-Filter Chips */}
                            {catalogEnabled &&
                                games.length > 0 &&
                                (hasHighlights || hasDemos || topGenres.length > 0) && (
                                    <div
                                        className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide pt-2 px-1"
                                        aria-label="Filtros rápidos del catálogo"
                                    >
                                        {hasHighlights && (
                                            <button
                                                type="button"
                                                tabIndex={tabIdx}
                                                onClick={() =>
                                                    onSelectCatalogFilter({
                                                        category: 'highlighted',
                                                        value: 'true',
                                                    })
                                                }
                                                className="min-h-[34px] px-3 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-[11px] font-semibold text-brand-gold whitespace-nowrap cursor-pointer shrink-0 transition-colors"
                                            >
                                                Destacados
                                            </button>
                                        )}
                                        {hasDemos && (
                                            <button
                                                type="button"
                                                tabIndex={tabIdx}
                                                onClick={() =>
                                                    onSelectCatalogFilter({
                                                        category: 'status',
                                                        value: GameStatus.RELEASED_DEMO,
                                                    })
                                                }
                                                className="min-h-[34px] px-3 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-[11px] font-semibold text-accent-teal whitespace-nowrap cursor-pointer shrink-0 transition-colors"
                                            >
                                                Demos
                                            </button>
                                        )}
                                        {topGenres.map(({ genre }) => (
                                            <button
                                                key={genre}
                                                type="button"
                                                tabIndex={tabIdx}
                                                onClick={() =>
                                                    onSelectCatalogFilter({
                                                        category: 'genre',
                                                        value: genre,
                                                    })
                                                }
                                                className="min-h-[34px] px-3 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-[11px] font-semibold text-base-content/80 whitespace-nowrap cursor-pointer shrink-0 transition-colors"
                                            >
                                                {genre}
                                            </button>
                                        ))}
                                    </div>
                                )}
                        </div>
                    )}

                    {/* Group 2: Comunidad */}
                    {communityItems.length > 0 && (
                        <div>
                            <p className="text-[10px] font-black uppercase tracking-[0.14em] text-base-content/45 px-2 mb-1.5">
                                Comunidad
                            </p>
                            <div className="flex flex-col gap-1">
                                {communityItems.map((item) => {
                                    const active =
                                        currentPath === item.path ||
                                        currentPath.startsWith(`${item.path}/`);
                                    return (
                                        <button
                                            key={item.path}
                                            type="button"
                                            tabIndex={tabIdx}
                                            onClick={() =>
                                                onNavigate(item.path, 'mobile_header')
                                            }
                                            aria-current={active ? 'page' : undefined}
                                            title={item.maintenance ? 'En mantenimiento' : undefined}
                                            style={
                                                item.maintenance
                                                    ? MAINTENANCE_STRIPE_STYLE
                                                    : undefined
                                            }
                                            className={`w-full min-h-[44px] px-3 py-2 rounded-xl flex items-center gap-3 text-left transition-colors cursor-pointer ${
                                                active
                                                    ? 'bg-white/[0.11] text-white ring-1 ring-white/15'
                                                    : 'bg-white/[0.03] text-base-content/85 hover:bg-white/[0.08] hover:text-white'
                                            } ${
                                                item.maintenance
                                                    ? 'opacity-85 ring-1 ring-brand-gold/30'
                                                    : ''
                                            }`}
                                        >
                                            <span
                                                className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${item.iconBgClass}`}
                                            >
                                                <FontAwesomeIcon
                                                    icon={item.icon}
                                                    className={`text-xs ${item.iconColorClass}`}
                                                    aria-hidden="true"
                                                />
                                            </span>
                                            <span className="flex-1 min-w-0">
                                                <span className="block text-sm font-bold truncate">
                                                    {item.label}
                                                </span>
                                                <span className="block text-[10px] text-base-content/55 truncate">
                                                    {item.description}
                                                </span>
                                            </span>
                                            {item.maintenance ? (
                                                <>
                                                    <span className="sr-only">(en mantenimiento)</span>
                                                    <span
                                                        aria-hidden="true"
                                                        className="px-1.5 py-0.5 rounded bg-brand-gold/20 text-brand-gold text-[9px] font-black uppercase shrink-0"
                                                    >
                                                        WIP
                                                    </span>
                                                </>
                                            ) : (
                                                <FontAwesomeIcon
                                                    icon={faChevronRight}
                                                    className="text-[10px] text-base-content/35 shrink-0"
                                                    aria-hidden="true"
                                                />
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {/* Group 3: Plataforma (Métricas & Acerca de) */}
                    {hasPlatformGroup && (
                        <div>
                            <p className="text-[10px] font-black uppercase tracking-[0.14em] text-base-content/45 px-2 mb-1.5">
                                Plataforma
                            </p>
                            <div
                                className={`grid gap-2 ${
                                    chartsEnabled && aboutEnabled ? 'grid-cols-2' : 'grid-cols-1'
                                }`}
                            >
                                {chartsEnabled && (
                                    <button
                                        type="button"
                                        tabIndex={tabIdx}
                                        onClick={() => onNavigate('/charts', 'mobile_header')}
                                        aria-current={isChartsActive ? 'page' : undefined}
                                        title={
                                            chartsState.status === 'maintenance'
                                                ? 'En mantenimiento'
                                                : undefined
                                        }
                                        style={
                                            chartsState.status === 'maintenance'
                                                ? MAINTENANCE_STRIPE_STYLE
                                                : undefined
                                        }
                                        className={`min-h-[48px] px-3 py-2.5 rounded-xl flex items-center gap-2 text-left transition-colors cursor-pointer ${
                                            isChartsActive
                                                ? 'bg-accent-teal-dark/25 text-white ring-1 ring-accent-teal-dark/45'
                                                : 'bg-white/[0.04] text-base-content/85 hover:bg-white/[0.09] hover:text-white'
                                        } ${
                                            chartsState.status === 'maintenance'
                                                ? 'ring-1 ring-brand-gold/30'
                                                : ''
                                        }`}
                                    >
                                        <FontAwesomeIcon
                                            icon={faChartBar}
                                            className="text-xs text-primary shrink-0"
                                            aria-hidden="true"
                                        />
                                        <span className="text-xs font-bold truncate flex-1">
                                            Métricas
                                        </span>
                                        {chartsState.status === 'maintenance' && (
                                            <>
                                                <span className="sr-only">(en mantenimiento)</span>
                                                <span
                                                    aria-hidden="true"
                                                    className="px-1 py-px rounded bg-brand-gold/20 text-brand-gold text-[8px] font-black uppercase"
                                                >
                                                    WIP
                                                </span>
                                            </>
                                        )}
                                    </button>
                                )}

                                {aboutEnabled && (
                                    <button
                                        type="button"
                                        tabIndex={tabIdx}
                                        onClick={() => onNavigate('/about', 'mobile_header')}
                                        aria-current={isAboutActive ? 'page' : undefined}
                                        title={
                                            aboutState.status === 'maintenance'
                                                ? 'En mantenimiento'
                                                : undefined
                                        }
                                        style={
                                            aboutState.status === 'maintenance'
                                                ? MAINTENANCE_STRIPE_STYLE
                                                : undefined
                                        }
                                        className={`min-h-[48px] px-3 py-2.5 rounded-xl flex items-center gap-2 text-left transition-colors cursor-pointer ${
                                            isAboutActive
                                                ? 'bg-accent-teal-dark/25 text-white ring-1 ring-accent-teal-dark/45'
                                                : 'bg-white/[0.04] text-base-content/85 hover:bg-white/[0.09] hover:text-white'
                                        } ${
                                            aboutState.status === 'maintenance'
                                                ? 'ring-1 ring-brand-gold/30'
                                                : ''
                                        }`}
                                    >
                                        <FontAwesomeIcon
                                            icon={faInfoCircle}
                                            className="text-xs text-accent-teal shrink-0"
                                            aria-hidden="true"
                                        />
                                        <span className="text-xs font-bold truncate flex-1">
                                            Acerca de
                                        </span>
                                        {aboutState.status === 'maintenance' && (
                                            <>
                                                <span className="sr-only">(en mantenimiento)</span>
                                                <span
                                                    aria-hidden="true"
                                                    className="px-1 py-px rounded bg-brand-gold/20 text-brand-gold text-[8px] font-black uppercase"
                                                >
                                                    WIP
                                                </span>
                                            </>
                                        )}
                                    </button>
                                )}
                            </div>
                        </div>
                    )}
                </nav>

                {/* Compact Footer */}
                <div className="px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-white/10 bg-base-100/45 space-y-2.5 shrink-0">
                    {addGameState.status !== 'disabled' && (
                        <button
                            type="button"
                            tabIndex={tabIdx}
                            onClick={() => onNavigate('/add-game', 'mobile_header')}
                            className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 text-xs font-bold text-white flex items-center justify-center gap-2 transition-colors cursor-pointer"
                        >
                            <FontAwesomeIcon
                                icon={faPlus}
                                className="text-[11px] text-emerald-400"
                                aria-hidden="true"
                            />
                            <span>Añadir un juego</span>
                        </button>
                    )}

                    <p className="text-[10px] text-base-content/50 uppercase font-bold tracking-widest flex items-center justify-center gap-1.5">
                        <span>Hecho con</span>
                        <FontAwesomeIcon
                            icon={faHeart}
                            className="text-[10px] text-secondary"
                            aria-hidden="true"
                        />
                        <span>en Venezuela</span>
                    </p>
                </div>
            </div>
        </div>
    );
});

export default MobileNavDrawer;
