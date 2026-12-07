import { useEffect, useMemo, useState } from 'preact/hooks';
import { route } from 'preact-router';
import {
    Highlights,
    GameCounter,
    SearchBar,
    FilterPanel,
    GameGrid,
    GameList,
    ViewModeToggle,
    PageLayout,
} from '@/components';
import { CatalogPageProps, ViewMode } from '@/types';
import { SITE_SECTIONS, useSiteConfig } from '@/spacetimedb/useSiteConfig';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faFilter, faGamepad, faPlus, faTags, faTimes, faUsers } from '@fortawesome/free-solid-svg-icons';

const CatalogPage = ({
    games,
    filteredGames,
    allGenres,
    allPlatforms,
    allStores,
    searchTerm,
    onSearchChange,
    activeFilters,
    onFilterChange,
    onClearCategory,
    onClearAllFilters,
    onGameClick,
    minYear,
    maxYear,
    yearRange,
    onYearRangeChange,
    isLoading,
}: CatalogPageProps) => {
    const [viewMode, setViewMode] = useState<ViewMode>('grid');
    const [alpha, setAlpha] = useState<string | null>(null);
    // Avoid rendering both the desktop filter panel and the mobile dialog at
    // once: duplicating ~120 filter rows delayed first paint on mobile.
    const [isDesktopViewport, setIsDesktopViewport] = useState(() =>
        typeof window !== 'undefined' ? window.matchMedia('(min-width: 1024px)').matches : true
    );
    const [isFilterOpen, setIsFilterOpen] = useState(false);
    // Defer mounting the heavy below-the-fold catalog (~1,000+ DOM nodes) by 1 animation frame
    // so navigating to "/games" paints the header immediately without a synchronous freeze.
    const [catalogReady, setCatalogReady] = useState(false);

    const { getSectionState, isSiteConfigLoaded } = useSiteConfig();
    const addGameEnabled =
        isSiteConfigLoaded && getSectionState(SITE_SECTIONS.ADD_GAME).status === 'enabled';

    useEffect(() => {
        const raf = window.requestAnimationFrame(() => setCatalogReady(true));
        return () => window.cancelAnimationFrame(raf);
    }, []);

    useEffect(() => {
        if (typeof window === 'undefined') return;
        const query = window.matchMedia('(min-width: 1024px)');
        const onChange = (event: MediaQueryListEvent) => setIsDesktopViewport(event.matches);
        query.addEventListener('change', onChange);
        return () => query.removeEventListener('change', onChange);
    }, []);

    const activeFilterCount = useMemo(() => {
        let count = 0;
        Object.values(activeFilters || {}).forEach((arr) => (count += arr?.length || 0));
        if (yearRange && (yearRange.min !== minYear || yearRange.max !== maxYear)) count++;
        return count;
    }, [activeFilters, yearRange, minYear, maxYear]);

    const hasActiveFilters = activeFilterCount > 0;

    const uniqueDevsCount = useMemo(
        () => new Set(games.flatMap((g) => g.developers || []).filter(Boolean)).size,
        [games]
    );

    useEffect(() => {
        const saved =
            typeof window !== 'undefined'
                ? (localStorage.getItem('catalog:viewMode') as ViewMode | null)
                : null;
        if (saved === 'grid' || saved === 'list') setViewMode(saved);
    }, []);

    useEffect(() => {
        if (typeof window !== 'undefined') localStorage.setItem('catalog:viewMode', viewMode);
    }, [viewMode]);

    const alphaFilteredGames = useMemo(() => {
        if (!alpha) return filteredGames;
        const normalizeFirstChar = (title: string) => {
            const trimmed = (title || '').trim();
            if (!trimmed) return '';
            const first = trimmed[0].normalize('NFD').replace(/[\u0300-\u036f]/g, '');
            return first.toUpperCase();
        };
        return filteredGames.filter((g) => {
            const character = normalizeFirstChar(g.title);
            const isLetter = /^[A-Z]$/.test(character);
            if (alpha === '#') return !isLetter;
            return character === alpha;
        });
    }, [filteredGames, alpha]);

    return (
        <PageLayout
            id="catalog-content"
            backButton={{ onClick: () => route('/'), label: 'Volver al inicio' }}
            className="relative z-10"
        >
            {/* Compact Standalone Catalog Header */}
            <header className="mb-8">
                <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                    <div className="max-w-3xl">
                        <h1 className="text-4xl md:text-5xl font-black text-white leading-[1.1] mb-3">
                            Catálogo de{' '}
                            <span className="bg-gradient-to-r from-accent-teal via-brand-blue to-brand-gold bg-clip-text text-transparent">
                                Videojuegos
                            </span>
                        </h1>
                        <p className="text-base-content/70 text-sm md:text-base leading-relaxed">
                            Explora, filtra y descubre títulos creados por estudios y desarrolladores venezolanos.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-base-200/70 border border-white/10 text-xs font-bold text-white">
                            <FontAwesomeIcon icon={faGamepad} className="text-accent-teal" aria-hidden="true" />
                            <span>{games.length} juegos</span>
                        </div>
                        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-base-200/70 border border-white/10 text-xs font-bold text-white">
                            <FontAwesomeIcon icon={faTags} className="text-primary" aria-hidden="true" />
                            <span>{allGenres.length} géneros</span>
                        </div>
                        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-base-200/70 border border-white/10 text-xs font-bold text-white">
                            <FontAwesomeIcon icon={faUsers} className="text-brand-gold" aria-hidden="true" />
                            <span>{uniqueDevsCount} estudios</span>
                        </div>
                        {addGameEnabled && (
                            <button
                                type="button"
                                onClick={() => route('/add-game')}
                                className="min-h-[38px] px-4 py-2 rounded-xl bg-accent-teal hover:bg-accent-teal-dark text-surface-950 hover:text-white text-xs font-black inline-flex items-center gap-2 transition-colors cursor-pointer"
                            >
                                <FontAwesomeIcon icon={faPlus} className="text-[11px]" aria-hidden="true" />
                                <span>Añadir un juego</span>
                            </button>
                        )}
                    </div>
                </div>
            </header>

            {catalogReady && (
                <>
                    <div className="sticky top-0 z-30 bg-base-100/80 backdrop-blur-md py-4 -mx-4 px-4 border-y border-surface-700 mb-8 shadow-2xl transition-all duration-300 will-change-transform">
                        <div className="container mx-auto">
                            <div className="flex gap-2 md:gap-4 items-center justify-between">
                                <div className="flex-1 relative group">
                                    <div className="absolute -inset-0.5 bg-gradient-to-r from-accent-teal-dark to-accent-mauve-deep rounded-lg blur opacity-20 group-hover:opacity-40 transition duration-500"></div>
                                    <div className="relative">
                                        <SearchBar searchTerm={searchTerm} onSearchChange={onSearchChange} games={games} />
                                    </div>
                                </div>

                                <div className="flex items-center gap-2 md:gap-3 flex-shrink-0">
                                    <button
                                        onClick={() => {
                                            setIsFilterOpen(true);
                                            (document.getElementById('mobile_filter_modal') as HTMLDialogElement)?.showModal();
                                        }}
                                        className="lg:hidden btn btn-square btn-neutral border-surface-700 shadow-lg relative w-12 h-12"
                                        title="Filtros"
                                        aria-label="Abrir filtros del catálogo"
                                    >
                                        <FontAwesomeIcon icon={faFilter} />
                                        {activeFilterCount > 0 && (
                                            <span className="badge badge-primary badge-xs absolute -top-1 -right-1 animate-pulse border-none w-4 h-4 p-0">
                                                {activeFilterCount}
                                            </span>
                                        )}
                                    </button>

                                    <div className="hidden md:block">
                                        <GameCounter
                                            filteredCount={alpha ? alphaFilteredGames.length : filteredGames.length}
                                            totalCount={games.length}
                                        />
                                    </div>

                                    <ViewModeToggle mode={viewMode} onChange={setViewMode} />
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="mb-12 space-y-12">
                        {isLoading ? (
                            <div className="flex gap-4 overflow-hidden py-4">
                                {[1, 2, 3, 4].map((i) => (
                                    <div key={i} className="skeleton h-[350px] w-80 shrink-0 opacity-50"></div>
                                ))}
                            </div>
                        ) : (
                            <Highlights games={games} onGameClick={onGameClick} />
                        )}
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 relative">
                        {isDesktopViewport && (
                            <aside className="hidden lg:block lg:col-span-3">
                                <div className="card bg-base-200/50 shadow-xl border border-surface-700 p-6 sticky top-24 transition-all z-10 will-change-transform">
                                    {isLoading ? (
                                        <div className="space-y-6">
                                            <div className="skeleton h-8 w-1/2 opacity-70"></div>
                                            <div className="space-y-3">
                                                <div className="skeleton h-4 w-full opacity-50"></div>
                                                <div className="skeleton h-4 w-5/6 opacity-50"></div>
                                                <div className="skeleton h-4 w-4/6 opacity-50"></div>
                                            </div>
                                            <div className="space-y-3">
                                                <div className="skeleton h-4 w-full opacity-50"></div>
                                                <div className="skeleton h-4 w-3/4 opacity-50"></div>
                                            </div>
                                            <div className="skeleton h-10 w-full mt-6 opacity-70"></div>
                                            <div className="skeleton h-10 w-full opacity-70"></div>
                                        </div>
                                    ) : (
                                        <FilterPanel
                                            genres={allGenres}
                                            platforms={allPlatforms}
                                            stores={allStores}
                                            activeFilters={activeFilters}
                                            onFilterChange={onFilterChange}
                                            onClearCategory={onClearCategory}
                                            onClearAll={onClearAllFilters}
                                            clearAllEnabled={hasActiveFilters}
                                            minYear={minYear}
                                            maxYear={maxYear}
                                            yearRange={yearRange}
                                            onYearRangeChange={onYearRangeChange}
                                            alpha={alpha}
                                            onAlphaChange={setAlpha}
                                        />
                                    )}
                                </div>
                            </aside>
                        )}

                        {!isDesktopViewport && (
                            <dialog
                                id="mobile_filter_modal"
                                className="modal modal-bottom lg:hidden"
                                aria-labelledby="mobile-filter-title"
                                onClose={() => setIsFilterOpen(false)}
                            >
                                <div className="modal-box p-0 max-h-[85vh] flex flex-col bg-base-100 border border-surface-700 rounded-t-3xl shadow-2xl">
                                    <div className="p-6 pb-4 flex items-center justify-between border-b border-surface-700 bg-base-100 sticky top-0 z-10">
                                        <h2
                                            id="mobile-filter-title"
                                            className="text-xl font-bold text-base-content flex items-center gap-2"
                                        >
                                            <FontAwesomeIcon icon={faFilter} className="text-primary" />
                                            Filtros
                                        </h2>
                                        <form method="dialog">
                                            <button className="btn btn-circle btn-ghost btn-sm w-12 h-12" aria-label="Cerrar filtros">
                                                <FontAwesomeIcon icon={faTimes} size="lg" />
                                            </button>
                                        </form>
                                    </div>
                                    <div className="flex-1 p-6 overflow-y-auto custom-scrollbar">
                                        {isFilterOpen && (
                                            <FilterPanel
                                                genres={allGenres}
                                                platforms={allPlatforms}
                                                stores={allStores}
                                                activeFilters={activeFilters}
                                                onFilterChange={onFilterChange}
                                                onClearCategory={onClearCategory}
                                                onClearAll={onClearAllFilters}
                                                clearAllEnabled={hasActiveFilters}
                                                minYear={minYear}
                                                maxYear={maxYear}
                                                yearRange={yearRange}
                                                onYearRangeChange={onYearRangeChange}
                                                alpha={alpha}
                                                onAlphaChange={setAlpha}
                                            />
                                        )}
                                    </div>
                                    <div className="p-6 pt-4 border-t border-surface-700 bg-base-100 sticky bottom-0">
                                        <form method="dialog">
                                            <button className="btn btn-primary w-full shadow-lg shadow-primary/50">
                                                Ver {alphaFilteredGames.length} juegos
                                            </button>
                                        </form>
                                    </div>
                                </div>
                                <form method="dialog" className="modal-backdrop backdrop-blur-sm bg-base-300/80">
                                    <button aria-label="Cerrar filtros">Cerrar</button>
                                </form>
                            </dialog>
                        )}

                        <section className="lg:col-span-9 min-h-[50vh]">
                            {isLoading ? (
                                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
                                    {[1, 2, 3, 4, 5, 6].map((i) => (
                                        <div key={i} className="flex flex-col gap-4 mb-4">
                                            <div className="skeleton h-48 w-full opacity-70"></div>
                                            <div className="skeleton h-6 w-3/4 opacity-50"></div>
                                            <div className="skeleton h-4 w-1/2 opacity-50"></div>
                                            <div className="skeleton h-4 w-full opacity-50"></div>
                                            <div className="skeleton h-4 w-5/6 opacity-50"></div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <>
                                    <div className="lg:hidden mb-6 flex justify-between items-center text-sm bg-base-200/50 p-3 rounded-lg border border-surface-700">
                                        <span className="text-base-content/70 font-medium">
                                            {alphaFilteredGames.length} juegos encontrados
                                        </span>
                                        {activeFilterCount > 0 && (
                                            <span className="badge badge-primary font-bold">
                                                {activeFilterCount} filtros activos
                                            </span>
                                        )}
                                    </div>

                                    {viewMode === 'grid' ? (
                                        <GameGrid games={alphaFilteredGames} onGameClick={onGameClick} />
                                    ) : (
                                        <GameList games={alphaFilteredGames} onGameClick={onGameClick} />
                                    )}
                                </>
                            )}
                        </section>
                    </div>
                </>
            )}
        </PageLayout>
    );
};

export default CatalogPage;
