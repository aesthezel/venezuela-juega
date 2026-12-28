import { useState, useMemo, useEffect, useCallback, useRef } from 'preact/hooks';
import { lazy, Suspense } from 'preact/compat';
import type { ComponentChildren } from 'preact';
import { Router, route, type RoutableProps } from 'preact-router';
import { Game } from '@/types';
import { useMetadata, useCatalogFilters } from '@/hooks';
import { FireflyProvider } from '@/common/hooks/FireflyContext';
import { Header, LoadingSpinner, Footer, ScrollToTop, ToastProvider } from '@/components';
import type { CatalogFilterPreset } from '@/common/components/layout/Header';
import { SiteAnnouncementBanner, SiteConfigRuntime } from '@/common/components/layout/SiteConfigBanner';
import { SiteMaintenanceGate } from '@/common/components/layout/SiteMaintenanceGate';
import { SectionMaintenancePage } from '@/common/components/layout/SectionMaintenancePage';
import HomePage from '@/pages/HomePage';
const Modal = lazy(() => import('@/common/components/ui/Modal'));
const CatalogPage = lazy(() => import('@/pages/CatalogPage'));
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'));
import Redirect from '@/pages/Redirect';
import type { CategoryPreset } from '@/features/catalog/components/hero';

// Heavy pages — code-split and loaded only when their route is visited
const GameDetailPage = lazy(() => import('@/pages/GameDetailPage'));
const GameEditPage = lazy(() => import('@/pages/GameEditPage'));
const ChartsPage = lazy(() => import('@/pages/ChartsPage'));
const CalendarPage = lazy(() => import('@/pages/CalendarPage'));
const AddGamePage = lazy(() => import('@/pages/AddGamePage'));
const AboutPage = lazy(() => import('@/pages/AboutPage'));
const DeveloperPage = lazy(() => import('@/pages/DeveloperPage'));
const JamListPage = lazy(() => import('@/pages/JamListPage'));
const JamDetailPage = lazy(() => import('@/pages/JamDetailPage'));
const JamStudioPage = lazy(() => import('@/pages/JamStudioPage'));
const JamEditorPage = lazy(() => import('@/pages/JamEditorPage'));
const DocsListPage = lazy(() => import('@/pages/DocsListPage'));
const DocDetailPage = lazy(() => import('@/pages/DocDetailPage'));
const BlogListPage = lazy(() => import('@/pages/BlogListPage'));
const BlogDetailPage = lazy(() => import('@/pages/BlogDetailPage'));
const BlogEditorPage = lazy(() => import('@/pages/BlogEditorPage'));
const AuthCallbackPage = lazy(() => import('@/pages/AuthCallbackPage'));
const AuthSilentCallbackPage = lazy(() => import('@/pages/AuthSilentCallbackPage'));
const ProfilePage = lazy(() => import('@/pages/ProfilePage'));
const StreamsPage = lazy(() => import('@/pages/StreamsPage'));
const MagicLootClaimPage = lazy(() => import('@/pages/MagicLootClaimPage'));

import { SpacetimeDBProvider } from '@/spacetimedb/SpacetimeDBProvider';
import { SITE_SECTIONS, useSiteConfig } from '@/spacetimedb/useSiteConfig';
const SdbDebugOverlay =
    import.meta.env.DEV || import.meta.env.VITE_SDB_DEBUG === 'true'
        ? lazy(() => import('@/spacetimedb/debug/SdbDebugOverlay'))
        : null;
import ActiveJamsBanner from '@/features/jam/components/ActiveJamsBanner';
import {
    gamesSignal,
    jamGamesSignal,
    jamSettingsSignal,
    catalogLoadingSignal,
    catalogErrorSignal,
    isRefreshingSignal,
    allGamesSignal,
    loadCatalogGames,
    loadJamCatalogData,
    refreshAllCatalog,
} from '@/state/catalogSignals';

interface SectionRouteProps extends RoutableProps {
    sectionKey: string;
    sectionLabel: string;
    allowBeforeConfigLoaded?: boolean;
    maintenanceOnDisabled?: boolean;
    hideHomeButtonOnMaintenance?: boolean;
    notFound: ComponentChildren;
    render: (routeProps: RoutableProps) => ComponentChildren;
}

const SectionRoute = ({
    sectionKey,
    sectionLabel,
    allowBeforeConfigLoaded = false,
    maintenanceOnDisabled = false,
    hideHomeButtonOnMaintenance = false,
    notFound,
    render,
    ...routeProps
}: SectionRouteProps) => {
    const { getSectionState, isSiteConfigLoaded } = useSiteConfig();

    if (!isSiteConfigLoaded) {
        return allowBeforeConfigLoaded ? <>{render(routeProps)}</> : <>{notFound}</>;
    }

    const state = getSectionState(sectionKey);
    if (state.status === 'enabled') {
        return <>{render(routeProps)}</>;
    }
    if (state.status === 'maintenance' || maintenanceOnDisabled) {
        return (
            <SectionMaintenancePage
                sectionLabel={sectionLabel}
                message={state.message}
                hideHomeButton={hideHomeButtonOnMaintenance}
                games={allGamesSignal.value}
            />
        );
    }
    return <>{notFound}</>;
};

const GatedActiveJamsBanner = () => {
    const { getSectionState, isSiteConfigLoaded } = useSiteConfig();
    if (isSiteConfigLoaded && getSectionState(SITE_SECTIONS.JAMS).status !== 'enabled') {
        return null;
    }
    return <ActiveJamsBanner />;
};

const AppShell = ({ children }: { children: ComponentChildren }) => {
    const { canBypassFeatures } = useSiteConfig();
    return (
        <div className={`relative min-h-screen font-sans flex flex-col overflow-x-clip isolate ${canBypassFeatures ? 'pt-9' : ''}`}>
            {children}
        </div>
    );
};

const App = () => {
    const [selectedGame, setSelectedGame] = useState<Game | null>(null);
    const [currentPath, setCurrentPath] = useState(window.location.pathname);

    // Initial load: Main games immediately, Game Jams deferred to idle callback
    useEffect(() => {
        // Critical: load games as fast as possible (from cache or snapshot)
        loadCatalogGames();

        // Non-critical: defer jam data so it doesn't block initial paint
        const ric = (window as any).requestIdleCallback;
        const cic = (window as any).cancelIdleCallback;
        if (typeof ric === 'function') {
            const idleId = ric(() => loadJamCatalogData(), { timeout: 3000 });
            return () => {
                if (typeof cic === 'function') cic(idleId);
            };
        }
        const timerId = window.setTimeout(() => loadJamCatalogData(), 1000);
        return () => window.clearTimeout(timerId);
    }, []);

    const games = gamesSignal.value;
    const jamGames = jamGamesSignal.value;
    const jamSettings = jamSettingsSignal.value;
    const loading = catalogLoadingSignal.value;
    const error = catalogErrorSignal.value;
    const isRefreshing = isRefreshingSignal.value;
    const allGames = allGamesSignal.value;

    useMetadata(currentPath, allGames);

    // Catalog filtering
    const {
        filteredGames,
        state: filterState,
        allGenres,
        allPlatforms,
        allStores,
        allOrigins,
        minYear,
        maxYear,
        handleSearchChange,
        handleFilterChange,
        handleClearCategory,
        handleClearAll,
        handleYearRangeChange,
    } = useCatalogFilters(games);

    const currentPathRef = useRef(currentPath);
    currentPathRef.current = currentPath;

    const handleRouteChange = useCallback((e: any) => {
        const url: string = e.url;

        // Ensure jam data is loaded if not already present
        if (jamGamesSignal.value.length === 0) {
            loadJamCatalogData();
        }

        if (typeof window !== 'undefined') {
            const prev = currentPathRef.current;
            if (url.startsWith('/game/') || url.startsWith('/games/')) {
                try {
                    if (prev.startsWith('/jam/')) {
                        sessionStorage.setItem('game_return_to', prev);
                    } else if (prev.startsWith('/jams') || prev.startsWith('/game-jams')) {
                        sessionStorage.setItem('game_return_to', '/jams');
                    } else if (prev === '/games' || prev === '/game' || prev === '/catalog' || prev === '/catalogo') {
                        sessionStorage.setItem('game_return_to', '/games');
                    } else if (prev === '/') {
                        sessionStorage.setItem('game_return_to', '/');
                    } else if (prev && !prev.startsWith('/game/') && !prev.startsWith('/games/')) {
                        sessionStorage.setItem('game_return_to', prev);
                    }
                } catch {
                    // Ignore restricted/full sessionStorage so navigation state never freezes
                }
            }
        }
        setCurrentPath(url);
        window.scrollTo(0, 0);
    }, []);

    const handleOpenModal = useCallback((game: Game) => setSelectedGame(game), []);
    const handleCloseModal = useCallback(() => setSelectedGame(null), []);
    const navigateToHome = useCallback(() => route('/'), []);
    const handleRefreshCatalog = useCallback(() => refreshAllCatalog(true), []);
    const handleHomeCategoryPreset = useCallback(
        (preset: CategoryPreset) => {
            if (preset.dataSource === 'jams') {
                route('/jams');
                return;
            }

            handleClearAll();

            if (preset.filterRecord) {
                Object.entries(preset.filterRecord).forEach(([category, values]) => {
                    values.forEach((value) => handleFilterChange(category, value));
                });
            } else if (preset.filterFn) {
                switch (preset.id) {
                    case 'pc':
                        allPlatforms
                            .filter((p) => /windows|linux|mac/i.test(p))
                            .forEach((p) => handleFilterChange('platform', p));
                        break;
                    case 'mobile':
                        allPlatforms
                            .filter((p) => /android|ios|móvil|mobile/i.test(p))
                            .forEach((p) => handleFilterChange('platform', p));
                        break;
                    case 'console':
                        allPlatforms
                            .filter((p) =>
                                /playstation|xbox|switch|nintendo|consola|ps[0-9]|wii/i.test(p)
                            )
                            .forEach((p) => handleFilterChange('platform', p));
                        break;
                }
            }

            route('/games');
        },
        [allPlatforms, handleClearAll, handleFilterChange]
    );
    const handleHeaderCatalogFilter = useCallback(
        (preset?: CatalogFilterPreset) => {
            handleClearAll();
            if (preset) {
                handleFilterChange(preset.category, preset.value);
            }
            const path = currentPathRef.current;
            const onCatalog =
                path === '/games' ||
                path === '/game' ||
                path === '/catalog' ||
                path === '/catalogo';
            if (!onCatalog) {
                route('/games');
            }
            if (preset) {
                window.setTimeout(() => {
                    document
                        .getElementById('catalog-content')
                        ?.scrollIntoView({ behavior: 'smooth' });
                }, onCatalog ? 50 : 180);
            } else if (onCatalog) {
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }
        },
        [handleClearAll, handleFilterChange]
    );
    const handleHomeSelectGenre = useCallback(
        (genre: string) => {
            handleHeaderCatalogFilter({
                category: 'genre',
                value: genre,
            });
        },
        [handleHeaderCatalogFilter]
    );
    const handleHeaderSearch = useCallback(
        (query: string) => {
            handleClearAll();
            handleSearchChange(query);
            const path = currentPathRef.current;
            const onCatalog =
                path === '/games' ||
                path === '/game' ||
                path === '/catalog' ||
                path === '/catalogo';
            if (!onCatalog) {
                route('/games');
            }
            window.setTimeout(() => {
                document
                    .getElementById('catalog-content')
                    ?.scrollIntoView({ behavior: 'smooth' });
            }, onCatalog ? 50 : 180);
        },
        [handleClearAll, handleSearchChange]
    );

    const notFoundElement = useMemo(
        () => <NotFoundPage games={games} onGameClick={handleOpenModal} />,
        [games, handleOpenModal]
    );

    const catalogPageProps = useMemo(() => ({
        games,
        filteredGames,
        allGenres,
        allPlatforms,
        allStores,
        allOrigins,
        searchTerm: filterState.searchTerm,
        onSearchChange: handleSearchChange,
        activeFilters: filterState.activeFilters,
        onFilterChange: handleFilterChange,
        onClearCategory: handleClearCategory,
        onClearAllFilters: handleClearAll,
        onGameClick: handleOpenModal,
        jamGames,
        minYear,
        maxYear,
        yearRange: filterState.yearRange,
        onYearRangeChange: handleYearRangeChange,
        isLoading: loading,
        isRefreshing,
        onRefresh: handleRefreshCatalog,
    }), [
        games,
        filteredGames,
        allGenres,
        allPlatforms,
        allStores,
        allOrigins,
        filterState.searchTerm,
        filterState.activeFilters,
        filterState.yearRange,
        handleSearchChange,
        handleFilterChange,
        handleClearCategory,
        handleClearAll,
        handleOpenModal,
        jamGames,
        minYear,
        maxYear,
        handleYearRangeChange,
        loading,
        isRefreshing,
        handleRefreshCatalog,
    ]);

    // Error display is now inline inside the layout — no more early returns that block Header/Footer.

    return (
        <SpacetimeDBProvider>
            <ToastProvider>
            <FireflyProvider currentPath={currentPath}>
                <AppShell>
                    {/* Deep Layers & Backoffice Runtime Config */}
                    <SiteConfigRuntime />

                    <SiteMaintenanceGate currentPath={currentPath} games={allGames}>
                        <a href="#main-content" className="skip-link">Saltar al contenido principal</a>

                        {/* Main Content Layers */}
                        <div className="relative flex flex-col min-h-screen">
                            <Header
                                currentPath={currentPath}
                                games={games}
                                jamGames={jamGames}
                                onSelectCatalogFilter={handleHeaderCatalogFilter}
                                onSearch={handleHeaderSearch}
                                onEnsureJamData={loadJamCatalogData}
                            />
                            <main id="main-content" className="flex-grow app-content pb-12" tabIndex={-1}>
                                <SiteAnnouncementBanner />
                                <GatedActiveJamsBanner />
                                {error ? (
                                    <div className="text-center text-secondary text-2xl p-10">{error}</div>
                                ) : (
                                <Suspense fallback={<LoadingSpinner />}>
                                    <Router onChange={handleRouteChange}>
                                        <Redirect path="/admin/login" to="/" />
                                        <HomePage
                                            path="/"
                                            games={games}
                                            jamGames={jamGames}
                                            jamSettings={jamSettings}
                                            isLoading={loading}
                                            onGameClick={handleOpenModal}
                                            onSelectCategoryPreset={handleHomeCategoryPreset}
                                            onSelectGenre={handleHomeSelectGenre}
                                            onEnsureJamData={loadJamCatalogData}
                                        />
                                        <HomePage
                                            path="/industria-2026"
                                            autoOpenWrap2026
                                            games={games}
                                            jamGames={jamGames}
                                            jamSettings={jamSettings}
                                            isLoading={loading}
                                            onGameClick={handleOpenModal}
                                            onSelectCategoryPreset={handleHomeCategoryPreset}
                                            onSelectGenre={handleHomeSelectGenre}
                                            onEnsureJamData={loadJamCatalogData}
                                        />
                                        <Redirect path="/2026" to="/industria-2026" />
                                        <SectionRoute
                                            path="/games"
                                            sectionKey={SITE_SECTIONS.CATALOG}
                                            sectionLabel="Catálogo"
                                            allowBeforeConfigLoaded
                                            maintenanceOnDisabled
                                            notFound={notFoundElement}
                                            render={() => <CatalogPage {...catalogPageProps} />}
                                        />
                                        <Redirect path="/game" to="/games" />
                                        <Redirect path="/catalog" to="/games" />
                                        <Redirect path="/catalogo" to="/games" />
                                        <SectionRoute
                                            path="/jams"
                                            sectionKey={SITE_SECTIONS.JAMS}
                                            sectionLabel="Game Jams"
                                            allowBeforeConfigLoaded
                                            notFound={notFoundElement}
                                            render={(routeProps) => <JamListPage {...routeProps} games={jamGames} settings={jamSettings} onGameClick={handleOpenModal} />}
                                        />
                                        <SectionRoute
                                            path="/jams/studio"
                                            sectionKey={SITE_SECTIONS.JAMS}
                                            sectionLabel="Estudio de Game Jams"
                                            allowBeforeConfigLoaded
                                            notFound={notFoundElement}
                                            render={(routeProps) => <JamStudioPage {...routeProps} />}
                                        />
                                        <SectionRoute
                                            path="/jams/new"
                                            sectionKey={SITE_SECTIONS.JAMS}
                                            sectionLabel="Nueva Game Jam"
                                            allowBeforeConfigLoaded
                                            notFound={notFoundElement}
                                            render={(routeProps) => <JamEditorPage {...routeProps} jamGames={jamGames} jamSettings={jamSettings} />}
                                        />
                                        <Redirect path="/game-jams" to="/jams" />
                                        <Redirect path="/game-jams/" to="/jams" />
                                        <Redirect path="/jams/" to="/jams" />
                                        <SectionRoute
                                            path="/jam/:jamName/:edition/edit"
                                            sectionKey={SITE_SECTIONS.JAMS}
                                            sectionLabel="Editar Game Jam"
                                            allowBeforeConfigLoaded
                                            notFound={notFoundElement}
                                            render={(routeProps) => <JamEditorPage {...routeProps} jamGames={jamGames} jamSettings={jamSettings} />}
                                        />
                                        <SectionRoute
                                            path="/jam/:jamName/edit"
                                            sectionKey={SITE_SECTIONS.JAMS}
                                            sectionLabel="Editar Game Jam"
                                            allowBeforeConfigLoaded
                                            notFound={notFoundElement}
                                            render={(routeProps) => <JamEditorPage {...routeProps} jamGames={jamGames} jamSettings={jamSettings} />}
                                        />
                                        <SectionRoute
                                            path="/jam/:jamName/:edition"
                                            sectionKey={SITE_SECTIONS.JAMS}
                                            sectionLabel="Game Jams"
                                            allowBeforeConfigLoaded
                                            notFound={notFoundElement}
                                            render={(routeProps) => <JamDetailPage {...routeProps} games={jamGames} onGameClick={handleOpenModal} />}
                                        />
                                        <SectionRoute
                                            path="/jam/:jamName"
                                            sectionKey={SITE_SECTIONS.JAMS}
                                            sectionLabel="Game Jams"
                                            allowBeforeConfigLoaded
                                            notFound={notFoundElement}
                                            render={(routeProps) => <JamDetailPage {...routeProps} games={jamGames} onGameClick={handleOpenModal} />}
                                        />
                                        <SectionRoute
                                            path="/docs"
                                            sectionKey={SITE_SECTIONS.DOCS}
                                            sectionLabel="Recursos"
                                            allowBeforeConfigLoaded
                                            notFound={notFoundElement}
                                            render={(routeProps) => <DocsListPage {...routeProps} />}
                                        />
                                        <SectionRoute
                                            path="/docs/:docSlug"
                                            sectionKey={SITE_SECTIONS.DOCS}
                                            sectionLabel="Recursos"
                                            allowBeforeConfigLoaded
                                            notFound={notFoundElement}
                                            render={(routeProps) => <DocDetailPage {...routeProps} />}
                                        />
                                        <Redirect path="/recursos" to="/docs" />
                                        <Redirect path="/docs/" to="/docs" />
                                        <SectionRoute
                                            path="/blog"
                                            sectionKey={SITE_SECTIONS.BLOG}
                                            sectionLabel="Blog"
                                            notFound={notFoundElement}
                                            render={(routeProps) => <BlogListPage {...routeProps} />}
                                        />
                                        <Redirect path="/blog/" to="/blog" />
                                        <SectionRoute
                                            path="/blog/new"
                                            sectionKey={SITE_SECTIONS.BLOG}
                                            sectionLabel="Blog"
                                            notFound={notFoundElement}
                                            render={(routeProps) => <BlogEditorPage {...routeProps} />}
                                        />
                                        <SectionRoute
                                            path="/blog/edit/:blogSlug"
                                            sectionKey={SITE_SECTIONS.BLOG}
                                            sectionLabel="Blog"
                                            notFound={notFoundElement}
                                            render={(routeProps) => <BlogEditorPage {...routeProps} />}
                                        />
                                        <SectionRoute
                                            path="/blog/:blogSlug"
                                            sectionKey={SITE_SECTIONS.BLOG}
                                            sectionLabel="Blog"
                                            notFound={notFoundElement}
                                            render={(routeProps) => <BlogDetailPage {...routeProps} />}
                                        />
                                        <SectionRoute
                                            path="/streams"
                                            sectionKey={SITE_SECTIONS.STREAMS}
                                            sectionLabel="Streams"
                                            notFound={notFoundElement}
                                            render={(routeProps) => (
                                                <StreamsPage {...routeProps} games={allGames} onGameClick={handleOpenModal} />
                                            )}
                                        />
                                        <Redirect path="/streams/" to="/streams" />
                                        <SectionRoute
                                            path="/streams/:streamSlug"
                                            sectionKey={SITE_SECTIONS.STREAMS}
                                            sectionLabel="Streams"
                                            notFound={notFoundElement}
                                            render={(routeProps) => (
                                                <StreamsPage {...routeProps} games={allGames} onGameClick={handleOpenModal} />
                                            )}
                                        />
                                        <SectionRoute
                                            path="/calendar"
                                            sectionKey={SITE_SECTIONS.CALENDAR}
                                            sectionLabel="Calendario"
                                            allowBeforeConfigLoaded
                                            notFound={notFoundElement}
                                            render={(routeProps) => <CalendarPage {...routeProps} games={games} onNavigateToCatalog={navigateToHome} onEventClick={handleOpenModal} />}
                                        />
                                        <SectionRoute
                                            path="/charts"
                                            sectionKey={SITE_SECTIONS.CHARTS}
                                            sectionLabel="Métricas"
                                            allowBeforeConfigLoaded
                                            notFound={notFoundElement}
                                            render={(routeProps) => (
                                                <ChartsPage
                                                    {...routeProps}
                                                    games={allGames}
                                                    jamGames={jamGames}
                                                    jamSettings={jamSettings}
                                                    onNavigateToCatalog={navigateToHome}
                                                    onGameClick={handleOpenModal}
                                                />
                                            )}
                                        />
                                        <SectionRoute
                                            path="/game/:gameSlug/edit"
                                            sectionKey={SITE_SECTIONS.GAME_DETAIL}
                                            sectionLabel="Editar Juego"
                                            allowBeforeConfigLoaded
                                            notFound={notFoundElement}
                                            render={(routeProps) => <GameEditPage {...routeProps} games={allGames} />}
                                        />
                                        <SectionRoute
                                            path="/games/:gameSlug/edit"
                                            sectionKey={SITE_SECTIONS.GAME_DETAIL}
                                            sectionLabel="Editar Juego"
                                            allowBeforeConfigLoaded
                                            notFound={notFoundElement}
                                            render={(routeProps) => <GameEditPage {...routeProps} games={allGames} />}
                                        />
                                        <SectionRoute
                                            path="/game/:gameSlug"
                                            sectionKey={SITE_SECTIONS.GAME_DETAIL}
                                            sectionLabel="Detalle de Juego"
                                            allowBeforeConfigLoaded
                                            notFound={notFoundElement}
                                            render={(routeProps) => <GameDetailPage {...routeProps} games={allGames} />}
                                        />
                                        <SectionRoute
                                            path="/games/:gameSlug"
                                            sectionKey={SITE_SECTIONS.GAME_DETAIL}
                                            sectionLabel="Detalle de Juego"
                                            allowBeforeConfigLoaded
                                            notFound={notFoundElement}
                                            render={(routeProps) => <GameDetailPage {...routeProps} games={allGames} />}
                                        />
                                        <SectionRoute
                                            path="/developer/:devSlug"
                                            sectionKey={SITE_SECTIONS.DEVELOPER}
                                            sectionLabel="Desarrolladores"
                                            allowBeforeConfigLoaded
                                            notFound={notFoundElement}
                                            render={(routeProps) => <DeveloperPage {...routeProps} games={games} jamGames={jamGames} onGameClick={handleOpenModal} />}
                                        />
                                        <SectionRoute
                                            path="/add-game"
                                            sectionKey={SITE_SECTIONS.ADD_GAME}
                                            sectionLabel="Enviar Juego"
                                            allowBeforeConfigLoaded
                                            notFound={notFoundElement}
                                            render={(routeProps) => <AddGamePage {...routeProps} onAddNewGame={() => { }} onNavigateToCatalog={navigateToHome} />}
                                        />
                                        <SectionRoute
                                            path="/add-game/"
                                            sectionKey={SITE_SECTIONS.ADD_GAME}
                                            sectionLabel="Enviar Juego"
                                            allowBeforeConfigLoaded
                                            notFound={notFoundElement}
                                            render={(routeProps) => <AddGamePage {...routeProps} onAddNewGame={() => { }} onNavigateToCatalog={navigateToHome} />}
                                        />
                                        <SectionRoute
                                            path="/about"
                                            sectionKey={SITE_SECTIONS.ABOUT}
                                            sectionLabel="Créditos"
                                            allowBeforeConfigLoaded
                                            notFound={notFoundElement}
                                            render={(routeProps) => <AboutPage {...routeProps} onNavigateToCatalog={navigateToHome} />}
                                        />
                                        <SectionRoute
                                            path="/credits"
                                            sectionKey={SITE_SECTIONS.ABOUT}
                                            sectionLabel="Créditos"
                                            allowBeforeConfigLoaded
                                            notFound={notFoundElement}
                                            render={(routeProps) => <AboutPage {...routeProps} onNavigateToCatalog={navigateToHome} />}
                                        />
                                        <SectionRoute
                                            path="/profile"
                                            sectionKey={SITE_SECTIONS.PROFILE}
                                            sectionLabel="Perfil"
                                            allowBeforeConfigLoaded
                                            notFound={notFoundElement}
                                            render={(routeProps) => <ProfilePage {...routeProps} games={allGames} />}
                                        />
                                        <MagicLootClaimPage path="/claim/:token" />
                                        <MagicLootClaimPage path="/loot/:token" />
                                        <AuthCallbackPage path="/auth/callback" />
                                        <AuthSilentCallbackPage path="/auth/silent-callback" />
                                        <NotFoundPage default games={games} onGameClick={handleOpenModal} />
                                    </Router>
                                </Suspense>
                                )}
                            </main>
                        </div>

                        <Footer />

                        <ScrollToTop />
                        {selectedGame && (
                            <div className="relative z-[100]">
                                <Suspense fallback={null}>
                                    <Modal game={selectedGame} onClose={handleCloseModal} />
                                </Suspense>
                            </div>
                        )}
                        {SdbDebugOverlay && (
                            <Suspense fallback={null}>
                                <SdbDebugOverlay />
                            </Suspense>
                        )}
                    </SiteMaintenanceGate>
                </AppShell>
            </FireflyProvider>
            </ToastProvider>
        </SpacetimeDBProvider>
    );
};

export default App;