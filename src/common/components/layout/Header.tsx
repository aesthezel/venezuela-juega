import { lazy, memo, Suspense } from 'preact/compat';
import { useRef, useEffect, useState, useMemo, useCallback } from 'preact/hooks';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faBars,
    faBookOpen,
    faCalendarAlt,
    faChartBar,
    faChevronDown,
    faGamepad,
    faInfoCircle,
    faNewspaper,
    faTowerBroadcast,
} from '@fortawesome/free-solid-svg-icons';
import { route } from 'preact-router';
import type { Game } from '@/types';
import { trackNav } from '@/utils/analytics';
import { prefetchRoute as prefetchRouteChunk } from '@/utils/routePrefetch';
import { useJamSummaries } from '@/features/jam/hooks/useJamSummaries';
import { SITE_SECTIONS, useSiteConfig, type SectionState } from '@/spacetimedb/useSiteConfig';
import { PatchNotesButton } from '@/features/patch-notes/PatchNotesButton';
import UserProfile from './UserProfile';
import { CommunityDropdown } from './header/CommunityDropdown';
import { MobileNavDrawer } from './header/MobileNavDrawer';
import { HeaderSearch } from './header/HeaderSearch';

const loadGamesMegaMenu = () =>
    import('./header/GamesMegaMenu').then((mod) => ({ default: mod.GamesMegaMenu }));

const GamesMegaMenu = lazy(loadGamesMegaMenu);
import type {
    CatalogFilterPreset,
    CommunityMenuItem,
    HeaderMenuId,
    MegaMenuTabId,
} from './header/types';

export type { CatalogFilterPreset } from './header/types';

interface HeaderProps {
    currentPath?: string;
    games?: Game[];
    jamGames?: Game[];
    isRefreshing?: boolean;
    onRefresh?: (force?: boolean) => void;
    onSelectCatalogFilter?: (preset?: CatalogFilterPreset) => void;
    onSearch?: (query: string) => void;
    onEnsureJamData?: () => void;
}

const LOGO_URL = '/brand/venezuela-juega-white.png';
const HOVER_CLOSE_DELAY_MS = 160;
const EMPTY_GAMES: Game[] = [];
const DISABLED_SECTION_STATE: SectionState = { status: 'disabled', message: '' };

function useStableSectionState(state: SectionState): SectionState {
    return useMemo(() => state, [state.status, state.message]);
}

const MAINTENANCE_STRIPE_STYLE = {
    backgroundImage:
        'repeating-linear-gradient(135deg, rgba(242,182,61,0.10) 0 6px, transparent 6px 12px)',
};

function getDefaultMegaTab(path: string): MegaMenuTabId {
    if (path === '/jams' || path.startsWith('/jams/') || path.startsWith('/jam/')) {
        return 'jams';
    }
    if (path === '/calendar' || path.startsWith('/calendar/')) {
        return 'calendar';
    }
    return 'catalog';
}

const Header = ({
    currentPath = '/',
    games = [],
    jamGames = [],
    onSelectCatalogFilter,
    onSearch,
    onEnsureJamData,
}: HeaderProps) => {
    const headerRef = useRef<HTMLElement | null>(null);
    const gamesBtnRef = useRef<HTMLButtonElement | null>(null);
    const communityBtnRef = useRef<HTMLButtonElement | null>(null);
    const mobileBtnRef = useRef<HTMLButtonElement | null>(null);
    const closeTimerRef = useRef<number | null>(null);

    const [openMenu, setOpenMenu] = useState<HeaderMenuId>(null);
    const [activeMegaTab, setActiveMegaTab] = useState<MegaMenuTabId>(() =>
        getDefaultMegaTab(currentPath)
    );
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [isScrolled, setIsScrolled] = useState(false);
    const [isHeaderVisible, setIsHeaderVisible] = useState(true);

    const isMenuLockedRef = useRef(false);
    isMenuLockedRef.current = openMenu !== null || isMenuOpen;

    const handleCloseMobileMenu = useCallback(() => setIsMenuOpen(false), []);

    const clearCloseTimer = useCallback(() => {
        if (closeTimerRef.current !== null) {
            window.clearTimeout(closeTimerRef.current);
            closeTimerRef.current = null;
        }
    }, []);

    const scheduleCloseMenu = useCallback(() => {
        clearCloseTimer();
        closeTimerRef.current = window.setTimeout(() => {
            setOpenMenu(null);
            closeTimerRef.current = null;
        }, HOVER_CLOSE_DELAY_MS);
    }, [clearCloseTimer]);

    const openDesktopMenu = useCallback(
        (menu: Exclude<HeaderMenuId, null>) => {
            clearCloseTimer();
            if (menu === 'games' && openMenu !== 'games') {
                setActiveMegaTab(getDefaultMegaTab(currentPath));
            }
            setOpenMenu(menu);
            setIsHeaderVisible(true);
        },
        [clearCloseTimer, currentPath, openMenu]
    );

    const prefetchRoute = useCallback((path: string) => {
        prefetchRouteChunk(path);
    }, []);

    const navigateTo = useCallback(
        (path: string, source = 'header') => {
            clearCloseTimer();
            trackNav(path, source);
            route(path);
            setOpenMenu(null);
            setIsMenuOpen(false);
        },
        [clearCloseTimer]
    );

    const handleSelectCatalogFilter = useCallback(
        (preset?: CatalogFilterPreset) => {
            clearCloseTimer();
            setOpenMenu(null);
            setIsMenuOpen(false);
            if (onSelectCatalogFilter) {
                trackNav(
                    preset ? `/games?${preset.category}=${encodeURIComponent(preset.value)}` : '/games',
                    'header_megamenu'
                );
                onSelectCatalogFilter(preset);
                return;
            }
            trackNav('/games', 'header_megamenu');
            route('/games');
        },
        [clearCloseTimer, onSelectCatalogFilter]
    );

    const handleSearchSubmit = useCallback(
        (query: string) => {
            clearCloseTimer();
            setOpenMenu(null);
            setIsMenuOpen(false);
            trackNav(`/games?q=${encodeURIComponent(query)}`, 'header_search');
            if (onSearch) {
                onSearch(query);
                return;
            }
            route('/games');
        },
        [clearCloseTimer, onSearch]
    );

    const handleSearchSelectGame = useCallback(
        (game: Game) => {
            clearCloseTimer();
            setOpenMenu(null);
            setIsMenuOpen(false);
            if (game.slug) {
                trackNav(`/game/${game.slug}`, 'header_search_pick');
                route(`/game/${game.slug}`);
                return;
            }
            handleSearchSubmit(game.title);
        },
        [clearCloseTimer, handleSearchSubmit]
    );

    // Close open menus on route change
    useEffect(() => {
        clearCloseTimer();
        setOpenMenu(null);
        setIsMenuOpen(false);
        setActiveMegaTab(getDefaultMegaTab(currentPath));
    }, [currentPath, clearCloseTimer]);

    // Clear hover timer on unmount
    useEffect(() => clearCloseTimer, [clearCloseTimer]);

    // Scroll behavior: translucent-to-glass surface + auto-hide locked while any menu is open
    useEffect(() => {
        const el = headerRef.current;
        if (!el) return;

        let lastScrollY = window.scrollY;
        let ticking = false;

        const handleScroll = () => {
            const currentScrollY = window.scrollY;

            if (!ticking) {
                window.requestAnimationFrame(() => {
                    const direction = currentScrollY > lastScrollY ? 1 : -1;
                    setIsScrolled(currentScrollY > 20);

                    if (isMenuLockedRef.current || currentScrollY <= 50) {
                        setIsHeaderVisible(true);
                    } else if (direction === 1 && currentScrollY > 200) {
                        setIsHeaderVisible(false);
                    } else if (direction === -1) {
                        setIsHeaderVisible(true);
                    }

                    lastScrollY = currentScrollY;
                    ticking = false;
                });
                ticking = true;
            }
        };

        window.addEventListener('scroll', handleScroll, { passive: true });
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    // Keep header visible whenever a menu opens
    useEffect(() => {
        if (openMenu !== null || isMenuOpen) {
            setIsHeaderVisible(true);
        }
    }, [openMenu, isMenuOpen]);

    // Lock body scroll when mobile drawer is open
    useEffect(() => {
        if (!isMenuOpen) return;
        const { overflow } = document.body.style;
        document.body.style.overflow = 'hidden';
        return () => {
            document.body.style.overflow = overflow;
        };
    }, [isMenuOpen]);

    // Global Escape + outside click dismissal
    useEffect(() => {
        if (openMenu === null && !isMenuOpen) return;

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key !== 'Escape') return;
            if (isMenuOpen) {
                setIsMenuOpen(false);
                mobileBtnRef.current?.focus();
                return;
            }
            if (openMenu === 'games') {
                setOpenMenu(null);
                gamesBtnRef.current?.focus();
                return;
            }
            if (openMenu === 'community') {
                setOpenMenu(null);
                communityBtnRef.current?.focus();
            }
        };

        const handlePointerDown = (event: MouseEvent) => {
            if (openMenu !== null && !headerRef.current?.contains(event.target as Node)) {
                setOpenMenu(null);
            }
        };

        document.addEventListener('keydown', handleKeyDown);
        document.addEventListener('mousedown', handlePointerDown);
        return () => {
            document.removeEventListener('keydown', handleKeyDown);
            document.removeEventListener('mousedown', handlePointerDown);
        };
    }, [openMenu, isMenuOpen]);

    const { getSectionState, isSiteConfigLoaded, canBypassFeatures } = useSiteConfig();

    const resolveSectionState = (key: string) =>
        isSiteConfigLoaded ? getSectionState(key) : DISABLED_SECTION_STATE;

    const catalogState = useStableSectionState(resolveSectionState(SITE_SECTIONS.CATALOG));
    const jamsState = useStableSectionState(resolveSectionState(SITE_SECTIONS.JAMS));
    const calendarState = useStableSectionState(resolveSectionState(SITE_SECTIONS.CALENDAR));
    const streamsState = useStableSectionState(resolveSectionState(SITE_SECTIONS.STREAMS));
    const blogState = useStableSectionState(resolveSectionState(SITE_SECTIONS.BLOG));
    const docsState = useStableSectionState(resolveSectionState(SITE_SECTIONS.DOCS));
    const chartsState = useStableSectionState(resolveSectionState(SITE_SECTIONS.CHARTS));
    const aboutState = useStableSectionState(resolveSectionState(SITE_SECTIONS.ABOUT));
    const addGameState = useStableSectionState(resolveSectionState(SITE_SECTIONS.ADD_GAME));

    const { activeJams: allActiveJams } = useJamSummaries();
    const activeJams = useMemo(
        () =>
            allActiveJams.filter((j) =>
                ['active', 'open', 'upcoming', 'voting'].includes(j.status)
            ),
        [allActiveJams]
    );
    const activeJamCount = activeJams.length;

    const showVideojuegosTrigger =
        catalogState.status !== 'disabled' ||
        jamsState.status !== 'disabled' ||
        calendarState.status !== 'disabled';

    const communityItems = useMemo<CommunityMenuItem[]>(
        () => [
            ...(blogState.status !== 'disabled'
                ? [
                      {
                          path: '/blog',
                          label: 'Blog',
                          description: 'Artículos, crónicas y novedades de la comunidad',
                          icon: faNewspaper,
                          iconColorClass: 'text-vj-text-soft',
                          iconBgClass: 'bg-vj-surface-2',
                          status: blogState.status,
                          maintenance: blogState.status === 'maintenance',
                      },
                  ]
                : []),
            ...(docsState.status !== 'disabled'
                ? [
                      {
                          path: '/docs',
                          label: 'Recursos',
                          description: 'Guías, documentación y herramientas para devs',
                          icon: faBookOpen,
                          iconColorClass: 'text-vj-text-soft',
                          iconBgClass: 'bg-vj-surface-2',
                          status: docsState.status,
                          maintenance: docsState.status === 'maintenance',
                      },
                  ]
                : []),
            ...(streamsState.status !== 'disabled'
                ? [
                      {
                          path: '/streams',
                          label: 'Streams',
                          description: 'Directos y transmisiones de creadores locales',
                          icon: faTowerBroadcast,
                          iconColorClass: 'text-vj-text-soft',
                          iconBgClass: 'bg-vj-surface-2',
                          status: streamsState.status,
                          maintenance: streamsState.status === 'maintenance',
                      },
                  ]
                : []),
        ],
        [blogState.status, docsState.status, streamsState.status]
    );

    const isVideojuegosActive =
        currentPath === '/game' ||
        currentPath === '/games' ||
        currentPath === '/catalog' ||
        currentPath === '/catalogo' ||
        currentPath.startsWith('/game/') ||
        currentPath.startsWith('/games/') ||
        currentPath === '/jams' ||
        currentPath.startsWith('/jams/') ||
        currentPath.startsWith('/jam/') ||
        currentPath === '/calendar' ||
        currentPath.startsWith('/calendar/');

    const isComunidadActive = communityItems.some(
        (item) => currentPath === item.path || currentPath.startsWith(`${item.path}/`)
    );

    const isChartsActive =
        currentPath === '/charts' || currentPath.startsWith('/charts/');
    const isAboutActive =
        currentPath === '/about' ||
        currentPath === '/credits' ||
        currentPath.startsWith('/about/');

    const hasGlassSurface = isScrolled || openMenu !== null;

    return (
        <>
            {/* Desktop Mega Menu Backdrop Scrim */}
            {openMenu === 'games' && (
                <div
                    aria-hidden="true"
                    onClick={() => setOpenMenu(null)}
                    className={`hidden md:block fixed ${
                        canBypassFeatures ? 'top-[108px]' : 'top-[72px]'
                    } left-0 right-0 bottom-0 z-[55] bg-vj-bg-deep/70 transition-opacity duration-200`}
                />
            )}

            <header
                ref={headerRef}
                onFocusOut={(event: FocusEvent) => {
                    const nextTarget = event.relatedTarget as Node | null;
                    if (
                        openMenu !== null &&
                        nextTarget &&
                        !headerRef.current?.contains(nextTarget)
                    ) {
                        setOpenMenu(null);
                    }
                }}
                className={`fixed ${
                    canBypassFeatures ? 'top-9' : 'top-0'
                } left-0 right-0 z-[60] h-16 md:h-[72px] w-full will-change-transform transition-[transform,opacity,background-color] duration-200 ${
                    isHeaderVisible
                        ? 'translate-y-0 opacity-100'
                        : '-translate-y-full opacity-0 pointer-events-none'
                } ${
                    hasGlassSurface
                        ? 'bg-vj-bg/95 backdrop-blur-md border-b border-vj-hairline'
                        : 'bg-vj-bg/90 backdrop-blur-md border-b border-vj-hairline'
                }`}
            >
                <div className="container mx-auto px-4 sm:px-6 h-full flex items-center justify-between gap-4 relative">
                    {/* Left Cluster: Brand + Patch Notes + Desktop Nav */}
                    <div className="flex items-center gap-2.5 lg:gap-3.5 min-w-0">
                        <button
                            type="button"
                            onClick={() => navigateTo('/', 'header_logo')}
                            className="group flex items-center min-h-[44px] px-1 rounded-vj-sm hover:opacity-90 transition-opacity cursor-pointer shrink-0"
                            aria-label="Ir al inicio"
                        >
                            <img
                                src={LOGO_URL}
                                alt="Venezuela Juega"
                                width="1480"
                                height="984"
                                decoding="async"
                                className={`w-auto object-contain transition-opacity duration-200 ${
                                    isScrolled ? 'h-7' : 'h-8'
                                }`}
                            />
                        </button>

                        <PatchNotesButton />

                        <div
                            className="hidden md:block w-px h-5 bg-white/10 mx-1 shrink-0"
                            aria-hidden="true"
                        />

                        {/* Desktop Primary Navigation (4 top-level entries) */}
                        <nav
                            className="hidden md:flex items-center gap-1"
                            aria-label="Navegación principal"
                        >
                            {!isSiteConfigLoaded && (
                                <div
                                    className="flex items-center gap-1.5"
                                    role="status"
                                    aria-label="Cargando navegación"
                                >
                                    <div className="skeleton h-11 w-28 rounded-vj-sm opacity-35" />
                                    <div className="skeleton h-11 w-28 rounded-vj-sm opacity-35" />
                                    <div className="skeleton h-11 w-24 rounded-vj-sm opacity-35" />
                                    <div className="skeleton h-11 w-24 rounded-vj-sm opacity-35" />
                                </div>
                            )}

                            {showVideojuegosTrigger && (
                                <div
                                    onMouseEnter={() => {
                                        openDesktopMenu('games');
                                        if (jamGames.length === 0) onEnsureJamData?.();
                                    }}
                                    onMouseLeave={scheduleCloseMenu}
                                >
                                    <button
                                        ref={gamesBtnRef}
                                        type="button"
                                        aria-expanded={openMenu === 'games'}
                                        aria-controls="games-mega-menu"
                                        aria-haspopup="true"
                                        onClick={() => {
                                            clearCloseTimer();
                                            if (openMenu === 'games') {
                                                setOpenMenu(null);
                                            } else {
                                                openDesktopMenu('games');
                                                if (jamGames.length === 0) onEnsureJamData?.();
                                            }
                                        }}
                                        className={`relative flex items-center gap-2 min-h-[36px] px-3 py-2 rounded-vj-sm text-sm font-medium whitespace-nowrap transition-colors duration-150 cursor-pointer ${
                                            openMenu === 'games' || isVideojuegosActive
                                                ? 'text-vj-text bg-vj-surface-2 border border-vj-hairline'
                                                : 'text-vj-text-soft hover:text-vj-text hover:bg-vj-surface border border-transparent'
                                        }`}
                                    >
                                        <FontAwesomeIcon
                                            icon={faGamepad}
                                            className={`text-sm w-4 ${
                                                openMenu === 'games' || isVideojuegosActive
                                                    ? 'text-vj-yellow'
                                                    : 'text-vj-muted'
                                            }`}
                                            aria-hidden="true"
                                        />
                                        <span>Videojuegos</span>
                                        {activeJamCount > 0 && jamsState.status === 'enabled' && (
                                            <span
                                                aria-hidden="true"
                                                className="w-1.5 h-1.5 rounded-full bg-vj-lime"
                                            />
                                        )}
                                        <FontAwesomeIcon
                                            icon={faChevronDown}
                                            className={`text-xs opacity-75 transition-transform duration-150 ${
                                                openMenu === 'games' ? 'rotate-180 text-vj-text' : 'text-vj-muted'
                                            }`}
                                            aria-hidden="true"
                                        />
                                    </button>
                                </div>
                            )}

                            {communityItems.length > 0 && (
                                <div
                                    className="relative"
                                    onMouseEnter={() => openDesktopMenu('community')}
                                    onMouseLeave={scheduleCloseMenu}
                                >
                                    <button
                                        ref={communityBtnRef}
                                        type="button"
                                        aria-expanded={openMenu === 'community'}
                                        aria-controls="community-dropdown"
                                        aria-haspopup="true"
                                        onClick={() => {
                                            clearCloseTimer();
                                            if (openMenu === 'community') {
                                                setOpenMenu(null);
                                            } else {
                                                openDesktopMenu('community');
                                            }
                                        }}
                                        className={`relative flex items-center gap-2 min-h-[36px] px-3 py-2 rounded-vj-sm text-sm font-medium whitespace-nowrap transition-colors duration-150 cursor-pointer ${
                                            openMenu === 'community' || isComunidadActive
                                                ? 'text-vj-text bg-vj-surface-2 border border-vj-hairline'
                                                : 'text-vj-text-soft hover:text-vj-text hover:bg-vj-surface border border-transparent'
                                        }`}
                                    >
                                        <FontAwesomeIcon
                                            icon={faNewspaper}
                                            className={`text-sm w-4 ${
                                                openMenu === 'community' || isComunidadActive
                                                    ? 'text-vj-yellow'
                                                    : 'text-vj-muted'
                                            }`}
                                            aria-hidden="true"
                                        />
                                        <span>Comunidad</span>
                                        <FontAwesomeIcon
                                            icon={faChevronDown}
                                            className={`text-xs opacity-75 transition-transform duration-150 ${
                                                openMenu === 'community'
                                                    ? 'rotate-180 text-vj-text'
                                                    : 'text-vj-muted'
                                            }`}
                                            aria-hidden="true"
                                        />
                                    </button>

                                    {openMenu === 'community' && (
                                        <CommunityDropdown
                                            currentPath={currentPath}
                                            items={communityItems}
                                            onNavigate={navigateTo}
                                            onPrefetch={prefetchRoute}
                                            onMouseEnter={clearCloseTimer}
                                            onMouseLeave={scheduleCloseMenu}
                                        />
                                    )}
                                </div>
                            )}

                            {chartsState.status !== 'disabled' && (
                                <button
                                    type="button"
                                    onClick={() => navigateTo('/charts', 'header')}
                                    onMouseEnter={() => prefetchRoute('/charts')}
                                    onFocus={() => prefetchRoute('/charts')}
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
                                    className={`relative flex items-center gap-2 min-h-[36px] px-3 py-2 rounded-vj-sm text-sm font-medium whitespace-nowrap transition-colors duration-150 cursor-pointer ${
                                        isChartsActive
                                            ? 'text-vj-text bg-vj-surface-2 border border-vj-hairline'
                                            : 'text-vj-text-soft hover:text-vj-text hover:bg-vj-surface border border-transparent'
                                    } ${
                                        chartsState.status === 'maintenance'
                                            ? 'opacity-80 ring-1 ring-vj-yellow/35'
                                            : ''
                                    }`}
                                >
                                    <FontAwesomeIcon
                                        icon={faChartBar}
                                        className={`text-sm w-4 ${
                                            isChartsActive
                                                ? 'text-vj-yellow'
                                                : 'text-vj-muted'
                                        }`}
                                        aria-hidden="true"
                                    />
                                    <span>Métricas</span>
                                    {chartsState.status === 'maintenance' && (
                                        <>
                                            <span className="sr-only">(en mantenimiento)</span>
                                            <span
                                                aria-hidden="true"
                                                className="pointer-events-none absolute -top-1.5 -right-1.5 rounded-md bg-vj-yellow px-1.5 py-0.5 text-[11px] font-semibold leading-none text-vj-ink"
                                            >
                                                WIP
                                            </span>
                                        </>
                                    )}
                                </button>
                            )}

                            {aboutState.status !== 'disabled' && (
                                <button
                                    type="button"
                                    onClick={() => navigateTo('/about', 'header')}
                                    onMouseEnter={() => prefetchRoute('/about')}
                                    onFocus={() => prefetchRoute('/about')}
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
                                    className={`relative flex items-center gap-2 min-h-[36px] px-3 py-2 rounded-vj-sm text-sm font-medium whitespace-nowrap transition-colors duration-150 cursor-pointer ${
                                        isAboutActive
                                            ? 'text-vj-text bg-vj-surface-2 border border-vj-hairline'
                                            : 'text-vj-text-soft hover:text-vj-text hover:bg-vj-surface border border-transparent'
                                    } ${
                                        aboutState.status === 'maintenance'
                                            ? 'opacity-80 ring-1 ring-vj-yellow/35'
                                            : ''
                                    }`}
                                >
                                    <FontAwesomeIcon
                                        icon={faInfoCircle}
                                        className={`text-sm w-4 ${
                                            isAboutActive
                                                ? 'text-vj-yellow'
                                                : 'text-vj-muted'
                                        }`}
                                        aria-hidden="true"
                                    />
                                    <span>Acerca de</span>
                                    {aboutState.status === 'maintenance' && (
                                        <>
                                            <span className="sr-only">(en mantenimiento)</span>
                                            <span
                                                aria-hidden="true"
                                                className="pointer-events-none absolute -top-1.5 -right-1.5 rounded-md bg-vj-yellow px-1.5 py-0.5 text-[11px] font-semibold leading-none text-vj-ink"
                                            >
                                                WIP
                                            </span>
                                        </>
                                    )}
                                </button>
                            )}
                        </nav>
                    </div>

                    {/* Prominent Direct Search Bar (center-right) */}
                    {catalogState.status !== 'disabled' && (
                        <HeaderSearch
                            games={games}
                            jamGames={jamGames}
                            onSelectGame={handleSearchSelectGame}
                            onSubmitSearch={handleSearchSubmit}
                            onEnsureJamData={onEnsureJamData}
                        />
                    )}

                    {/* Right Cluster: Profile + Mobile Drawer Trigger */}
                    <div className="flex items-center gap-2.5 shrink-0">
                        <UserProfile />

                        <button
                            ref={mobileBtnRef}
                            type="button"
                            onClick={() => setIsMenuOpen(true)}
                            className="md:hidden w-11 h-11 flex items-center justify-center text-vj-text hover:text-vj-yellow transition-colors rounded-vj-sm hover:bg-vj-surface-2 border border-vj-border cursor-pointer"
                            aria-label="Abrir menú de navegación"
                            aria-expanded={isMenuOpen}
                            aria-controls="mobile-navigation"
                        >
                            <FontAwesomeIcon icon={faBars} size="lg" aria-hidden="true" />
                        </button>
                    </div>

                    {/* Desktop Super Menu for Videojuegos */}
                    {openMenu === 'games' && showVideojuegosTrigger && (
                        <Suspense fallback={null}>
                            <GamesMegaMenu
                                currentPath={currentPath}
                                games={games}
                                jamGames={jamGames}
                                activeTab={activeMegaTab}
                                onTabChange={setActiveMegaTab}
                                activeJams={activeJams}
                                catalogState={catalogState}
                                jamsState={jamsState}
                                calendarState={calendarState}
                                onNavigate={navigateTo}
                                onSelectCatalogFilter={handleSelectCatalogFilter}
                                onPrefetch={prefetchRoute}
                                onEnsureJamData={onEnsureJamData}
                                onMouseEnter={clearCloseTimer}
                                onMouseLeave={scheduleCloseMenu}
                            />
                        </Suspense>
                    )}
                </div>
            </header>

            {/* Compact Mobile Drawer (Kept mounted for smooth slide & existing feature-flag tests;
                stable section refs + EMPTY_GAMES when closed avoid wasted renders and array scans) */}
            <MobileNavDrawer
                isOpen={isMenuOpen}
                logoUrl={LOGO_URL}
                currentPath={currentPath}
                games={isMenuOpen ? games : EMPTY_GAMES}
                activeJamCount={activeJamCount}
                catalogState={catalogState}
                jamsState={jamsState}
                calendarState={calendarState}
                communityItems={communityItems}
                chartsState={chartsState}
                aboutState={aboutState}
                addGameState={addGameState}
                onClose={handleCloseMobileMenu}
                onNavigate={navigateTo}
                onSelectCatalogFilter={handleSelectCatalogFilter}
            />
        </>
    );
};

export default memo(Header);
