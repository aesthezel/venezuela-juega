import { useEffect, useMemo, useState } from 'preact/hooks';
import { ChartsPageProps } from '@/types';
import { PageLayout } from '@/components';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faChartLine,
    faCodeBranch,
    faFilter,
    faFire,
    faLayerGroup,
    faRotateLeft,
    faStore,
    faUsers,
} from '@fortawesome/free-solid-svg-icons';
import {
    buildJamKeySet,
    countByYear,
    DatasetScope,
    filterGamesByControls,
    getGameKey,
    QuickFilter,
} from '@/features/charts/analytics';
import { readVjChartPalette, type VjChartPalette } from '@/features/charts/echartsSetup';
import { ChartDataTable, type ChartTableSeries } from '@/features/charts/components/ChartCard';
import { ChartsStats } from '@/features/charts/components/ChartsHeroStats';
import { RealtimeCommunitySection } from '@/features/charts/components/RealtimeCommunitySection';
import { EvolutionAndStatusSection } from '@/features/charts/components/EvolutionAndStatusSection';
import { TechAndGenresSection } from '@/features/charts/components/TechAndGenresSection';
import { DistributionAndHealthSection } from '@/features/charts/components/DistributionAndHealthSection';
import { TalentAndJamsSection } from '@/features/charts/components/TalentAndJamsSection';

export { countByYear, readVjChartPalette, ChartDataTable, ChartsStats };
export type { VjChartPalette, ChartTableSeries };

type AnalyticsChapter =
    | 'all'
    | 'community'
    | 'evolution'
    | 'tech'
    | 'distribution'
    | 'talent';

const ChapterHeader = ({
    id,
    title,
    description,
    meta,
}: {
    id: string;
    title: string;
    description: string;
    meta?: string;
}) => (
    <div className="flex flex-wrap items-end justify-between gap-3 mb-5 pb-3 border-b border-vj-border/50">
        <div>
            <h2
                id={id}
                className="text-[length:var(--vj-text-h3)] font-semibold text-vj-text tracking-tight"
            >
                {title}
            </h2>
            <p className="text-sm text-vj-text-soft mt-1 max-w-3xl">{description}</p>
        </div>
        {meta && (
            <span className="text-xs font-mono font-medium text-vj-muted bg-vj-surface border border-vj-hairline rounded-md px-2.5 py-1 tabular-nums">
                {meta}
            </span>
        )}
    </div>
);

const ChartsPage = ({
    games,
    jamGames,
    jamSettings = [],
    onNavigateToCatalog,
    onGameClick,
}: ChartsPageProps) => {
    const [scope, setScope] = useState<DatasetScope>('all');
    const [quickFilter, setQuickFilter] = useState<QuickFilter>('all');
    const [chapter, setChapter] = useState<AnalyticsChapter>('all');
    const [palette, setPalette] = useState<VjChartPalette>(() => readVjChartPalette());

    useEffect(() => {
        setPalette(readVjChartPalette());
    }, []);

    const jamKeySet = useMemo(() => buildJamKeySet(games, jamGames), [games, jamGames]);

    const scopeCounts = useMemo(() => {
        let jams = 0;
        for (const g of games) {
            if (jamKeySet.has(getGameKey(g))) jams += 1;
        }
        return {
            all: games.length,
            catalog: games.length - jams,
            jams,
        };
    }, [games, jamKeySet]);

    const filteredGames = useMemo(
        () => filterGamesByControls(games, jamKeySet, scope, quickFilter),
        [games, jamKeySet, scope, quickFilter]
    );

    const hasActiveFilter = scope !== 'all' || quickFilter !== 'all';

    const resetFilters = () => {
        setScope('all');
        setQuickFilter('all');
    };

    const chapters: { id: AnalyticsChapter; label: string; icon: typeof faLayerGroup }[] = [
        { id: 'all', label: 'Vista completa', icon: faLayerGroup },
        { id: 'community', label: 'Comunidad en vivo', icon: faFire },
        { id: 'evolution', label: 'Evolución y estados', icon: faChartLine },
        { id: 'tech', label: 'Motores y géneros', icon: faCodeBranch },
        { id: 'distribution', label: 'Tiendas e idiomas', icon: faStore },
        { id: 'talent', label: 'Estudios y jams', icon: faUsers },
    ];

    const showSection = (target: Exclude<AnalyticsChapter, 'all'>) =>
        chapter === 'all' || chapter === target;

    return (
        <PageLayout backButton={{ onClick: onNavigateToCatalog }} className="relative z-10">
            {/* Page Header */}
            <section className="mb-8" aria-labelledby="charts-title">
                <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 mb-6">
                    <div className="max-w-3xl">
                        <h1
                            id="charts-title"
                            className="text-[length:var(--vj-text-display)] font-semibold text-vj-text leading-[1.08] tracking-tight mb-3 text-balance"
                        >
                            Observatorio de métricas y estadísticas
                        </h1>
                        <p className="text-vj-text-soft text-base md:text-lg leading-relaxed">
                            Radiografía interactiva del ecosistema de videojuegos hechos en Venezuela: evolución histórica, motores, cruces técnicos, tiendas, idiomas, estudios y actividad en tiempo real.
                        </p>
                    </div>
                    <div className="flex items-center gap-2 text-xs font-mono text-vj-text-soft bg-vj-surface border border-vj-hairline rounded-vj-sm px-3.5 py-2.5 self-start lg:self-end tabular-nums">
                        <FontAwesomeIcon
                            icon={faFilter}
                            className="text-vj-muted"
                            aria-hidden="true"
                        />
                        <span>
                            Analizando{' '}
                            <strong className="text-vj-text">
                                {filteredGames.length.toLocaleString('es-VE')}
                            </strong>{' '}
                            de {games.length.toLocaleString('es-VE')} juegos
                        </span>
                        {hasActiveFilter && (
                            <button
                                type="button"
                                onClick={resetFilters}
                                className="ml-2 inline-flex items-center gap-1 text-vj-yellow hover:text-vj-text transition-colors"
                            >
                                <FontAwesomeIcon icon={faRotateLeft} aria-hidden="true" />
                                <span>Restablecer</span>
                            </button>
                        )}
                    </div>
                </div>

                {/* Interactive Filter & Chapter Control Bar */}
                <div className="bg-vj-surface border border-vj-border/60 rounded-vj p-4 mb-8 shadow-lg space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                        {/* Scope Switcher */}
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold tracking-[0.01em] text-vj-muted mr-1">
                                Alcance
                            </span>
                            <div
                                className="inline-flex flex-wrap rounded-vj-sm bg-vj-bg-deep/80 border border-vj-border p-1 gap-1"
                                role="group"
                                aria-label="Alcance del conjunto de datos"
                            >
                                {(
                                    [
                                        { id: 'all', label: 'Todo el archivo', count: scopeCounts.all },
                                        {
                                            id: 'catalog',
                                            label: 'Catálogo principal',
                                            count: scopeCounts.catalog,
                                        },
                                        { id: 'jams', label: 'Game Jams', count: scopeCounts.jams },
                                    ] as { id: DatasetScope; label: string; count: number }[]
                                ).map((opt) => (
                                    <button
                                        key={opt.id}
                                        type="button"
                                        onClick={() => setScope(opt.id)}
                                        aria-pressed={scope === opt.id}
                                        className={`min-h-[36px] px-3 py-1.5 rounded-vj-sm text-xs font-bold transition-colors inline-flex items-center gap-1.5 tabular-nums ${
                                            scope === opt.id
                                                ? 'bg-vj-yellow text-vj-ink'
                                                : 'text-vj-text-soft hover:text-vj-text hover:bg-vj-surface-2/60'
                                        }`}
                                    >
                                        <span>{opt.label}</span>
                                        <span
                                            className={`px-1.5 py-0.5 rounded-vj-sm text-xs ${
                                                scope === opt.id
                                                    ? 'bg-vj-ink/15 text-vj-ink'
                                                    : 'bg-vj-surface text-vj-cyan'
                                            }`}
                                        >
                                            {opt.count}
                                        </span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Quick Slice */}
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold tracking-[0.01em] text-vj-muted mr-1">
                                Corte
                            </span>
                            <div
                                className="inline-flex flex-wrap gap-1.5"
                                role="group"
                                aria-label="Filtro rápido de videojuegos"
                            >
                                {(
                                    [
                                        { id: 'all', label: 'Sin corte' },
                                        { id: 'released', label: 'Lanzados' },
                                        { id: 'in_dev', label: 'En desarrollo / Demo' },
                                        { id: 'recent_5y', label: 'Últimos 5 años' },
                                    ] as { id: QuickFilter; label: string }[]
                                ).map((opt) => (
                                    <button
                                        key={opt.id}
                                        type="button"
                                        onClick={() => setQuickFilter(opt.id)}
                                        aria-pressed={quickFilter === opt.id}
                                        className={`min-h-[36px] px-3 py-1.5 rounded-vj-sm text-xs font-bold border transition-colors ${
                                            quickFilter === opt.id
                                                ? 'bg-vj-cyan/15 border-vj-cyan text-vj-cyan'
                                                : 'bg-vj-bg-deep/50 border-vj-border text-vj-text-soft hover:text-vj-text hover:border-vj-muted'
                                        }`}
                                    >
                                        {opt.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Chapter Tabs */}
                    <div className="pt-3 border-t border-vj-border/50 flex items-center gap-2 overflow-x-auto scrollbar-hide">
                        <div
                            className="inline-flex items-center gap-1.5"
                            role="tablist"
                            aria-label="Secciones analíticas"
                        >
                            {chapters.map((tab) => {
                                const isSelected = chapter === tab.id;
                                return (
                                    <button
                                        key={tab.id}
                                        type="button"
                                        role="tab"
                                        aria-selected={isSelected}
                                        onClick={() => setChapter(tab.id)}
                                        className={`min-h-[40px] px-3.5 py-2 rounded-vj-sm text-xs sm:text-sm font-bold whitespace-nowrap transition-colors inline-flex items-center gap-2 border ${
                                            isSelected
                                                ? 'bg-vj-surface-2 border-vj-yellow text-vj-text'
                                                : 'bg-transparent border-transparent text-vj-text-soft hover:text-vj-text hover:bg-vj-surface-2/50'
                                        }`}
                                    >
                                        <FontAwesomeIcon
                                            icon={tab.icon}
                                            className={
                                                isSelected ? 'text-vj-yellow' : 'text-vj-muted'
                                            }
                                            aria-hidden="true"
                                        />
                                        <span>{tab.label}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>

                {/* Enriched KPI Strip */}
                <ChartsStats games={filteredGames} jamGames={jamGames} />
            </section>

            {/* Empty Filter Fallback */}
            {filteredGames.length === 0 ? (
                <div className="bg-vj-surface border border-vj-border/60 rounded-vj p-10 text-center">
                    <h2 className="text-xl font-semibold text-vj-text mb-2">
                        Sin resultados para esta combinación de filtros
                    </h2>
                    <p className="text-vj-text-soft text-sm max-w-md mx-auto mb-6">
                        Prueba cambiando el alcance o eliminando el corte activo para volver a explorar las estadísticas completas.
                    </p>
                    <button type="button" onClick={resetFilters} className="vj-btn-primary">
                        <FontAwesomeIcon icon={faRotateLeft} aria-hidden="true" />
                        <span>Restablecer filtros</span>
                    </button>
                </div>
            ) : (
                <div className="space-y-14">
                    {/* Chapter 1: Live Community */}
                    {showSection('community') && (
                        <section aria-labelledby="chapter-community">
                            <ChapterHeader
                                id="chapter-community"
                                title="Comunidad en tiempo real"
                                description="Interacciones en vivo de los visitantes del portal: ranking por visitas, me gusta y mapa de afinidad."
                                meta="SpacetimeDB Live"
                            />
                            <RealtimeCommunitySection
                                games={filteredGames}
                                palette={palette}
                                onSelectGame={onGameClick}
                            />
                        </section>
                    )}

                    {/* Chapter 2: Evolution & Lifecycle */}
                    {showSection('evolution') && (
                        <section aria-labelledby="chapter-evolution">
                            <ChapterHeader
                                id="chapter-evolution"
                                title="Evolución histórica y ciclo de vida"
                                description="Ritmo anual de producción, crecimiento acumulado del archivo, estados actuales y madurez según el origen de cada proyecto."
                                meta={`${filteredGames.length} títulos`}
                            />
                            <EvolutionAndStatusSection
                                games={filteredGames}
                                jamKeySet={jamKeySet}
                                palette={palette}
                            />
                        </section>
                    )}

                    {/* Chapter 3: Technology, Engines & Genres */}
                    {showSection('tech') && (
                        <section aria-labelledby="chapter-tech">
                            <ChapterHeader
                                id="chapter-tech"
                                title="Tecnología, plataformas y géneros"
                                description="Desglose de motores gráficos, plataformas destino, mapa proporcional de géneros y cruce técnico Motor × Plataforma."
                            />
                            <TechAndGenresSection games={filteredGames} palette={palette} />
                        </section>
                    )}

                    {/* Chapter 4: Commercial Distribution, Languages & Health */}
                    {showSection('distribution') && (
                        <section aria-labelledby="chapter-distribution">
                            <ChapterHeader
                                id="chapter-distribution"
                                title="Distribución, idiomas y calidad del archivo"
                                description="Tiendas digitales, alcance internacional por idiomas, completitud multimedia y modelo de publicación."
                            />
                            <DistributionAndHealthSection
                                games={filteredGames}
                                palette={palette}
                            />
                        </section>
                    )}

                    {/* Chapter 5: Talent, Teams & Game Jams */}
                    {showSection('talent') && (
                        <section aria-labelledby="chapter-talent">
                            <ChapterHeader
                                id="chapter-talent"
                                title="Talento venezolano, equipos y Game Jams"
                                description="Creadores y estudios con mayor trayectoria, dinámica de tamaño de equipos y producción regional por sedes de Game Jams."
                            />
                            <TalentAndJamsSection
                                games={filteredGames}
                                jamKeySet={jamKeySet}
                                jamSettings={jamSettings}
                                palette={palette}
                            />
                        </section>
                    )}
                </div>
            )}
        </PageLayout>
    );
};

export default ChartsPage;
