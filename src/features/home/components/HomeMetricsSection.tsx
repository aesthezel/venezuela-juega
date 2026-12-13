import { memo } from 'preact/compat';
import { useMemo } from 'preact/hooks';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faArrowRight,
    faChartBar,
    faDesktop,
    faLayerGroup,
} from '@fortawesome/free-solid-svg-icons';
import type { Game } from '@/types';
import { computeHomeMetrics } from '../homeData';

/** Cantidad máxima de plataformas mostradas en el panel "Plataformas principales" (ej. 3, 5, 10). */
export const TOP_PLATFORMS_LIMIT = 5;

interface HomeMetricsSectionProps {
    games: Game[];
    jamGames: Game[];
    isLoading?: boolean;
    /** Límite opcional para sobrescribir TOP_PLATFORMS_LIMIT dinámicamente. */
    topPlatformsLimit?: number;
    onNavigate: (path: string) => void;
}

export const HomeMetricsSection = memo(({
    games,
    jamGames,
    isLoading = false,
    topPlatformsLimit = TOP_PLATFORMS_LIMIT,
    onNavigate,
}: HomeMetricsSectionProps) => {
    const resolvedTopPlatformsLimit = Math.max(1, Math.floor(topPlatformsLimit));
    const metrics = useMemo(
        () => computeHomeMetrics(games, jamGames, resolvedTopPlatformsLimit),
        [games, jamGames, resolvedTopPlatformsLimit]
    );

    const kpis = [
        {
            label: 'Juegos registrados',
            value: metrics.totalGames,
            hint: 'Catálogo + Game Jams',
            tone: 'text-vj-yellow',
        },
        {
            label: 'Catálogo general',
            value: metrics.catalogGames,
            hint: `${metrics.jamGamesCount} creados en Jams`,
            tone: 'text-vj-cyan',
        },
        {
            label: 'Estudios y devs',
            value: metrics.uniqueDevelopers,
            hint: 'Equipos y creadores',
            tone: 'text-vj-lime',
        },
        {
            label: 'Años documentados',
            value: `${metrics.yearsOfHistory}+`,
            hint: 'Archivo histórico',
            tone: 'text-vj-magenta',
        },
    ];

    const { released, demo, inDevelopment, other } = metrics.statusSummary;
    const catalogTotalForBar = Math.max(1, released + demo + inDevelopment + other);
    const releasedBarPct = (released / catalogTotalForBar) * 100;
    const demoBarPct = (demo / catalogTotalForBar) * 100;
    const devBarPct = (inDevelopment / catalogTotalForBar) * 100;
    const otherBarPct = (other / catalogTotalForBar) * 100;

    return (
        <section
            aria-labelledby="home-metrics-heading"
            data-testid="home-metrics-section"
            className="space-y-5"
        >
            <div className="flex flex-wrap items-center justify-between gap-4">
                <h2
                    id="home-metrics-heading"
                    className="text-[length:var(--vj-text-h2)] font-black text-vj-text tracking-tight text-balance"
                >
                    Evolución de la industria
                </h2>

                <button
                    type="button"
                    onClick={() => onNavigate('/charts')}
                    className="min-h-[44px] px-4 py-2 rounded-vj-sm bg-vj-bg-deep/30 hover:bg-vj-surface-2 border border-vj-border hover:border-vj-yellow text-xs font-bold text-vj-text flex items-center gap-2 transition-colors cursor-pointer group"
                >
                    <FontAwesomeIcon
                        icon={faChartBar}
                        className="text-vj-yellow"
                        aria-hidden="true"
                    />
                    <span>Ver métricas completas</span>
                    <FontAwesomeIcon
                        icon={faArrowRight}
                        className="text-xs text-vj-yellow group-hover:translate-x-0.5 transition-transform"
                        aria-hidden="true"
                    />
                </button>
            </div>

            {/* 4 KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {kpis.map((kpi) => (
                    <div
                        key={kpi.label}
                        className="rounded-vj border border-vj-border-soft bg-vj-surface p-4 sm:p-5 flex flex-col justify-between gap-2.5"
                    >
                        <p className={`text-[length:var(--vj-text-kpi)] font-black tracking-tighter leading-none tabular-nums ${kpi.tone}`}>
                            {isLoading && metrics.totalGames === 0 ? '…' : kpi.value}
                        </p>
                        <div>
                            <span className="block text-xs font-black uppercase tracking-[0.09em] text-vj-muted">
                                {kpi.label}
                            </span>
                            <p className="text-xs text-vj-text-dim mt-1">{kpi.hint}</p>
                        </div>
                    </div>
                ))}
            </div>

            {/* 2 Lightweight Breakdown Panels (Un dueño por dato · Sin duplicar géneros) */}
            {(metrics.catalogGames > 0 || metrics.topPlatforms.length > 0) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Left Panel: Estado del catálogo (4 series que suman 100%) */}
                    <div className="rounded-vj border border-vj-border-soft bg-vj-surface p-5 flex flex-col justify-between gap-4">
                        <div className="space-y-3">
                            <div className="flex items-center justify-between gap-2">
                                <h3 className="text-xs font-black uppercase tracking-[0.1em] text-vj-text flex items-center gap-2">
                                    <FontAwesomeIcon
                                        icon={faLayerGroup}
                                        className="text-xs text-vj-muted"
                                        aria-hidden="true"
                                    />
                                    <span>Estado de los juegos</span>
                                </h3>
                            </div>

                            <div className="flex flex-wrap items-baseline gap-1.5 text-sm font-black tabular-nums">
                                <span className="text-xl text-vj-text">{metrics.catalogGames}</span>
                                <span className="text-vj-muted font-normal">=</span>
                                <span className="text-vj-cyan">{released}</span>
                                <span className="text-vj-muted font-normal">+</span>
                                <span className="text-vj-yellow">{demo}</span>
                                <span className="text-vj-muted font-normal">+</span>
                                <span className="text-vj-text-soft">{inDevelopment}</span>
                                <span className="text-vj-muted font-normal">+</span>
                                <span className="text-vj-muted">{other}</span>
                            </div>

                            <div
                                className="h-2.5 w-full rounded-vj-sm bg-vj-bg-deep border border-vj-border-soft overflow-hidden flex"
                                role="img"
                                aria-label={`Catálogo: ${released} lanzados, ${demo} demos, ${inDevelopment} en desarrollo, ${other} sin estado`}
                            >
                                {released > 0 && (
                                    <div
                                        className="h-full bg-vj-cyan"
                                        style={{ width: `${releasedBarPct}%` }}
                                        title={`Lanzados: ${released}`}
                                    />
                                )}
                                {demo > 0 && (
                                    <div
                                        className="h-full bg-vj-yellow"
                                        style={{ width: `${demoBarPct}%` }}
                                        title={`Demos: ${demo}`}
                                    />
                                )}
                                {inDevelopment > 0 && (
                                    <div
                                        className="h-full bg-vj-blue"
                                        style={{ width: `${devBarPct}%` }}
                                        title={`En desarrollo: ${inDevelopment}`}
                                    />
                                )}
                                {other > 0 && (
                                    <div
                                        className="h-full bg-vj-border"
                                        style={{ width: `${otherBarPct}%` }}
                                        title={`Sin estado: ${other}`}
                                    />
                                )}
                            </div>

                            <div className="flex flex-wrap gap-2">
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-vj-sm bg-vj-cyan/15 border border-vj-cyan/35 text-xs font-bold text-vj-cyan tabular-nums">
                                    <span className="w-2 h-2 rounded-full bg-vj-cyan" aria-hidden="true" />
                                    Lanzados: {released}
                                </span>
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-vj-sm bg-vj-yellow/15 border border-vj-yellow/35 text-xs font-bold text-vj-yellow tabular-nums">
                                    <span className="w-2 h-2 rounded-full bg-vj-yellow" aria-hidden="true" />
                                    Demos: {demo}
                                </span>
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-vj-sm bg-vj-blue/15 border border-vj-blue/40 text-xs font-bold text-vj-text-soft tabular-nums">
                                    <span className="w-2 h-2 rounded-full bg-vj-blue" aria-hidden="true" />
                                    En desarrollo: {inDevelopment}
                                </span>
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-vj-sm bg-vj-bg-deep/70 border border-vj-border text-xs font-bold text-vj-muted tabular-nums">
                                    <span className="w-2 h-2 rounded-full bg-vj-border" aria-hidden="true" />
                                    Sin estado: {other}
                                </span>
                            </div>
                        </div>

                        <div className="pt-3 border-t border-vj-hairline flex flex-wrap items-center gap-1.5 text-xs font-bold tabular-nums">
                            <span className="text-vj-text font-black">{metrics.totalGames}</span>
                            <span className="text-vj-muted font-normal">=</span>
                            <span className="text-vj-cyan">{metrics.catalogGames} catálogo</span>
                            <span className="text-vj-muted font-normal">+</span>
                            <span className="text-vj-magenta">{metrics.jamGamesCount} por Game Jams</span>
                        </div>
                    </div>

                    {/* Right Panel: Plataformas principales */}
                    <div className="rounded-vj border border-vj-border-soft bg-vj-surface p-5 space-y-4">
                        <div className="flex items-center justify-between gap-2">
                            <h3 className="text-xs font-black uppercase tracking-[0.1em] text-vj-text flex items-center gap-2">
                                <FontAwesomeIcon
                                    icon={faDesktop}
                                    className="text-xs text-vj-muted"
                                    aria-hidden="true"
                                />
                                <span>Plataformas principales</span>
                            </h3>
                            <span className="text-xs text-vj-muted">Top {resolvedTopPlatformsLimit}</span>
                        </div>

                        <div className="space-y-3">
                            {metrics.topPlatforms.map((item) => {
                                const breakdown = metrics.platformStatusBreakdown[item.name] || {
                                    released: 0,
                                    demo: 0,
                                    inDevelopment: 0,
                                    other: item.count,
                                };
                                const total = Math.max(1, item.count);
                                const releasedPct = (breakdown.released / total) * 100;
                                const demoPct = (breakdown.demo / total) * 100;
                                const devPct = (breakdown.inDevelopment / total) * 100;
                                const otherPct = (breakdown.other / total) * 100;
                                const statusLabel =
                                    breakdown.other > 0
                                        ? `${item.name}: ${breakdown.released} lanzados, ${breakdown.demo} demos, ${breakdown.inDevelopment} en desarrollo, ${breakdown.other} sin estado`
                                        : `${item.name}: ${breakdown.released} lanzados, ${breakdown.demo} demos, ${breakdown.inDevelopment} en desarrollo`;

                                return (
                                    <div key={item.name} className="space-y-1.5">
                                        <div className="flex items-center justify-between text-xs">
                                            <span className="font-bold text-vj-text-soft truncate">
                                                {item.name}
                                            </span>
                                            <span className="font-mono font-bold text-vj-text shrink-0 tabular-nums">
                                                {item.count}
                                            </span>
                                        </div>
                                        <div className="h-2 rounded-vj-sm bg-vj-hairline overflow-hidden">
                                            <div
                                                className="h-full flex items-stretch gap-px transition-all duration-500"
                                                style={{ width: `${item.pct}%` }}
                                                aria-label={statusLabel}
                                            >
                                                {breakdown.released > 0 && (
                                                    <div
                                                        className="h-full bg-vj-cyan"
                                                        style={{ width: `${releasedPct}%` }}
                                                        title={`${item.name} · Lanzados: ${breakdown.released}`}
                                                    />
                                                )}
                                                {breakdown.demo > 0 && (
                                                    <div
                                                        className="h-full bg-vj-yellow"
                                                        style={{ width: `${demoPct}%` }}
                                                        title={`${item.name} · Demos: ${breakdown.demo}`}
                                                    />
                                                )}
                                                {breakdown.inDevelopment > 0 && (
                                                    <div
                                                        className="h-full bg-vj-blue"
                                                        style={{ width: `${devPct}%` }}
                                                        title={`${item.name} · En desarrollo: ${breakdown.inDevelopment}`}
                                                    />
                                                )}
                                                {breakdown.other > 0 && (
                                                    <div
                                                        className="h-full bg-vj-border"
                                                        style={{ width: `${otherPct}%` }}
                                                        title={`${item.name} · Sin estado: ${breakdown.other}`}
                                                    />
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            )}
        </section>
    );
});

export default HomeMetricsSection;
