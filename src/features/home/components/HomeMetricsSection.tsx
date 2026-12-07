import { memo } from 'preact/compat';
import { useMemo } from 'preact/hooks';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faArrowRight,
    faChartBar,
    faClock,
    faDatabase,
    faDesktop,
    faGamepad,
    faLayerGroup,
    faUsers,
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
            icon: faDatabase,
            tone: 'text-emerald-400',
            bg: 'bg-emerald-500/15 border-emerald-400/25',
        },
        {
            label: 'Catálogo general',
            value: metrics.catalogGames,
            hint: `${metrics.jamGamesCount} creados en Jams`,
            icon: faGamepad,
            tone: 'text-primary',
            bg: 'bg-primary/15 border-primary/25',
        },
        {
            label: 'Estudios y devs',
            value: metrics.uniqueDevelopers,
            hint: 'Equipos y creadores',
            icon: faUsers,
            tone: 'text-brand-gold',
            bg: 'bg-brand-gold/15 border-brand-gold/25',
        },
        {
            label: 'Años documentados',
            value: `${metrics.yearsOfHistory}+`,
            hint: 'Archivo histórico',
            icon: faClock,
            tone: 'text-accent-indigo',
            bg: 'bg-accent-indigo/15 border-accent-indigo/25',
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
                    <p className="text-[11px] font-black uppercase tracking-[0.16em] text-brand-gold mb-1">
                        Datos del ecosistema
                    </p>
                    <h2
                        id="home-metrics-heading"
                        className="text-2xl sm:text-3xl font-black text-white tracking-tight"
                    >
                        Pulso de la industria
                    </h2>
                    <p className="text-sm text-base-content/65 mt-1">
                        Resumen cuantitativo del desarrollo de videojuegos en Venezuela
                    </p>
                </div>

                <button
                    type="button"
                    onClick={() => onNavigate('/charts')}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-bold text-white flex items-center gap-2 transition-colors cursor-pointer group"
                >
                    <FontAwesomeIcon
                        icon={faChartBar}
                        className="text-brand-gold"
                        aria-hidden="true"
                    />
                    <span>Ver métricas completas</span>
                    <FontAwesomeIcon
                        icon={faArrowRight}
                        className="text-[11px] text-brand-gold group-hover:translate-x-0.5 transition-transform"
                        aria-hidden="true"
                    />
                </button>
            </div>

            {/* 4 KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                {kpis.map((kpi) => (
                    <div
                        key={kpi.label}
                        className="rounded-2xl border border-white/[0.08] bg-base-200/65 p-4 sm:p-5 flex flex-col justify-between gap-3"
                    >
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-base-content/60">
                                {kpi.label}
                            </span>
                            <span
                                className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${kpi.bg} ${kpi.tone}`}
                            >
                                <FontAwesomeIcon icon={kpi.icon} className="text-xs" aria-hidden="true" />
                            </span>
                        </div>
                        <div>
                            <p className="text-2xl sm:text-3xl font-black text-white leading-none">
                                {isLoading && metrics.totalGames === 0 ? '…' : kpi.value}
                            </p>
                            <p className="text-[11px] text-base-content/55 mt-1.5">{kpi.hint}</p>
                        </div>
                    </div>
                ))}
            </div>

            {/* 2 Lightweight Breakdown Panels (No Chart.js) */}
            {(metrics.topGenres.length > 0 || metrics.topPlatforms.length > 0) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Top Genres */}
                    <div className="rounded-2xl border border-white/[0.08] bg-base-200/55 p-5 space-y-4">
                        <div className="flex items-center justify-between gap-2">
                            <h3 className="text-sm font-black uppercase tracking-wider text-white flex items-center gap-2">
                                <FontAwesomeIcon
                                    icon={faLayerGroup}
                                    className="text-xs text-accent-teal"
                                    aria-hidden="true"
                                />
                                <span>Géneros más frecuentes</span>
                            </h3>
                            <span className="text-[11px] text-base-content/55">Top 4</span>
                        </div>

                        <div className="space-y-3">
                            {metrics.topGenres.map((item) => (
                                <div key={item.name} className="space-y-1">
                                    <div className="flex items-center justify-between text-xs">
                                        <span className="font-semibold text-base-content/90 truncate">
                                            {item.name}
                                        </span>
                                        <span className="font-mono font-bold text-accent-teal shrink-0">
                                            {item.count}
                                        </span>
                                    </div>
                                    <div className="h-2 rounded-full bg-surface-950/90 overflow-hidden border border-white/[0.05]">
                                        <div
                                            className="h-full rounded-full bg-gradient-to-r from-accent-teal to-brand-blue transition-all duration-500"
                                            style={{ width: `${item.pct}%` }}
                                        />
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Catalog Status + Top Platforms */}
                    <div className="rounded-2xl border border-white/[0.08] bg-base-200/55 p-5 space-y-4">
                        <div className="flex items-center justify-between gap-2">
                            <h3 className="text-sm font-black uppercase tracking-wider text-white flex items-center gap-2">
                                <FontAwesomeIcon
                                    icon={faDesktop}
                                    className="text-xs text-primary"
                                    aria-hidden="true"
                                />
                                <span>Panorama y Plataformas</span>
                            </h3>
                            <span className="text-[11px] text-base-content/55">Catálogo</span>
                        </div>

                        <div className="flex flex-wrap gap-2">
                            <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-[11px] font-bold text-emerald-300">
                                Lanzados: {metrics.statusSummary.released}
                            </span>
                            <span className="px-2.5 py-1 rounded-full bg-brand-gold/15 border border-brand-gold/30 text-[11px] font-bold text-brand-gold">
                                Demos: {metrics.statusSummary.demo}
                            </span>
                            <span className="px-2.5 py-1 rounded-full bg-primary/15 border border-primary/30 text-[11px] font-bold text-blue-300">
                                En desarrollo: {metrics.statusSummary.inDevelopment}
                            </span>
                        </div>

                        <div className="space-y-3 pt-1">
                            {metrics.topPlatforms.map((item) => (
                                <div key={item.name} className="space-y-1">
                                    <div className="flex items-center justify-between text-xs">
                                        <span className="font-semibold text-base-content/90 truncate">
                                            {item.name}
                                        </span>
                                        <span className="font-mono font-bold text-primary shrink-0">
                                            {item.count}
                                        </span>
                                    </div>
                                    <div className="h-2 rounded-full bg-surface-950/90 overflow-hidden border border-white/[0.05]">
                                        <div
                                            className="h-full rounded-full bg-gradient-to-r from-primary to-accent-indigo transition-all duration-500"
                                            style={{ width: `${item.pct}%` }}
                                        />
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}
        </section>
    );
});

export default HomeMetricsSection;
