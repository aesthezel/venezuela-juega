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

interface HomeMetricsSectionProps {
    games: Game[];
    jamGames: Game[];
    isLoading?: boolean;
    onNavigate: (path: string) => void;
}

export const HomeMetricsSection = memo(({
    games,
    jamGames,
    isLoading = false,
    onNavigate,
}: HomeMetricsSectionProps) => {
    const metrics = useMemo(() => computeHomeMetrics(games, jamGames), [games, jamGames]);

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

    return (
        <section
            aria-labelledby="home-metrics-heading"
            data-testid="home-metrics-section"
            className="space-y-6"
        >
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <p className="text-[11px] font-black uppercase tracking-[0.22em] text-brand-gold mb-2">
                        Datos del ecosistema
                    </p>
                    <h2
                        id="home-metrics-heading"
                        className="text-3xl sm:text-4xl md:text-[2.65rem] font-black text-white tracking-[-0.03em] leading-[1.05]"
                    >
                        Pulso de la industria
                    </h2>
                    <p className="text-sm sm:text-base text-base-content/65 mt-2">
                        Resumen cuantitativo del desarrollo de videojuegos en Venezuela
                    </p>
                </div>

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
                        className="text-[11px] text-vj-yellow group-hover:translate-x-0.5 transition-transform"
                        aria-hidden="true"
                    />
                </button>
            </div>

            {/* 4 KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {kpis.map((kpi) => (
                    <div
                        key={kpi.label}
                        className="rounded-vj border border-vj-border-soft bg-vj-surface p-6 flex flex-col justify-between gap-4"
                    >
                        <p className={`text-4xl sm:text-5xl font-black tracking-tighter leading-none tabular-nums ${kpi.tone}`}>
                            {isLoading && metrics.totalGames === 0 ? '…' : kpi.value}
                        </p>
                        <div>
                            <span className="block text-[11px] font-black uppercase tracking-[0.09em] text-vj-muted">
                                {kpi.label}
                            </span>
                            <p className="text-xs text-vj-text-dim mt-1">{kpi.hint}</p>
                        </div>
                    </div>
                ))}
            </div>

            {/* 2 Lightweight Breakdown Panels (No Chart.js) */}
            {(metrics.topGenres.length > 0 || metrics.topPlatforms.length > 0) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Top Genres */}
                    <div className="rounded-vj border border-vj-border-soft bg-vj-surface p-5 space-y-4">
                        <div className="flex items-center justify-between gap-2">
                            <h3 className="text-xs font-black uppercase tracking-[0.1em] text-vj-text flex items-center gap-2">
                                <FontAwesomeIcon
                                    icon={faLayerGroup}
                                    className="text-xs text-vj-muted"
                                    aria-hidden="true"
                                />
                                <span>Géneros más frecuentes</span>
                            </h3>
                            <span className="text-[11px] text-vj-muted">Top 5</span>
                        </div>

                        <div className="space-y-3">
                            {metrics.topGenres.map((item) => (
                                <div key={item.name} className="space-y-1.5">
                                    <div className="flex items-center justify-between text-xs">
                                        <span className="font-bold text-vj-text-soft truncate">
                                            {item.name}
                                        </span>
                                        <span className="font-mono font-bold text-vj-text shrink-0 tabular-nums">
                                            {item.count}
                                        </span>
                                    </div>
                                    <div className="h-1.5 rounded-[2px] bg-vj-hairline overflow-hidden">
                                        <div
                                            className="h-full rounded-[2px] bg-vj-muted/80 transition-all duration-500"
                                            style={{ width: `${item.pct}%` }}
                                        />
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Catalog Status + Top Platforms */}
                    <div className="rounded-vj border border-vj-border-soft bg-vj-surface p-5 space-y-4">
                        <div className="flex items-center justify-between gap-2">
                            <h3 className="text-xs font-black uppercase tracking-[0.1em] text-vj-text flex items-center gap-2">
                                <FontAwesomeIcon
                                    icon={faDesktop}
                                    className="text-xs text-vj-muted"
                                    aria-hidden="true"
                                />
                                <span>Panorama y Plataformas</span>
                            </h3>
                            <span className="text-[11px] text-vj-muted">Catálogo</span>
                        </div>

                        <div className="flex flex-wrap gap-2">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-vj-sm bg-emerald-500/15 border border-emerald-400/30 text-[11px] font-bold text-emerald-300 tabular-nums">
                                <span className="w-2 h-2 rounded-full bg-emerald-400" aria-hidden="true" />
                                Lanzados: {metrics.statusSummary.released}
                            </span>
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-vj-sm bg-vj-yellow/15 border border-vj-yellow/35 text-[11px] font-bold text-vj-yellow tabular-nums">
                                <span className="w-2 h-2 rounded-full bg-vj-yellow" aria-hidden="true" />
                                Demos: {metrics.statusSummary.demo}
                            </span>
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-vj-sm bg-vj-blue/15 border border-vj-blue/35 text-[11px] font-bold text-blue-300 tabular-nums">
                                <span className="w-2 h-2 rounded-full bg-vj-blue" aria-hidden="true" />
                                En desarrollo: {metrics.statusSummary.inDevelopment}
                            </span>
                        </div>

                        <div className="space-y-3 pt-1">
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
                                        <div className="h-2 rounded-[2px] bg-vj-hairline overflow-hidden">
                                            <div
                                                className="h-full flex items-stretch gap-px transition-all duration-500"
                                                style={{ width: `${item.pct}%` }}
                                                aria-label={`${item.name}: ${breakdown.released} lanzados, ${breakdown.demo} demos, ${breakdown.inDevelopment} en desarrollo`}
                                            >
                                                {breakdown.released > 0 && (
                                                    <div
                                                        className="h-full bg-emerald-400"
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
                                                        className="h-full bg-vj-muted/45"
                                                        style={{ width: `${otherPct}%` }}
                                                        title={`${item.name} · Otros: ${breakdown.other}`}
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
