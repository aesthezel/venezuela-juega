import { lazy, Suspense } from 'preact/compat';
import { useCallback, useEffect, useMemo } from 'preact/hooks';
import { route, type RoutableProps } from 'preact-router';
import type { Game } from '@/types';
import type { CategoryPreset } from '@/features/catalog/components/hero';
import { getActiveJams } from '@/features/jam/registry';
import { SITE_SECTIONS, useSiteConfig } from '@/spacetimedb/useSiteConfig';
import { trackNav } from '@/utils/analytics';
import { prefetchHomeDynamicSections } from '@/utils/routePrefetch';
import HomeAboutBand from '@/features/home/components/HomeAboutBand';
import HomeCategoriesSection from '@/features/home/components/HomeCategoriesSection';
import HomeCommunityBanner from '@/features/home/components/HomeCommunityBanner';
import HomeHero from '@/features/home/components/HomeHero';
import HomeMetricsSection from '@/features/home/components/HomeMetricsSection';
import HomeReleaseCalendarSection from '@/features/home/components/HomeReleaseCalendarSection';
import HomeSpotlightBanner from '@/features/home/components/HomeSpotlightBanner';

const HomeLiveStreamsSection = lazy(
    () => import('@/features/home/components/HomeLiveStreamsSection')
);
const HomeBlogSection = lazy(
    () => import('@/features/home/components/HomeBlogSection')
);

const HomeCategoriesSkeleton = () => (
    <section aria-label="Cargando categorías" className="space-y-6">
        <div className="flex items-end justify-between gap-4">
            <div className="space-y-2">
                <div className="skeleton h-3 w-28 opacity-40" />
                <div className="skeleton h-8 w-56 opacity-45" />
            </div>
            <div className="skeleton h-11 w-40 rounded-vj-sm opacity-40" />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
            {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="skeleton h-36 rounded-vj border border-vj-border-soft opacity-40" />
            ))}
        </div>
    </section>
);

const HomeBlogSkeleton = () => (
    <section aria-label="Cargando artículos del blog" className="space-y-5">
        <div className="flex items-center justify-between">
            <div className="skeleton h-8 w-56 opacity-45" />
            <div className="skeleton h-11 w-36 rounded-vj-sm opacity-40" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-4 flex flex-col gap-4">
                <div className="skeleton h-48 rounded-vj opacity-45" />
                <div className="skeleton h-48 rounded-vj opacity-45" />
            </div>
            <div className="lg:col-span-4 space-y-4">
                <div className="skeleton h-28 rounded-vj-sm opacity-40" />
                <div className="skeleton h-28 rounded-vj-sm opacity-40" />
                <div className="skeleton h-28 rounded-vj-sm opacity-40" />
            </div>
            <div className="lg:col-span-4">
                <div className="skeleton h-full min-h-[360px] rounded-vj opacity-45" />
            </div>
        </div>
    </section>
);

const HomeMetricsSkeleton = () => (
    <section aria-label="Cargando métricas" className="space-y-6">
        <div className="flex items-end justify-between gap-4">
            <div className="space-y-2">
                <div className="skeleton h-3 w-32 opacity-40" />
                <div className="skeleton h-8 w-52 opacity-45" />
            </div>
            <div className="skeleton h-11 w-44 rounded-vj-sm opacity-40" />
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            {[1, 2, 3, 4].map((i) => (
                <div key={i} className="skeleton h-28 rounded-vj border border-vj-border-soft opacity-40" />
            ))}
        </div>
    </section>
);

const HomeAboutBandSkeleton = () => (
    <section aria-label="Cargando información de Venezuela Juega">
        <div className="skeleton h-32 w-full rounded-vj border border-vj-border-soft opacity-40" />
    </section>
);

export interface HomePageProps extends RoutableProps {
    games: Game[];
    jamGames: Game[];
    isLoading?: boolean;
    onGameClick: (game: Game) => void;
    onSelectCategoryPreset: (preset: CategoryPreset) => void;
    onSelectGenre: (genre: string) => void;
}

const HomePage = ({
    games,
    jamGames,
    isLoading = false,
    onGameClick,
    onSelectCategoryPreset,
    onSelectGenre,
}: HomePageProps) => {
    const { getSectionState, isSiteConfigLoaded } = useSiteConfig();

    const isConfigLoading = !isSiteConfigLoaded;

    const catalogEnabled =
        isSiteConfigLoaded && getSectionState(SITE_SECTIONS.CATALOG).status === 'enabled';
    const gameDetailEnabled =
        isSiteConfigLoaded && getSectionState(SITE_SECTIONS.GAME_DETAIL).status === 'enabled';
    const jamsEnabled =
        isSiteConfigLoaded && getSectionState(SITE_SECTIONS.JAMS).status === 'enabled';
    const calendarEnabled =
        isSiteConfigLoaded && getSectionState(SITE_SECTIONS.CALENDAR).status === 'enabled';
    const chartsEnabled =
        isSiteConfigLoaded && getSectionState(SITE_SECTIONS.CHARTS).status === 'enabled';
    const docsEnabled =
        isSiteConfigLoaded && getSectionState(SITE_SECTIONS.DOCS).status === 'enabled';
    const aboutEnabled =
        isSiteConfigLoaded && getSectionState(SITE_SECTIONS.ABOUT).status === 'enabled';
    const addGameEnabled =
        isSiteConfigLoaded && getSectionState(SITE_SECTIONS.ADD_GAME).status === 'enabled';
    const blogEnabled =
        isSiteConfigLoaded && getSectionState(SITE_SECTIONS.BLOG).status === 'enabled';
    const streamsEnabled =
        isSiteConfigLoaded && getSectionState(SITE_SECTIONS.STREAMS).status === 'enabled';

    // Warm up HomePage's lazy dynamic section chunks in parallel with SpacetimeDB boot
    // so they don't wait sequentially behind `isSiteConfigLoaded` to begin downloading.
    useEffect(() => {
        if (!isSiteConfigLoaded) {
            prefetchHomeDynamicSections({ blog: true, streams: true });
            return;
        }
        prefetchHomeDynamicSections({ blog: blogEnabled, streams: streamsEnabled });
    }, [isSiteConfigLoaded, blogEnabled, streamsEnabled]);

    const activeJams = useMemo(
        () =>
            getActiveJams().filter((j) =>
                ['active', 'open', 'upcoming', 'voting'].includes(j.status)
            ),
        []
    );

    const handleNavigate = useCallback((path: string) => {
        trackNav(path, 'home_hub');
        route(path);
    }, []);

    return (
        <div className="w-full min-h-screen" data-testid="home-hub-page">
            <HomeHero
                games={games}
                jamGames={jamGames}
                activeJams={activeJams}
                isConfigLoading={isConfigLoading}
                catalogEnabled={catalogEnabled}
                gameDetailEnabled={gameDetailEnabled}
                jamsEnabled={jamsEnabled}
                calendarEnabled={calendarEnabled}
                blogEnabled={blogEnabled}
                docsEnabled={docsEnabled}
                streamsEnabled={streamsEnabled}
                chartsEnabled={chartsEnabled}
                addGameEnabled={addGameEnabled}
                isLoading={isLoading}
                onGameClick={onGameClick}
                onNavigate={handleNavigate}
            />

            <div className="container mx-auto px-4 sm:px-6 py-10 md:py-14 space-y-14 md:space-y-16">
                {streamsEnabled && (
                    <Suspense fallback={null}>
                        <HomeLiveStreamsSection games={games} onNavigate={handleNavigate} />
                    </Suspense>
                )}

                {isConfigLoading ? (
                    <HomeCategoriesSkeleton />
                ) : (
                    (catalogEnabled || jamsEnabled) && (
                        <HomeCategoriesSection
                            games={games}
                            jamGames={jamGames}
                            catalogEnabled={catalogEnabled}
                            jamsEnabled={jamsEnabled}
                            isLoading={isLoading}
                            onSelectCategoryPreset={onSelectCategoryPreset}
                            onSelectGenre={onSelectGenre}
                            onNavigate={handleNavigate}
                        />
                    )
                )}

                {!isConfigLoading && calendarEnabled && (
                    <HomeReleaseCalendarSection
                        games={games}
                        catalogEnabled={catalogEnabled}
                        gameDetailEnabled={gameDetailEnabled}
                        onGameClick={onGameClick}
                        onNavigate={handleNavigate}
                    />
                )}

                {!isConfigLoading && jamsEnabled && (
                    <HomeSpotlightBanner
                        jamGames={jamGames}
                        activeJams={activeJams}
                        onNavigate={handleNavigate}
                    />
                )}

                {!isConfigLoading && <HomeCommunityBanner onNavigate={handleNavigate} />}

                {isConfigLoading ? (
                    <HomeBlogSkeleton />
                ) : (
                    blogEnabled && (
                        <Suspense fallback={<HomeBlogSkeleton />}>
                            <HomeBlogSection
                                games={games}
                                activeJams={activeJams}
                                catalogEnabled={catalogEnabled}
                                gameDetailEnabled={gameDetailEnabled}
                                jamsEnabled={jamsEnabled}
                                docsEnabled={docsEnabled}
                                aboutEnabled={aboutEnabled}
                                addGameEnabled={addGameEnabled}
                                onNavigate={handleNavigate}
                            />
                        </Suspense>
                    )
                )}

                {isConfigLoading ? (
                    <HomeMetricsSkeleton />
                ) : (
                    chartsEnabled && (
                        <HomeMetricsSection
                            games={games}
                            jamGames={jamGames}
                            isLoading={isLoading}
                            onNavigate={handleNavigate}
                        />
                    )
                )}

                {isConfigLoading ? (
                    <HomeAboutBandSkeleton />
                ) : (
                    <HomeAboutBand
                        aboutEnabled={aboutEnabled}
                        addGameEnabled={addGameEnabled}
                        onNavigate={handleNavigate}
                    />
                )}
            </div>
        </div>
    );
};

export default HomePage;
