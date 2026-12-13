import { useEffect, useMemo, useState } from 'preact/hooks';
import { route } from 'preact-router';
import {
    Highlights,
    SearchBar,
    FilterPanel,
    GameGrid,
    GameList,
    PageLayout,
} from '@/components';
import { CatalogPageProps, ViewMode } from '@/types';
import { SITE_SECTIONS, useSiteConfig } from '@/spacetimedb/useSiteConfig';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faFilter, faGamepad, faGrip, faList, faPlus, faTags, faTimes, faUsers } from '@fortawesome/free-solid-svg-icons';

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
            <section className="mb-8" aria-labelledby="catalog-title">
                <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                    <div className="max-w-3xl">
                        <h1
                            id="catalog-title"
                            className="text-[length:var(--vj-text-display)] font-black text-vj-text leading-[1.08] mb-3 text-balance"
                        >
                            Catálogo de{' '}
                            <span className="text-vj-yellow">
                                Videojuegos
                            </span>
                        </h1>
                        <p className="text-vj-text-soft text-sm md:text-base leading-relaxed">
                            Explora, filtra y descubre títulos creados por estudios y desarrolladores venezolanos.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                        <div className="inline-flex items-center gap-2 px-3.5 min-h-[36px] rounded-vj-sm bg-vj-surface border border-vj-border/70 text-xs font-bold text-vj-text">
                            <FontAwesomeIcon icon={faGamepad} className="text-vj-cyan" aria-hidden="true" />
                            <span>{games.length} juegos</span>
                        </div>
                        <div className="inline-flex items-center gap-2 px-3.5 min-h-[36px] rounded-vj-sm bg-vj-surface border border-vj-border/70 text-xs font-bold text-vj-text">
                            <FontAwesomeIcon icon={faTags} className="text-vj-lime" aria-hidden="true" />
                            <span>{allGenres.length} géneros</span>
                        </div>
                        <div className="inline-flex items-center gap-2 px-3.5 min-h-[36px] rounded-vj-sm bg-vj-surface border border-vj-border/70 text-xs font-bold text-vj-text">
                            <FontAwesomeIcon icon={faUsers} className="text-vj-yellow" aria-hidden="true" />
                            <span>{uniqueDevsCount} estudios</span>
                        </div>
                        {addGameEnabled && (
                            <button
                                type="button"
                                onClick={() => route('/add-game')}
                                className="min-h-[44px] px-5 py-2 rounded-vj-sm bg-vj-yellow hover:bg-vj-yellow/90 text-vj-ink text-xs font-black uppercase tracking-wider inline-flex items-center gap-2 transition-colors cursor-pointer"
                            >
                                <FontAwesomeIcon icon={faPlus} className="text-xs" aria-hidden="true" />
                                <span>Añadir un juego</span>
                            </button>
                        )}
                    </div>
                </div>
            </section>

            {catalogReady && (
                <>
                    <div className="sticky top-0 z-30 bg-vj-bg/95 backdrop-blur-md py-4 -mx-4 px-4 border-y border-vj-border/70 mb-8 shadow-2xl transition-all duration-300 will-change-transform">
                        <div className="container mx-auto">
                            <div className="flex gap-2 md:gap-4 items-center justify-between">
                                <div className="flex-1 relative">
                                    <SearchBar searchTerm={searchTerm} onSearchChange={onSearchChange} games={games} />
                                </div>

                                <div className="flex items-center gap-2 md:gap-3 flex-shrink-0">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setIsFilterOpen(true);
                                            (document.getElementById('mobile_filter_modal') as HTMLDialogElement)?.showModal?.();
                                        }}
                                        aria-expanded={isFilterOpen}
                                        aria-controls="mobile_filter_modal"
                                        className="lg:hidden relative w-11 h-11 rounded-vj-sm bg-vj-surface-2 hover:border-vj-cyan border border-vj-border text-vj-text flex items-center justify-center shadow-lg transition-colors cursor-pointer"
                                        title="Filtros"
                                        aria-label="Abrir filtros del catálogo"
                                    >
                                        <FontAwesomeIcon icon={faFilter} aria-hidden="true" />
                                        {activeFilterCount > 0 && (
                                            <span className="absolute -top-1.5 -right-1.5 rounded-vj-sm bg-vj-yellow text-vj-ink text-xs font-black min-w-[20px] h-5 px-1 inline-flex items-center justify-center">
                                                {activeFilterCount}
                                            </span>
                                        )}
                                    </button>

                                    {games.length > 0 && (
                                        <div className="hidden md:flex items-center px-3.5 min-h-[44px] rounded-vj-sm bg-vj-surface-2 border border-vj-border/70 text-xs font-bold text-vj-cyan whitespace-nowrap">
                                            {(alpha ? alphaFilteredGames.length : filteredGames.length) === games.length
                                                ? `${games.length} juegos`
                                                : `${alpha ? alphaFilteredGames.length : filteredGames.length} de ${games.length} juegos`}
                                        </div>
                                    )}

                                    <div
                                        className="inline-flex items-center gap-1"
                                        role="group"
                                        aria-label="Cambiar modo de vista"
                                    >
                                        <button
                                            type="button"
                                            onClick={() => setViewMode('grid')}
                                            className={`w-11 h-11 rounded-vj-sm border flex items-center justify-center transition-colors cursor-pointer ${
                                                viewMode === 'grid'
                                                    ? 'bg-vj-yellow text-vj-ink border-vj-yellow font-black'
                                                    : 'bg-vj-surface-2 text-vj-text-soft border-vj-border hover:border-vj-cyan hover:text-vj-text'
                                            }`}
                                            aria-pressed={viewMode === 'grid'}
                                            aria-label="Ver en cuadrícula"
                                            title="Ver en cuadrícula"
                                        >
                                            <FontAwesomeIcon icon={faGrip} className="h-4 w-4" aria-hidden="true" />
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => setViewMode('list')}
                                            className={`w-11 h-11 rounded-vj-sm border flex items-center justify-center transition-colors cursor-pointer ${
                                                viewMode === 'list'
                                                    ? 'bg-vj-yellow text-vj-ink border-vj-yellow font-black'
                                                    : 'bg-vj-surface-2 text-vj-text-soft border-vj-border hover:border-vj-cyan hover:text-vj-text'
                                            }`}
                                            aria-pressed={viewMode === 'list'}
                                            aria-label="Ver en lista"
                                            title="Ver en lista"
                                        >
                                            <FontAwesomeIcon icon={faList} className="h-4 w-4" aria-hidden="true" />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="mb-12 space-y-12">
                        {isLoading ? (
                            <div className="flex gap-4 overflow-hidden py-4">
                                {[1, 2, 3, 4].map((i) => (
                                    <div key={i} className="skeleton rounded-vj bg-vj-surface-2/80 h-60 w-80 shrink-0"></div>
                                ))}
                            </div>
                        ) : (
                            <Highlights games={games} onGameClick={onGameClick} />
                        )}
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 relative">
                        {isDesktopViewport && (
                            <aside className="hidden lg:block lg:col-span-3">
                                <div className="bg-vj-surface border border-vj-border/60 rounded-vj shadow-xl p-5 sticky top-24 transition-all z-10 will-change-transform">
                                    {isLoading ? (
                                        <div className="space-y-6">
                                            <div className="skeleton rounded-vj-sm bg-vj-surface-2 h-8 w-1/2"></div>
                                            <div className="space-y-3">
                                                <div className="skeleton rounded-vj-sm bg-vj-surface-2 h-4 w-full"></div>
                                                <div className="skeleton rounded-vj-sm bg-vj-surface-2 h-4 w-5/6"></div>
                                                <div className="skeleton rounded-vj-sm bg-vj-surface-2 h-4 w-4/6"></div>
                                            </div>
                                            <div className="space-y-3">
                                                <div className="skeleton rounded-vj-sm bg-vj-surface-2 h-4 w-full"></div>
                                                <div className="skeleton rounded-vj-sm bg-vj-surface-2 h-4 w-3/4"></div>
                                            </div>
                                            <div className="skeleton rounded-vj-sm bg-vj-surface-2 h-11 w-full mt-6"></div>
                                            <div className="skeleton rounded-vj-sm bg-vj-surface-2 h-11 w-full"></div>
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
                                aria-modal="true"
                                aria-labelledby="mobile-filter-title"
                                onClose={() => setIsFilterOpen(false)}
                            >
                                <div className="modal-box p-0 max-h-[85vh] flex flex-col bg-vj-bg border border-vj-border rounded-t-vj shadow-2xl">
                                    <div className="p-6 pb-4 flex items-center justify-between border-b border-vj-border bg-vj-bg sticky top-0 z-10">
                                        <h2
                                            id="mobile-filter-title"
                                            className="text-xl font-black text-vj-text flex items-center gap-2"
                                        >
                                            <FontAwesomeIcon icon={faFilter} className="text-vj-cyan" aria-hidden="true" />
                                            Filtros
                                        </h2>
                                        <form method="dialog">
                                            <button
                                                type="submit"
                                                className="w-11 h-11 rounded-vj-sm border border-vj-border bg-vj-surface-2 text-vj-text hover:border-vj-yellow flex items-center justify-center transition-colors cursor-pointer"
                                                aria-label="Cerrar filtros"
                                            >
                                                <FontAwesomeIcon icon={faTimes} size="lg" aria-hidden="true" />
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
                                    <div className="p-6 pt-4 border-t border-vj-border bg-vj-bg sticky bottom-0">
                                        <form method="dialog">
                                            <button
                                                type="submit"
                                                className="min-h-[44px] w-full rounded-vj-sm bg-vj-yellow hover:bg-vj-yellow/90 text-vj-ink font-black text-xs uppercase tracking-wider shadow-lg transition-colors cursor-pointer"
                                            >
                                                Ver {alphaFilteredGames.length} juegos
                                            </button>
                                        </form>
                                    </div>
                                </div>
                                <form method="dialog" className="modal-backdrop backdrop-blur-sm bg-vj-bg-deep/80">
                                    <button type="submit" aria-label="Cerrar filtros">Cerrar</button>
                                </form>
                            </dialog>
                        )}

                        <section
                            className="lg:col-span-9 min-h-[50vh]"
                            aria-labelledby="catalog-results-title"
                        >
                            <h2 id="catalog-results-title" className="sr-only">
                                Resultados del catálogo
                            </h2>
                            {isLoading ? (
                                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
                                    {[1, 2, 3, 4, 5, 6].map((i) => (
                                        <div key={i} className="flex flex-col gap-4 mb-4">
                                            <div className="skeleton rounded-vj bg-vj-surface-2 h-48 w-full"></div>
                                            <div className="skeleton rounded-vj-sm bg-vj-surface-2 h-6 w-3/4"></div>
                                            <div className="skeleton rounded-vj-sm bg-vj-surface-2 h-4 w-1/2"></div>
                                            <div className="skeleton rounded-vj-sm bg-vj-surface-2 h-4 w-full"></div>
                                            <div className="skeleton rounded-vj-sm bg-vj-surface-2 h-4 w-5/6"></div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <>
                                    <div className="lg:hidden mb-6 flex justify-between items-center text-sm bg-vj-surface p-3.5 rounded-vj border border-vj-border/60">
                                        <span className="text-vj-text-soft font-medium">
                                            {alphaFilteredGames.length} juegos encontrados
                                        </span>
                                        {activeFilterCount > 0 && (
                                            <span className="rounded-vj-sm bg-vj-yellow text-vj-ink text-xs font-black px-2.5 py-1">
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
