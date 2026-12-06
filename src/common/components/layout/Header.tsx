import { memo } from 'preact/compat';
import { useRef, useEffect, useState, useMemo, useCallback } from 'preact/hooks';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faChartBar, faInfoCircle, faCalendarAlt, faBars, faXmark, faGamepad, faBookOpen, faNewspaper, faTowerBroadcast } from '@fortawesome/free-solid-svg-icons';
import { Game } from '@/types';
import { route } from 'preact-router';
import { trackNav } from '@/utils/analytics';
import { getActiveJams } from '@/features/jam/registry';
import { SITE_SECTIONS, useSiteConfig } from '@/spacetimedb/useSiteConfig';
import { PatchNotesButton } from '@/features/patch-notes/PatchNotesButton';
import UserProfile from './UserProfile';

interface HeaderProps {
    currentPath?: string;
    games?: Game[];
    jamGames?: Game[];
    isRefreshing?: boolean;
    onRefresh?: (force?: boolean) => void;
}

const LOGO_URL = "/brand/venezuela-juega-white.png";

const Header = ({ currentPath = '/', games = [], jamGames = [], isRefreshing = false, onRefresh }: HeaderProps) => {
    const headerRef = useRef<HTMLElement | null>(null);
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [isScrolled, setIsScrolled] = useState(false);
    const [isHeaderVisible, setIsHeaderVisible] = useState(true);

    const navigateTo = useCallback((path: string) => {
        trackNav(path, 'header');
        route(path);
        setIsMenuOpen(false);
    }, []);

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

                    if (currentScrollY <= 50) {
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

    useEffect(() => {
        if (!isMenuOpen) return;
        const { overflow } = document.body.style;
        document.body.style.overflow = 'hidden';
        return () => { document.body.style.overflow = overflow; };
    }, [isMenuOpen]);

    const { getSectionState, isSiteConfigLoaded, canBypassFeatures } = useSiteConfig();
    const jamsState = getSectionState(SITE_SECTIONS.JAMS);
    const streamsState = isSiteConfigLoaded
        ? getSectionState(SITE_SECTIONS.STREAMS)
        : { status: 'disabled' as const, message: '' };
    const blogState = isSiteConfigLoaded
        ? getSectionState(SITE_SECTIONS.BLOG)
        : { status: 'disabled' as const, message: '' };
    const docsState = getSectionState(SITE_SECTIONS.DOCS);
    const calendarState = getSectionState(SITE_SECTIONS.CALENDAR);
    const chartsState = getSectionState(SITE_SECTIONS.CHARTS);
    const aboutState = getSectionState(SITE_SECTIONS.ABOUT);

    const activeJamCount = useMemo(
        () =>
            getActiveJams().filter((j) =>
                ['active', 'open', 'upcoming', 'voting'].includes(j.status)
            ).length,
        []
    );

    // Prefetch lazy route chunks on hover for instant navigation
    const prefetchMap: Record<string, () => void> = {
        '/jams': () => import('@/pages/JamListPage'),
        '/streams': () => import('@/pages/StreamsPage'),
        '/blog': () => import('@/pages/BlogListPage'),
        '/calendar': () => import('@/pages/CalendarPage'),
        '/charts': () => import('@/pages/ChartsPage'),
        '/docs': () => import('@/pages/DocsListPage'),
        '/about': () => import('@/pages/AboutPage'),
    };

    const navItems = useMemo(
        () =>
            [
                ...(jamsState.status !== 'disabled'
                    ? [{ path: '/jams', label: 'Game Jams', icon: faGamepad, tooltip: null, badge: activeJamCount > 0 ? activeJamCount : null, maintenance: jamsState.status === 'maintenance' }]
                    : []),
                ...(streamsState.status !== 'disabled'
                    ? [{ path: '/streams', label: 'Streams', icon: faTowerBroadcast, tooltip: null, badge: null, maintenance: streamsState.status === 'maintenance' }]
                    : []),
                ...(blogState.status !== 'disabled'
                    ? [{ path: '/blog', label: 'Blog', icon: faNewspaper, tooltip: null, badge: null, maintenance: blogState.status === 'maintenance' }]
                    : []),
                ...(docsState.status !== 'disabled'
                    ? [{ path: '/docs', label: 'Recursos', icon: faBookOpen, tooltip: null, badge: null, maintenance: docsState.status === 'maintenance' }]
                    : []),
                ...(calendarState.status !== 'disabled'
                    ? [{ path: '/calendar', label: 'Calendario', icon: faCalendarAlt, tooltip: null, badge: null, maintenance: calendarState.status === 'maintenance' }]
                    : []),
                ...(chartsState.status !== 'disabled'
                    ? [{ path: '/charts', label: 'Métricas', icon: faChartBar, tooltip: null, badge: null, maintenance: chartsState.status === 'maintenance' }]
                    : []),
                ...(aboutState.status !== 'disabled'
                    ? [{ path: '/about', label: 'Créditos', icon: faInfoCircle, tooltip: null, badge: null, maintenance: aboutState.status === 'maintenance' }]
                    : []),
            ],
        [
            activeJamCount,
            jamsState.status,
            streamsState.status,
            blogState.status,
            docsState.status,
            calendarState.status,
            chartsState.status,
            aboutState.status,
        ]
    );

    return (
        <>
            <header
                ref={headerRef}
                className={`fixed ${canBypassFeatures ? 'top-9' : 'top-0'} left-0 right-0 z-[60] h-20 w-full will-change-transform transition-all duration-300 ${isHeaderVisible ? 'translate-y-0 opacity-100' : '-translate-y-full opacity-0 pointer-events-none'} ${isScrolled
                    ? 'bg-base-100/80 backdrop-blur-lg border-b border-surface-700 shadow-xl py-0'
                    : 'bg-transparent border-b border-transparent py-2'
                    }`}
            >
                <div className="container mx-auto px-6 h-full flex items-center justify-between relative">
                    {/* Logo + Patch Notes Section */}
                    <div className="flex items-center gap-3">
                        <button
                            onClick={() => navigateTo('/')}
                            className="group flex items-center gap-3 hover:opacity-90 transition-opacity cursor-pointer"
                            aria-label="Ir al inicio"
                        >
                            <img
                                src={LOGO_URL}
                                alt="Venezuela Juega"
                                width="1000"
                                height="1000"
                                decoding="async"
                                className={`w-auto object-contain transition-all duration-500 ${isScrolled ? 'h-7 md:h-8' : 'h-8 md:h-10'
                                    } drop-shadow-lg`}
                            />
                        </button>
                        <PatchNotesButton />
                    </div>

                    {/* Desktop Navigation & Profile */}
                    <div className="flex items-center gap-6 lg:gap-10">
                        <nav className="hidden md:flex items-center gap-1" aria-label="Navegación principal">
                            {navItems.map((item) => {
                                const active =
                                    currentPath === item.path ||
                                    (item.path !== '/' && currentPath.startsWith(`${item.path}/`));
                                const isHome = currentPath === '/' || currentPath === '';
                                return (
                                    <div key={item.path} className="relative group/nav">
                                        <button
                                            onClick={() => navigateTo(item.path)}
                                            onMouseEnter={() => prefetchMap[item.path]?.()}
                                            aria-current={active ? 'page' : undefined}
                                            title={item.maintenance ? 'En mantenimiento' : undefined}
                                            style={
                                                item.maintenance
                                                    ? {
                                                          backgroundImage:
                                                              'repeating-linear-gradient(135deg, rgba(242,182,61,0.10) 0 6px, transparent 6px 12px)',
                                                      }
                                                    : undefined
                                            }
                                            className={`relative flex items-center gap-2.5 px-4 py-2 rounded-xl text-sm font-bold transition-all duration-300 cursor-pointer ${active
                                                ? 'text-white bg-accent-teal-dark/20 shadow-[0_0_15px_rgba(6,182,212,0.15)] ring-1 ring-accent-teal-dark/40'
                                                : 'text-base-content/70 hover:text-white hover:bg-white/5'
                                                } ${item.maintenance ? 'opacity-80 ring-1 ring-brand-gold/25' : ''}`}
                                        >
                                            <FontAwesomeIcon icon={item.icon} className={`text-xs ${active ? 'text-accent-teal' : 'text-base-content/70 group-hover/nav:text-base-content/70 transition-colors'}`} />
                                            <span>{item.label}</span>
                                            {item.maintenance && (
                                                <>
                                                    <span className="sr-only">(en mantenimiento)</span>
                                                    <span
                                                        aria-hidden="true"
                                                        className="pointer-events-none absolute -top-1.5 -right-1.5 rounded-sm bg-brand-gold px-1 py-px text-[8px] font-black uppercase leading-none tracking-wider text-surface-950 shadow rotate-6"
                                                    >
                                                        WIP
                                                    </span>
                                                </>
                                            )}
                                            {item.badge && !item.maintenance && (
                                                <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-accent-teal text-surface-900 text-[10px] font-black">
                                                    {item.badge}
                                                </span>
                                            )}
                                        </button>

                                        {/* Tooltip Bubble for Home page */}
                                        {item.tooltip && isHome && !isScrolled && (
                                            <div className="absolute top-full mt-3 left-1/2 -translate-x-1/2 whitespace-nowrap bg-accent-teal text-white text-[10px] font-black px-3 py-1.5 rounded-lg shadow-xl animate-bounce z-50 pointer-events-none">
                                                {item.tooltip}
                                                <div className="absolute -top-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-accent-teal rotate-45" />
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </nav>

                        <div className="flex items-center gap-3">
                            <UserProfile />

                            {/* Mobile Hamburger Trigger */}
                            <button
                                onClick={() => setIsMenuOpen(true)}
                                className="md:hidden w-11 h-11 flex items-center justify-center text-base-content hover:text-white transition-all rounded-xl hover:bg-white/5 border border-surface-700 cursor-pointer"
                                aria-label="Abrir menú de navegación"
                                aria-expanded={isMenuOpen}
                                aria-controls="mobile-navigation"
                            >
                                <FontAwesomeIcon icon={faBars} size="lg" />
                            </button>
                        </div>
                    </div>
                </div>
            </header>

            {/* Mobile Sidebar (Right Side) */}
            <div
                className={`fixed inset-0 z-[110] transition-all duration-300 md:hidden ${isMenuOpen ? 'visible' : 'invisible'
                    }`}
            >
                {/* Backdrop Overlay */}
                <div
                    className={`absolute inset-0 bg-base-100/60 backdrop-blur-sm transition-opacity duration-300 ${isMenuOpen ? 'opacity-100' : 'opacity-0'
                        }`}
                    onClick={() => setIsMenuOpen(false)}
                    aria-hidden="true"
                />

                {/* Sidebar Panel */}
                <div
                    id="mobile-navigation"
                    className={`absolute top-0 right-0 h-full w-[280px] sm:w-[320px] bg-base-200 border-l border-surface-700 shadow-2xl transition-transform duration-500 cubic-bezier(0.16, 1, 0.3, 1) flex flex-col ${isMenuOpen ? 'translate-x-0' : 'translate-x-full'
                        }`}
                >
                    {/* Sidebar Header */}
                    <div className="p-6 flex items-center justify-between border-b border-surface-700">
                        <button onClick={() => navigateTo('/')} className="cursor-pointer hover:opacity-80 transition-opacity" aria-label="Ir al inicio">
                            <img src={LOGO_URL} alt="Venezuela Juega" width="1000" height="1000" className="h-6 w-auto" />
                        </button>
                        <button
                            onClick={() => setIsMenuOpen(false)}
                            className="w-12 h-12 flex items-center justify-center rounded-xl bg-base-300 text-base-content/70 hover:text-white transition-colors"
                            aria-label="Cerrar menú de navegación"
                        >
                            <FontAwesomeIcon icon={faXmark} />
                        </button>
                    </div>

                    {/* Sidebar Nav */}
                    <nav className="p-4 flex flex-col gap-2" aria-label="Navegación móvil">
                        {navItems.map((item) => {
                            const active =
                                currentPath === item.path ||
                                (item.path !== '/' && currentPath.startsWith(`${item.path}/`));
                            return (
                                <button
                                    key={item.path}
                                    onClick={() => navigateTo(item.path)}
                                    aria-current={active ? 'page' : undefined}
                                    title={item.maintenance ? 'En mantenimiento' : undefined}
                                    style={
                                        item.maintenance
                                            ? {
                                                  backgroundImage:
                                                      'repeating-linear-gradient(135deg, rgba(242,182,61,0.10) 0 6px, transparent 6px 12px)',
                                              }
                                            : undefined
                                    }
                                    className={`flex items-center gap-4 p-4 rounded-2xl transition-all border cursor-pointer ${active
                                        ? 'bg-accent-teal-dark/20 border-accent-teal-dark/40 text-white shadow-[0_0_20px_rgba(6,182,212,0.15)]'
                                        : 'bg-white/5 border-transparent text-base-content/70'
                                        } ${item.maintenance ? 'opacity-85 border-brand-gold/25' : ''}`}
                                >
                                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${active ? 'bg-accent-teal-dark text-base-100' : 'bg-base-300 text-base-content/70'
                                        }`}>
                                        <FontAwesomeIcon icon={item.icon} />
                                    </div>
                                    <span className="font-bold flex-1">{item.label}</span>
                                    {item.maintenance && (
                                        <>
                                            <span className="sr-only">(en mantenimiento)</span>
                                            <span
                                                aria-hidden="true"
                                                className="inline-flex items-center justify-center px-2 h-5 rounded-full bg-brand-gold/20 text-brand-gold text-[10px] font-black tracking-wider uppercase"
                                            >
                                                WIP
                                            </span>
                                        </>
                                    )}
                                    {item.badge && !item.maintenance && (
                                        <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-accent-teal text-surface-900 text-[10px] font-black">
                                            {item.badge}
                                        </span>
                                    )}
                                </button>
                            );
                        })}
                    </nav>

                    {/* Footer Info */}
                    <div className="mt-auto p-8 border-t border-surface-700 bg-base-100/30">
                        <p className="text-[10px] text-base-content/70 uppercase font-black tracking-widest text-center">
                            Hecho con ❤️ en Venezuela
                        </p>
                    </div>
                </div>
            </div>
        </>
    );
};

export default memo(Header);