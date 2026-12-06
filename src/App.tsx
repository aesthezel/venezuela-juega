import { useState, useMemo, useEffect, useCallback, useRef } from 'preact/hooks';
import { lazy, Suspense } from 'preact/compat';
import type { ComponentChildren } from 'preact';
import { Router, route, type RoutableProps } from 'preact-router';
import { Game } from '@/types';
import { useMetadata, useCatalogFilters } from '@/hooks';
import { FireflyProvider } from '@/common/hooks/FireflyContext';
import { Header, Modal, LoadingSpinner, Footer, ScrollToTop } from '@/components';
import { SiteAnnouncementBanner, SiteConfigRuntime } from '@/common/components/layout/SiteConfigBanner';
import { SiteMaintenanceGate } from '@/common/components/layout/SiteMaintenanceGate';
import CatalogPage from '@/pages/CatalogPage';
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'));
import Redirect from '@/pages/Redirect';

// Heavy pages — code-split and loaded only when their route is visited
const GameDetailPage = lazy(() => import('@/pages/GameDetailPage'));
const ChartsPage = lazy(() => import('@/pages/ChartsPage'));
const CalendarPage = lazy(() => import('@/pages/CalendarPage'));
const GameJamsPage = lazy(() => import('@/pages/GameJamsPage'));
const AddGamePage = lazy(() => import('@/pages/AddGamePage'));
const AboutPage = lazy(() => import('@/pages/AboutPage'));
const DeveloperPage = lazy(() => import('@/pages/DeveloperPage'));
const JamListPage = lazy(() => import('@/pages/JamListPage'));
const JamDetailPage = lazy(() => import('@/pages/JamDetailPage'));
const DocsListPage = lazy(() => import('@/pages/DocsListPage'));
const DocDetailPage = lazy(() => import('@/pages/DocDetailPage'));
const BlogListPage = lazy(() => import('@/pages/BlogListPage'));
const BlogDetailPage = lazy(() => import('@/pages/BlogDetailPage'));
const BlogEditorPage = lazy(() => import('@/pages/BlogEditorPage'));
const AuthCallbackPage = lazy(() => import('@/pages/AuthCallbackPage'));
const AuthSilentCallbackPage = lazy(() => import('@/pages/AuthSilentCallbackPage'));
const ProfilePage = lazy(() => import('@/pages/ProfilePage'));
const StreamsPage = lazy(() => import('@/pages/StreamsPage'));

import { SpacetimeDBProvider } from '@/spacetimedb/SpacetimeDBProvider';
import { SITE_FEATURE_FLAGS, useSiteConfig } from '@/spacetimedb/useSiteConfig';
import SdbDebugOverlay from '@/spacetimedb/debug/SdbDebugOverlay';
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

interface FeatureRouteProps extends RoutableProps {
    featureKey: string;
    defaultEnabled?: boolean;
    allowBeforeConfigLoaded?: boolean;
    fallback: ComponentChildren;
    render: (routeProps: RoutableProps) => ComponentChildren;
}

const FeatureRoute = ({
    featureKey,
    defaultEnabled = true,
    allowBeforeConfigLoaded = false,
    fallback,
    render,
    ...routeProps
}: FeatureRouteProps) => {
    const { isFeatureEnabled, isSiteConfigLoaded } = useSiteConfig();
    const enabled =
        (!isSiteConfigLoaded && allowBeforeConfigLoaded) ||
        isFeatureEnabled(featureKey, defaultEnabled);
    return enabled ? <>{render(routeProps)}</> : <>{fallback}</>;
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
        if (typeof ric === 'function') {
            ric(() => loadJamCatalogData(), { timeout: 3000 });
        } else {
            setTimeout(() => loadJamCatalogData(), 1000);
        }
    }, []);

    const games = gamesSignal.value;
    const jamGames = jamGamesSignal.value;
    const jamSettings = jamSettingsSignal.value;
    const loading = catalogLoadingSignal.value;
    const error = catalogErrorSignal.value;
    const isRefreshing = isRefreshingSignal.value;
    const allGames = allGamesSignal.value;

    useMetadata(currentPath, games);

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
                if (prev.startsWith('/jam/')) {
                    sessionStorage.setItem('game_return_to', prev);
                } else if (prev.startsWith('/jams') || prev.startsWith('/game-jams')) {
                    sessionStorage.setItem('game_return_to', '/jams');
                } else if (prev === '/' || prev.startsWith('/game') || prev.startsWith('/games')) {
                    sessionStorage.setItem('game_return_to', '/');
                } else if (prev) {
                    sessionStorage.setItem('game_return_to', prev);
                }
            }
        }
        setCurrentPath(url);
        window.scrollTo(0, 0);
    }, []);

    const handleOpenModal = useCallback((game: Game) => setSelectedGame(game), []);
    const handleCloseModal = useCallback(() => setSelectedGame(null), []);
    const navigateToCatalog = useCallback(() => route('/'), []);
    const handleRefreshCatalog = useCallback(() => refreshAllCatalog(true), []);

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
                            />
                            <main id="main-content" className="flex-grow app-content pb-24" tabIndex={-1}>
                                <SiteAnnouncementBanner />
                                <ActiveJamsBanner />
                                {error ? (
                                    <div className="text-center text-secondary text-2xl p-10">{error}</div>
                                ) : (
                                <Suspense fallback={<LoadingSpinner />}>
                                    <Router onChange={handleRouteChange}>
                                        <Redirect path="/admin/login" to="/" />
                                        <CatalogPage path="/" {...catalogPageProps} />
                                        <CatalogPage path="/game" {...catalogPageProps} />
                                        <CatalogPage path="/games" {...catalogPageProps} />
                                        <JamListPage path="/jams" games={jamGames} settings={jamSettings} onGameClick={handleOpenModal} />
                                        <Redirect path="/game-jams" to="/jams" />
                                        <Redirect path="/game-jams/" to="/jams" />
                                        <Redirect path="/jams/" to="/jams" />
                                        <JamDetailPage path="/jam/:jamName" games={jamGames} onGameClick={handleOpenModal} />
                                        <JamDetailPage path="/jam/:jamName/:edition" games={jamGames} onGameClick={handleOpenModal} />
                                        <DocsListPage path="/docs" />
                                        <DocDetailPage path="/docs/:docSlug" />
                                        <Redirect path="/recursos" to="/docs" />
                                        <Redirect path="/docs/" to="/docs" />
                                        <FeatureRoute
                                            path="/blog"
                                            featureKey={SITE_FEATURE_FLAGS.BLOG}
                                            fallback={<NotFoundPage games={games} onGameClick={handleOpenModal} />}
                                            render={(routeProps) => <BlogListPage {...routeProps} />}
                                        />
                                        <Redirect path="/blog/" to="/blog" />
                                        <FeatureRoute
                                            path="/blog/new"
                                            featureKey={SITE_FEATURE_FLAGS.BLOG}
                                            fallback={<NotFoundPage games={games} onGameClick={handleOpenModal} />}
                                            render={(routeProps) => <BlogEditorPage {...routeProps} />}
                                        />
                                        <FeatureRoute
                                            path="/blog/edit/:blogSlug"
                                            featureKey={SITE_FEATURE_FLAGS.BLOG}
                                            fallback={<NotFoundPage games={games} onGameClick={handleOpenModal} />}
                                            render={(routeProps) => <BlogEditorPage {...routeProps} />}
                                        />
                                        <FeatureRoute
                                            path="/blog/:blogSlug"
                                            featureKey={SITE_FEATURE_FLAGS.BLOG}
                                            fallback={<NotFoundPage games={games} onGameClick={handleOpenModal} />}
                                            render={(routeProps) => <BlogDetailPage {...routeProps} />}
                                        />
                                        <FeatureRoute
                                            path="/streams"
                                            featureKey={SITE_FEATURE_FLAGS.STREAMS}
                                            allowBeforeConfigLoaded
                                            fallback={<NotFoundPage games={games} onGameClick={handleOpenModal} />}
                                            render={(routeProps) => (
                                                <StreamsPage {...routeProps} games={allGames} onGameClick={handleOpenModal} />
                                            )}
                                        />
                                        <Redirect path="/streams/" to="/streams" />
                                        <FeatureRoute
                                            path="/streams/:streamSlug"
                                            featureKey={SITE_FEATURE_FLAGS.STREAMS}
                                            allowBeforeConfigLoaded
                                            fallback={<NotFoundPage games={games} onGameClick={handleOpenModal} />}
                                            render={(routeProps) => (
                                                <StreamsPage {...routeProps} games={allGames} onGameClick={handleOpenModal} />
                                            )}
                                        />
                                        <CalendarPage path="/calendar" games={games} onNavigateToCatalog={navigateToCatalog} onEventClick={handleOpenModal} />
                                        <ChartsPage path="/charts" games={allGames} onNavigateToCatalog={navigateToCatalog} onGameClick={handleOpenModal} />
                                        <GameDetailPage path="/game/:gameSlug" games={allGames} />
                                        <GameDetailPage path="/games/:gameSlug" games={allGames} />
                                        <DeveloperPage path="/developer/:devSlug" games={games} jamGames={jamGames} onGameClick={handleOpenModal} />
                                        <AddGamePage path="/add-game" onAddNewGame={() => { }} onNavigateToCatalog={navigateToCatalog} />
                                        <AddGamePage path="/add-game/" onAddNewGame={() => { }} onNavigateToCatalog={navigateToCatalog} />
                                        <AboutPage path="/about" onNavigateToCatalog={navigateToCatalog} />
                                        <AboutPage path="/credits" onNavigateToCatalog={navigateToCatalog} />
                                        <ProfilePage path="/profile" games={allGames} />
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
                                <Modal game={selectedGame} onClose={handleCloseModal} />
                            </div>
                        )}
                        <SdbDebugOverlay />
                    </SiteMaintenanceGate>
                </AppShell>
            </FireflyProvider>
        </SpacetimeDBProvider>
    );
};

export default App;