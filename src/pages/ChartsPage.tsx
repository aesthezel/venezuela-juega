import { memo } from 'preact/compat';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { ComponentChildren } from 'preact';
import { Game, GameStatus } from "@/types";
import { PageLayout } from "@/components";
import { ChartsPageProps } from "@/types";
import {
    Chart,
    BarController,
    BarElement,
    LineController,
    LineElement,
    PointElement,
    PieController,
    DoughnutController,
    PolarAreaController,
    ArcElement,
    CategoryScale,
    LinearScale,
    RadialLinearScale,
    Tooltip,
    Legend,
    Filler,
} from 'chart.js';
import { useSpacetimeDB } from '@/spacetimedb/connection';
import { parseReleaseDate } from '@/common/components/layout/header/headerData';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faGamepad,
    faDesktop,
    faLayerGroup,
    faCodeBranch
} from '@fortawesome/free-solid-svg-icons';

let chartsRegistered = false;
function ensureChartsRegistered() {
    if (chartsRegistered) return;
    chartsRegistered = true;
    Chart.register(
        BarController,
        BarElement,
        LineController,
        LineElement,
        PointElement,
        PieController,
        DoughnutController,
        PolarAreaController,
        ArcElement,
        CategoryScale,
        LinearScale,
        RadialLinearScale,
        Tooltip,
        Legend,
        Filler
    );
}

const STATUS_ORDER = Object.values(GameStatus);
const MAX_CHART_YEAR = new Date().getFullYear() + 5;

const countItems = (data: Game[], key: 'platform' | 'genre' | 'engine' | 'origin') => {
    const counts = new Map<string, number>();
    data.forEach(game => {
        let itemOrItems = game[key];

        // Handle "Desconocido" mapping for missing fields
        if (key === 'origin' && !itemOrItems) {
            counts.set('Desconocido', (counts.get('Desconocido') || 0) + 1);
            return;
        }
        if (key === 'engine' && !itemOrItems) {
            counts.set('Motor Propio / Desconocido', (counts.get('Motor Propio / Desconocido') || 0) + 1);
            return;
        }

        if (Array.isArray(itemOrItems)) {
            itemOrItems.forEach(item => {
                if (item) counts.set(item, (counts.get(item) || 0) + 1);
            });
        } else if (typeof itemOrItems === 'string' && itemOrItems.trim() !== '') {
            counts.set(itemOrItems, (counts.get(itemOrItems) || 0) + 1);
        }
    });
    return Object.fromEntries(counts);
};

const countStatuses = (data: Game[]) => {
    const counts = new Map<string, number>();
    data.forEach(game => {
        const status = game.status;
        counts.set(status, (counts.get(status) || 0) + 1);
    });
    return Object.fromEntries(counts);
}

export const countByYear = (data: Game[]) => {
    const counts = new Map<string, number>();
    for (const game of data) {
        if (!game.releaseDate) continue;
        const parsed = parseReleaseDate(game.releaseDate);
        const y = parsed ? parsed.getFullYear() : NaN;
        if (!isNaN(y) && y >= 1980 && y <= MAX_CHART_YEAR) {
            const ys = y.toString();
            counts.set(ys, (counts.get(ys) || 0) + 1);
        }
    }
    return Object.fromEntries([...counts.entries()].sort(([a], [b]) => parseInt(a, 10) - parseInt(b, 10)));
};

export interface VjChartPalette {
    background: string;
    border: string;
    text: string;
    muted: string;
    blue: string;
    cyan: string;
    yellow: string;
    red: string;
    lime: string;
    magenta: string;
    series: string[];
    status: Record<GameStatus, string>;
}

export const readVjChartPalette = (): VjChartPalette => {
    const styles = getComputedStyle(document.documentElement);
    const read = (token: string) => styles.getPropertyValue(`--vj-${token}`).trim();
    const palette = {
        background: read('bg'),
        border: read('border'),
        text: read('text-soft'),
        muted: read('muted'),
        blue: read('blue'),
        cyan: read('cyan'),
        yellow: read('yellow'),
        red: read('red'),
        lime: read('lime'),
        magenta: read('magenta'),
    };

    return {
        ...palette,
        series: [palette.blue, palette.cyan, palette.yellow, palette.red, palette.lime, palette.magenta],
        status: {
            [GameStatus.RELEASED]: palette.lime,
            [GameStatus.IN_DEVELOPMENT]: palette.yellow,
            [GameStatus.ON_HOLD]: palette.muted,
            [GameStatus.CANCELED]: palette.red,
            [GameStatus.RELEASED_DEMO]: palette.cyan,
            [GameStatus.PROTOTYPE]: palette.text,
            [GameStatus.LOST_MEDIA]: palette.magenta,
            [GameStatus.EARLY_ACCESS]: palette.blue,
            [GameStatus.RECOVERED]: palette.cyan,
            [GameStatus.UNKNOWN]: palette.border,
        },
    };
};

const withAlpha = (color: string, alpha: number) => {
    const match = color.match(/^#([\da-f]{6})$/i);
    if (!match) return color;
    const hex = match[1];
    const channels = [0, 2, 4].map((index) => Number.parseInt(hex.slice(index, index + 2), 16));
    return `rgba(${channels.join(', ')}, ${alpha})`;
};

export interface ChartTableSeries {
    label: string;
    values: number[];
}

export const ChartDataTable = ({
    caption,
    labels,
    series,
}: {
    caption: string;
    labels: string[];
    series: ChartTableSeries[];
}) => (
    <details className="w-full mt-4 text-sm">
        <summary className="cursor-pointer text-vj-cyan font-bold hover:text-vj-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vj-yellow">
            Ver datos en tabla
        </summary>
        <div className="overflow-x-auto mt-3">
            <table className="w-full border-collapse text-left">
                <caption className="sr-only">{caption}</caption>
                <thead>
                    <tr className="border-b border-vj-border text-vj-text">
                        <th scope="col" className="px-3 py-2">Categoría</th>
                        {series.map((item) => <th key={item.label} scope="col" className="px-3 py-2">{item.label}</th>)}
                    </tr>
                </thead>
                <tbody>
                    {labels.map((label, index) => (
                        <tr key={`${label}-${index}`} className="border-b border-vj-border/60 text-vj-text-soft">
                            <th scope="row" className="px-3 py-2 font-semibold">{label}</th>
                            {series.map((item) => <td key={item.label} className="px-3 py-2">{item.values[index] ?? 0}</td>)}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    </details>
);

interface ChartCardProps {
    title: string;
    children: ComponentChildren;
    dataLabels?: string[];
    dataSeries?: ChartTableSeries[];
}

const ChartCard = ({ title, children, dataLabels, dataSeries }: ChartCardProps) => (
    <div className="bg-vj-surface border border-vj-border/60 rounded-vj shadow-xl overflow-hidden h-full flex flex-col">
        <div className="px-6 py-4 border-b border-vj-border/60 bg-vj-surface-2/60">
            <h2 className="text-lg font-bold text-vj-text tracking-wide">{title}</h2>
        </div>
        <div className="p-6 flex-1 flex flex-col items-center justify-center relative min-h-[300px]">
            {children}
            {dataLabels && dataSeries && (
                <ChartDataTable caption={`Datos de ${title}`} labels={dataLabels} series={dataSeries} />
            )}
        </div>
    </div>
);

export const ChartsStats = memo(({ games }: { games: Game[] }) => {
    const statItems = useMemo(() => {
        const totalGames = games.length;

        const platforms = countItems(games, 'platform');
        const platformEntries = Object.entries(platforms);
        const topPlatform = platformEntries.length > 0 ? platformEntries.sort((a, b) => b[1] - a[1])[0] : ['N/A', 0];

        const genres = countItems(games, 'genre');
        const genreEntries = Object.entries(genres);
        const topGenre = genreEntries.length > 0 ? genreEntries.sort((a, b) => b[1] - a[1])[0] : ['N/A', 0];

        const engines = countItems(games, 'engine');
        const engineEntries = Object.entries(engines);
        const validEngines = engineEntries.filter(([k]) => {
            const lower = k.trim().toLowerCase();
            return (
                lower !== '' &&
                !lower.includes('desconocido') &&
                lower !== 'no especificado' &&
                lower !== 'n/a'
            );
        });
        const topEngine = validEngines.length > 0 ? validEngines.sort((a, b) => b[1] - a[1])[0] : ['N/A', 0];

        return [
            { icon: faGamepad, value: totalGames, label: 'Juegos Indexados', color: 'var(--vj-cyan)' },
            { icon: faDesktop, value: topPlatform[0], label: 'Plataforma Frecuente', color: 'var(--vj-yellow)', subValue: `(${topPlatform[1]})` },
            { icon: faLayerGroup, value: topGenre[0], label: 'Género Popular', color: 'var(--vj-lime)', subValue: `(${topGenre[1]})` },
            { icon: faCodeBranch, value: topEngine[0], label: 'Motor Preferido', color: 'var(--vj-magenta)', subValue: `(${topEngine[1]})` },
        ];
    }, [games]);

    return (
        <div className="flex flex-wrap gap-3 mb-8">
            {statItems.map(({ icon, value, label, color, subValue }, idx) => (
                <div
                    key={idx}
                    className="flex items-center gap-3 bg-vj-surface border border-vj-border/60 rounded-vj px-5 py-3 shadow-lg transition-colors hover:border-vj-cyan/60"
                >
                    <div
                        className="w-10 h-10 rounded-vj-sm flex items-center justify-center flex-shrink-0"
                        style={{ background: `color-mix(in srgb, ${color} 14%, transparent)` }}
                        aria-hidden="true"
                    >
                        <FontAwesomeIcon icon={icon} style={{ color }} className="text-lg" aria-hidden="true" />
                    </div>
                    <div>
                        <div className="flex items-baseline gap-1.5">
                            <p className="text-vj-text font-black text-xl leading-none">{value.toString().length > 15 ? value.toString().substring(0, 15) + '...' : value}</p>
                            {subValue && <span className="text-xs text-vj-cyan font-semibold">{subValue}</span>}
                        </div>
                        <p className="text-vj-muted text-xs font-semibold uppercase tracking-wider mt-1">{label}</p>
                    </div>
                </div>
            ))}
        </div>
    );
});

const RealtimeTopVisitsChart = memo(({ games, onSelectGame }: { games: Game[], onSelectGame: (game: Game) => void }) => {
    const { gameStatsMap } = useSpacetimeDB();
    const chartRef = useRef<HTMLCanvasElement>(null);
    const chartInstanceRef = useRef<any>(null);
    const gamesDataRef = useRef<Game[]>([]);

    const gamesBySlug = useMemo(() => {
        const map = new Map<string, Game>();
        for (const g of games) {
            if (g.slug) map.set(g.slug, g);
        }
        return map;
    }, [games]);

    const chartData = useMemo(() => {
        const labels: string[] = [];
        const visits: number[] = [];
        const hearts: number[] = [];
        const currentGames: Game[] = [];
        const statsArray = Object.values(gameStatsMap).sort((a, b) => b.totalVisits - a.totalVisits).slice(0, 10);

        statsArray.forEach((stat) => {
            const game = gamesBySlug.get(stat.gameSlug);
            if (game || stat.gameSlug) {
                const title = game ? game.title : stat.gameSlug;
                labels.push(title.length > 20 ? `${title.substring(0, 20)}...` : title);
                visits.push(stat.totalVisits);
                hearts.push(stat.totalHearts);
                currentGames.push(game as Game);
            }
        });

        return { labels, visits, hearts, games: currentGames };
    }, [gameStatsMap, gamesBySlug]);

    useEffect(() => {
        ensureChartsRegistered();
        const palette = readVjChartPalette();
        gamesDataRef.current = chartData.games;

        if (!chartInstanceRef.current && chartRef.current) {
            const ctx = chartRef.current.getContext('2d');
            if (ctx) {
                chartInstanceRef.current = new Chart(ctx, {
                    type: 'bar',
                    data: {
                        labels: chartData.labels,
                        datasets: [
                            {
                                label: 'Visitas',
                                data: chartData.visits,
                                backgroundColor: palette.blue,
                                borderRadius: 4,
                            },
                            {
                                label: 'Me gusta',
                                data: chartData.hearts,
                                backgroundColor: palette.red,
                                borderRadius: 4,
                            }
                        ]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        onClick: (event, elements) => {
                            if (elements && elements.length > 0) {
                                const index = elements[0].index;
                                const game = gamesDataRef.current[index];
                                if (game) {
                                    onSelectGame(game);
                                }
                            }
                        },
                        onHover: (event, elements) => {
                            if (event.native && event.native.target) {
                                const target = event.native.target as HTMLElement;
                                target.style.cursor = elements && elements.length > 0 ? 'pointer' : 'default';
                            }
                        },
                        plugins: {
                            legend: { position: 'top', labels: { color: palette.text, padding: 20 } }
                        },
                        scales: {
                            x: { grid: { display: false } },
                            y: { grid: { color: withAlpha(palette.border, 0.5) }, beginAtZero: true }
                        }
                    }
                });
            }
        } else if (chartInstanceRef.current) {
            chartInstanceRef.current.data.labels = chartData.labels;
            chartInstanceRef.current.data.datasets[0].data = chartData.visits;
            chartInstanceRef.current.data.datasets[1].data = chartData.hearts;
            chartInstanceRef.current.update('none'); // Update smoothly without animation restarting
        }
    }, [chartData, onSelectGame]);

    useEffect(() => {
        return () => {
            if (chartInstanceRef.current) {
                chartInstanceRef.current.destroy();
                chartInstanceRef.current = null;
            }
        };
    }, []);

    return (
        <ChartCard title="Juegos más visitados">
            <div className="w-full h-full min-h-[350px]">
                <canvas ref={chartRef} aria-hidden="true" tabIndex={-1}></canvas>
            </div>
            <ChartDataTable
                caption="Visitas y me gusta de los juegos más visitados"
                labels={chartData.labels}
                series={[
                    { label: 'Visitas', values: chartData.visits },
                    { label: 'Me gusta', values: chartData.hearts },
                ]}
            />
            <div className="mt-4 flex items-center justify-center gap-2 text-base-content/70 text-sm font-medium">
                <div class="inline-grid *:[grid-area:1/1]">
                    <div class="status status-primary animate-ping motion-reduce:animate-none"></div>
                    <div class="status status-primary"></div>
                </div>
                Esta información está siendo tomada en tiempo real
            </div>
        </ChartCard>
    );
});

const ChartsPage = ({ games, onNavigateToCatalog, onGameClick }: ChartsPageProps) => {
    const platformChartRef = useRef<HTMLCanvasElement>(null);
    const genreChartRef = useRef<HTMLCanvasElement>(null);
    const statusChartRef = useRef<HTMLCanvasElement>(null);
    const timelineChartRef = useRef<HTMLCanvasElement>(null);
    const engineChartRef = useRef<HTMLCanvasElement>(null);
    const originChartRef = useRef<HTMLCanvasElement>(null);

    const tableData = useMemo(() => {
        const rows = (items: Record<string, number>) => Object.entries(items).map(([label, value]) => ({ label, value }));
        const platformRows = rows(countItems(games, 'platform')).sort((a, b) => b.value - a.value);
        const engineRows = rows(countItems(games, 'engine')).sort((a, b) => b.value - a.value).slice(0, 10);
        const genreRows = rows(countItems(games, 'genre')).sort((a, b) => b.value - a.value).slice(0, 15);
        const statusRows = rows(countStatuses(games)).sort(
            (a, b) => STATUS_ORDER.indexOf(a.label as GameStatus) - STATUS_ORDER.indexOf(b.label as GameStatus)
        );
        const originRows = rows(countItems(games, 'origin'));
        const timelineRows = rows(countByYear(games));
        return { platformRows, engineRows, genreRows, statusRows, originRows, timelineRows };
    }, [games]);

    useEffect(() => {
        let cancelled = false;
        const chartInstances: any[] = [];

        // Defer creating the 6 heavy Chart.js instances by 1 animation frame so navigating to /charts paints immediately.
        const rafId = window.requestAnimationFrame(() => {
        if (cancelled) return;

        // Defer Chart.js registration to avoid heavy global init
        ensureChartsRegistered();

        const palette = readVjChartPalette();
        Chart.defaults.color = palette.muted;
        Chart.defaults.font.family = "'Inter', 'SF Pro', system-ui, sans-serif";

        const chartColors = palette.series;
        const chartBorders = palette.background;
        const gridConfig = { color: withAlpha(palette.border, 0.5) };

        // 1. Timeline Chart (Line)
        if (timelineChartRef.current) {
            const ctx = timelineChartRef.current.getContext('2d');
            if (ctx) {
                chartInstances.push(new Chart(ctx, {
                    type: 'line',
                    data: {
                        labels: tableData.timelineRows.map((row) => row.label),
                        datasets: [{
                            label: 'Juegos por Año',
                            data: tableData.timelineRows.map((row) => row.value),
                            borderColor: palette.cyan,
                            backgroundColor: withAlpha(palette.cyan, 0.15),
                            fill: true,
                            tension: 0.3,
                            pointBackgroundColor: palette.yellow,
                            pointBorderColor: chartBorders,
                            pointHoverRadius: 6,
                            borderWidth: 3
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: { legend: { display: false } },
                        scales: {
                            x: { grid: { display: false } },
                            y: { grid: gridConfig, beginAtZero: true, ticks: { stepSize: 1 } }
                        }
                    }
                }));
            }
        }

        // 2. Engines Chart (Horizontal Bar)
        if (engineChartRef.current) {
            const ctx = engineChartRef.current.getContext('2d');
            const sortedEngines = tableData.engineRows;
            if (ctx) {
                chartInstances.push(new Chart(ctx, {
                    type: 'bar',
                    data: {
                        labels: sortedEngines.map(({ label }) => label.length > 15 ? `${label.substring(0, 15)}...` : label),
                        datasets: [{
                            label: 'Usos',
                            data: sortedEngines.map(({ value }) => value),
                            backgroundColor: chartColors[5] || palette.magenta,
                            borderRadius: 4,
                            borderWidth: 0
                        }]
                    },
                    options: {
                        indexAxis: 'y',
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: { legend: { display: false } },
                        scales: {
                            x: { grid: gridConfig, beginAtZero: true },
                            y: { grid: { display: false } }
                        }
                    }
                }));
            }
        }

        // 3. Platform Chart (Bar)
        if (platformChartRef.current) {
            const ctx = platformChartRef.current.getContext('2d');
            const sortedPlat = tableData.platformRows;
            if (ctx) {
                chartInstances.push(new Chart(ctx, {
                    type: 'bar',
                    data: {
                        labels: sortedPlat.map(({ label }) => label),
                        datasets: [{
                            label: 'Lanzamientos',
                            data: sortedPlat.map(({ value }) => value),
                            backgroundColor: chartColors,
                            borderRadius: 6,
                            borderWidth: 2,
                            borderColor: chartBorders
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: { legend: { display: false } },
                        scales: {
                            x: { grid: { display: false } },
                            y: { grid: gridConfig, beginAtZero: true }
                        }
                    }
                }));
            }
        }

        // 4. Status Chart (Pie)
        if (statusChartRef.current) {
            const ctx = statusChartRef.current.getContext('2d');
            const sortedStatusRows = tableData.statusRows;
            if (ctx) {
                chartInstances.push(new Chart(ctx, {
                    type: 'pie',
                    data: {
                        labels: sortedStatusRows.map(({ label }) => label),
                        datasets: [{
                            data: sortedStatusRows.map(({ value }) => value),
                            backgroundColor: sortedStatusRows.map(({ label }) => palette.status[label as GameStatus] || palette.text),
                            borderColor: chartBorders,
                            borderWidth: 3,
                            hoverOffset: 4
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: {
                            legend: { position: 'right', labels: { color: palette.text, padding: 20 } }
                        }
                    }
                }));
            }
        }

        // 5. Genre Chart (Doughnut)
        if (genreChartRef.current) {
            const ctx = genreChartRef.current.getContext('2d');
            const sortedGenres = tableData.genreRows;
            if (ctx) {
                chartInstances.push(new Chart(ctx, {
                    type: 'doughnut',
                    data: {
                        labels: sortedGenres.map(({ label }) => label),
                        datasets: [{
                            data: sortedGenres.map(({ value }) => value),
                            backgroundColor: chartColors,
                            borderColor: chartBorders,
                            borderWidth: 3,
                            hoverOffset: 4
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        cutout: '60%',
                        plugins: {
                            legend: { position: 'right', labels: { color: palette.text, padding: 20 } }
                        }
                    }
                }));
            }
        }

        // 6. Origin Chart (Pie)
        if (originChartRef.current) {
            const ctx = originChartRef.current.getContext('2d');
            if (ctx) {
                chartInstances.push(new Chart(ctx, {
                    type: 'polarArea',
                    data: {
                        labels: tableData.originRows.map(({ label }) => label),
                        datasets: [{
                            data: tableData.originRows.map(({ value }) => value),
                            backgroundColor: chartColors.map((color) => withAlpha(color, 0.8)),
                            borderColor: chartBorders,
                            borderWidth: 2
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        scales: {
                            r: { grid: { color: gridConfig.color }, ticks: { display: false } }
                        },
                        plugins: {
                            legend: { position: 'bottom', labels: { color: palette.text } }
                        }
                    }
                }));
            }
        }

        });

        return () => {
            cancelled = true;
            window.cancelAnimationFrame(rafId);
            chartInstances.forEach(chart => chart.destroy());
        };
    }, [games, tableData]);

    return (
        <PageLayout backButton={{ onClick: onNavigateToCatalog }} className="relative z-10">

                {/* Page Header */}
                <section className="mb-10" aria-labelledby="charts-title">
                    <div className="flex items-start gap-4 mb-4">
                        <div className="flex-1">
                            <h1
                                id="charts-title"
                                className="text-[length:var(--vj-text-display)] font-black text-vj-text leading-[1.08] mb-3 text-balance"
                            >
                                Métricas y
                                <span className="text-vj-yellow"> Estadísticas</span>
                            </h1>
                            <p className="text-vj-text-soft text-base md:text-lg max-w-2xl leading-relaxed">
                                Analíticas extraídas directamente del catálogo de juegos. Observa las preferencias en plataformas, motores gráficos y el ritmo de publicación a lo largo de los años.
                            </p>
                        </div>
                    </div>

                    <ChartsStats games={games} />
                </section>

                {/* Divider */}
                <div className="h-px bg-vj-border/50 mb-12" />

                <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">

                    {/* Juegos más visitados en tiempo real */}
                    <div className="xl:col-span-3">
                        <RealtimeTopVisitsChart games={games} onSelectGame={onGameClick} />
                    </div>

                    {/* Timeline */}
                    <div className="xl:col-span-2">
                        <ChartCard
                            title="Evolución de los lanzamientos por año"
                            dataLabels={tableData.timelineRows.map(({ label }) => label)}
                            dataSeries={[{ label: 'Juegos', values: tableData.timelineRows.map(({ value }) => value) }]}
                        >
                            <div className="w-full h-full min-h-[350px]">
                                <canvas ref={timelineChartRef} aria-hidden="true" tabIndex={-1}></canvas>
                            </div>
                        </ChartCard>
                    </div>

                    {/* Motores Graficos */}
                    <div className="xl:col-span-1">
                        <ChartCard
                            title="Motores de videojuegos más utilizados"
                            dataLabels={tableData.engineRows.map(({ label }) => label)}
                            dataSeries={[{ label: 'Usos', values: tableData.engineRows.map(({ value }) => value) }]}
                        >
                            <div className="w-full h-full min-h-[350px]">
                                <canvas ref={engineChartRef} aria-hidden="true" tabIndex={-1}></canvas>
                            </div>
                        </ChartCard>
                    </div>

                    {/* Plataformas */}
                    <div className="xl:col-span-2">
                        <ChartCard
                            title="Lanzamientos por plataforma"
                            dataLabels={tableData.platformRows.map(({ label }) => label)}
                            dataSeries={[{ label: 'Lanzamientos', values: tableData.platformRows.map(({ value }) => value) }]}
                        >
                            <div className="w-full h-full min-h-[350px]">
                                <canvas ref={platformChartRef} aria-hidden="true" tabIndex={-1}></canvas>
                            </div>
                        </ChartCard>
                    </div>

                    {/* Estados */}
                    <div className="xl:col-span-1">
                        <ChartCard
                            title="Estados de desarrollo"
                            dataLabels={tableData.statusRows.map(({ label }) => label)}
                            dataSeries={[{ label: 'Juegos', values: tableData.statusRows.map(({ value }) => value) }]}
                        >
                            <div className="w-full h-full min-h-[350px]">
                                <canvas ref={statusChartRef} aria-hidden="true" tabIndex={-1}></canvas>
                            </div>
                        </ChartCard>
                    </div>

                    {/* Generos */}
                    <div className="xl:col-span-2 lg:col-span-1">
                        <ChartCard
                            title="Distribución por géneros"
                            dataLabels={tableData.genreRows.map(({ label }) => label)}
                            dataSeries={[{ label: 'Juegos', values: tableData.genreRows.map(({ value }) => value) }]}
                        >
                            <div className="w-full h-full min-h-[350px]">
                                <canvas ref={genreChartRef} aria-hidden="true" tabIndex={-1}></canvas>
                            </div>
                        </ChartCard>
                    </div>

                    {/* Origenes */}
                    <div className="xl:col-span-1 lg:col-span-1">
                        <ChartCard
                            title="Orígen de los videojuegos"
                            dataLabels={tableData.originRows.map(({ label }) => label)}
                            dataSeries={[{ label: 'Juegos', values: tableData.originRows.map(({ value }) => value) }]}
                        >
                            <div className="w-full h-full min-h-[350px]">
                                <canvas ref={originChartRef} aria-hidden="true" tabIndex={-1}></canvas>
                            </div>
                        </ChartCard>
                    </div>

                </div>


            </PageLayout>
    );
};

export default ChartsPage;
