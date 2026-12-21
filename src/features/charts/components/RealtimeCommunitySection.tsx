import { memo } from 'preact/compat';
import { useCallback, useMemo, useState } from 'preact/hooks';
import { Game } from '@/types';
import { useSpacetimeDB } from '@/spacetimedb/connection';
import {
    baseAxisLabel,
    baseSplitLine,
    baseTooltipStyle,
    createLinearGradient,
    escapeHtml,
    type EChartsCoreOption,
    type VjChartPalette,
    withAlpha,
} from '../echartsSetup';
import { EChartCanvas } from './EChartCanvas';
import { ChartCard } from './ChartCard';

type SortMetric = 'visits' | 'hearts' | 'ratio';

interface RankedCommunityRow {
    slug: string;
    title: string;
    shortTitle: string;
    visits: number;
    hearts: number;
    ratio: number;
    game?: Game;
}

export const RealtimeCommunitySection = memo(
    ({
        games,
        palette,
        onSelectGame,
    }: {
        games: Game[];
        palette: VjChartPalette;
        onSelectGame: (game: Game) => void;
    }) => {
        const { gameStatsMap } = useSpacetimeDB();
        const [sortBy, setSortBy] = useState<SortMetric>('visits');

        const gamesBySlug = useMemo(() => {
            const map = new Map<string, Game>();
            for (const g of games) {
                if (g.slug) map.set(g.slug, g);
            }
            return map;
        }, [games]);

        const communityStats = useMemo(() => {
            const allRows: RankedCommunityRow[] = [];
            let totalVisits = 0;
            let totalHearts = 0;
            let gamesWithTraffic = 0;

            for (const stat of Object.values(gameStatsMap)) {
                const visits = Number(stat.totalVisits) || 0;
                const hearts = Number(stat.totalHearts) || 0;
                totalVisits += visits;
                totalHearts += hearts;
                if (visits > 0 || hearts > 0) gamesWithTraffic += 1;

                const game = gamesBySlug.get(stat.gameSlug);
                if (!game && games.length > 0) continue;

                const title = game ? game.title : stat.gameSlug;
                const ratio = visits > 0 ? Math.round((hearts / visits) * 1000) / 10 : 0;

                allRows.push({
                    slug: stat.gameSlug,
                    title,
                    shortTitle: title.length > 18 ? `${title.slice(0, 18)}…` : title,
                    visits,
                    hearts,
                    ratio,
                    game,
                });
            }

            const sorted = [...allRows].sort((a, b) => {
                if (sortBy === 'hearts') return b.hearts - a.hearts || b.visits - a.visits;
                if (sortBy === 'ratio') {
                    // Require at least 5 visits so 1-visit 100% ratios don't skew the ranking
                    const aEligible = a.visits >= 5 ? 1 : 0;
                    const bEligible = b.visits >= 5 ? 1 : 0;
                    if (aEligible !== bEligible) return bEligible - aEligible;
                    return b.ratio - a.ratio || b.hearts - a.hearts;
                }
                return b.visits - a.visits || b.hearts - a.hearts;
            });

            const top12 = sorted.slice(0, 12);
            const scatterRows = allRows.filter((r) => r.visits > 0).slice(0, 60);

            return {
                top12,
                scatterRows,
                totalVisits,
                totalHearts,
                gamesWithTraffic,
                globalRatio:
                    totalVisits > 0 ? Math.round((totalHearts / totalVisits) * 1000) / 10 : 0,
            };
        }, [gameStatsMap, gamesBySlug, games.length, sortBy]);

        const barOption = useMemo<EChartsCoreOption>(() => {
            const labels = communityStats.top12.map((r) => r.shortTitle);
            const visits = communityStats.top12.map((r) => r.visits);
            const hearts = communityStats.top12.map((r) => r.hearts);
            const ratios = communityStats.top12.map((r) => r.ratio);

            return {
                tooltip: {
                    ...baseTooltipStyle(palette),
                    trigger: 'axis',
                    axisPointer: { type: 'shadow' },
                    formatter: (params: any) => {
                        const list = Array.isArray(params) ? params : [params];
                        const idx = list[0]?.dataIndex ?? 0;
                        const row = communityStats.top12[idx];
                        if (!row) return '';
                        return [
                            `<div style="font-weight:800;margin-bottom:6px;color:${palette.textStrong}">${escapeHtml(row.title)}</div>`,
                            `<div>Visitas: <strong style="color:${palette.cyan}">${row.visits.toLocaleString('es-VE')}</strong></div>`,
                            `<div>Me gusta: <strong style="color:${palette.red}">${row.hearts.toLocaleString('es-VE')}</strong></div>`,
                            `<div>Afinidad (likes/visita): <strong style="color:${palette.yellow}">${row.ratio}%</strong></div>`,
                            row.game
                                ? `<div style="margin-top:6px;font-size:12px;color:${palette.muted}">Clic para abrir ficha</div>`
                                : '',
                        ].join('');
                    },
                },
                legend: {
                    top: 0,
                    textStyle: { color: palette.text, fontSize: 12 },
                    itemGap: 18,
                },
                grid: { left: 48, right: 52, top: 44, bottom: 72 },
                xAxis: {
                    type: 'category',
                    data: labels,
                    axisLine: { lineStyle: { color: palette.border } },
                    axisLabel: {
                        ...baseAxisLabel(palette),
                        rotate: 28,
                        interval: 0,
                    },
                },
                yAxis: [
                    {
                        type: 'value',
                        name: 'Interacciones',
                        nameTextStyle: { color: palette.muted, fontSize: 12 },
                        splitLine: baseSplitLine(palette),
                        axisLabel: baseAxisLabel(palette),
                    },
                    {
                        type: 'value',
                        name: 'Afinidad %',
                        nameTextStyle: { color: palette.yellow, fontSize: 12 },
                        splitLine: { show: false },
                        axisLabel: {
                            ...baseAxisLabel(palette),
                            color: palette.yellow,
                            formatter: '{value}%',
                        },
                    },
                ],
                series: [
                    {
                        name: 'Visitas',
                        type: 'bar',
                        data: visits,
                        barMaxWidth: 26,
                        itemStyle: {
                            borderRadius: [4, 4, 0, 0],
                            color: createLinearGradient(
                                palette.blue,
                                withAlpha(palette.cyan, 0.75)
                            ),
                        },
                    },
                    {
                        name: 'Me gusta',
                        type: 'bar',
                        data: hearts,
                        barMaxWidth: 26,
                        itemStyle: {
                            borderRadius: [4, 4, 0, 0],
                            color: createLinearGradient(
                                palette.red,
                                withAlpha(palette.magenta, 0.75)
                            ),
                        },
                    },
                    {
                        name: 'Afinidad (%)',
                        type: 'line',
                        yAxisIndex: 1,
                        smooth: true,
                        symbol: 'circle',
                        symbolSize: 7,
                        data: ratios,
                        lineStyle: { color: palette.yellow, width: 2.5 },
                        itemStyle: {
                            color: palette.yellow,
                            borderColor: palette.background,
                            borderWidth: 2,
                        },
                    },
                ],
            };
        }, [communityStats.top12, palette]);

        const scatterOption = useMemo<EChartsCoreOption>(() => {
            const maxVisits = Math.max(1, ...communityStats.scatterRows.map((r) => r.visits));
            const points = communityStats.scatterRows.map((row) => ({
                value: [row.visits, row.hearts, row.ratio],
                row,
                symbolSize: Math.max(10, Math.min(34, 10 + (row.visits / maxVisits) * 24)),
                itemStyle: {
                    color:
                        row.ratio >= communityStats.globalRatio
                            ? withAlpha(palette.lime, 0.8)
                            : withAlpha(palette.cyan, 0.72),
                    borderColor:
                        row.ratio >= communityStats.globalRatio ? palette.lime : palette.cyan,
                    borderWidth: 1.5,
                },
            }));

            return {
                tooltip: {
                    ...baseTooltipStyle(palette),
                    trigger: 'item',
                    formatter: (params: any) => {
                        const row: RankedCommunityRow | undefined = params?.data?.row;
                        if (!row) return '';
                        return [
                            `<div style="font-weight:800;margin-bottom:4px;color:${palette.textStrong}">${escapeHtml(row.title)}</div>`,
                            `<div>Visitas: <strong style="color:${palette.cyan}">${row.visits.toLocaleString('es-VE')}</strong></div>`,
                            `<div>Me gusta: <strong style="color:${palette.red}">${row.hearts.toLocaleString('es-VE')}</strong></div>`,
                            `<div>Afinidad: <strong style="color:${palette.yellow}">${row.ratio}%</strong></div>`,
                        ].join('');
                    },
                },
                grid: { left: 48, right: 20, top: 24, bottom: 44 },
                xAxis: {
                    type: 'value',
                    name: 'Visitas',
                    nameLocation: 'middle',
                    nameGap: 26,
                    nameTextStyle: { color: palette.muted, fontSize: 12 },
                    splitLine: baseSplitLine(palette),
                    axisLabel: baseAxisLabel(palette),
                },
                yAxis: {
                    type: 'value',
                    name: 'Me gusta',
                    nameTextStyle: { color: palette.muted, fontSize: 12 },
                    splitLine: baseSplitLine(palette),
                    axisLabel: baseAxisLabel(palette),
                },
                series: [
                    {
                        type: 'scatter',
                        data: points,
                        emphasis: {
                            scale: 1.25,
                            itemStyle: {
                                borderColor: palette.yellow,
                                borderWidth: 2,
                            },
                        },
                    },
                ],
            };
        }, [communityStats.scatterRows, communityStats.globalRatio, palette]);

        const handleBarClick = useCallback(
            (params: any) => {
                const row = communityStats.top12[params?.dataIndex];
                if (row?.game) onSelectGame(row.game);
            },
            [communityStats.top12, onSelectGame]
        );

        const handleScatterClick = useCallback(
            (params: any) => {
                const row: RankedCommunityRow | undefined = params?.data?.row;
                if (row?.game) onSelectGame(row.game);
            },
            [onSelectGame]
        );

        const hasData = communityStats.top12.length > 0;

        return (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                <div className="xl:col-span-8">
                    <ChartCard
                        title="Juegos más activos en la comunidad"
                        subtitle="Visitas, me gusta y tasa de afinidad en tiempo real. Haz clic en cualquier barra para abrir su ficha."
                        badge={
                            hasData
                                ? `${communityStats.totalVisits.toLocaleString('es-VE')} visitas`
                                : 'Sincronizando'
                        }
                        headerActions={
                            <div
                                className="inline-flex rounded-vj-sm bg-vj-bg-deep/80 border border-vj-border p-0.5"
                                role="group"
                                aria-label="Ordenar ranking en vivo"
                            >
                                {(
                                    [
                                        { id: 'visits', label: 'Visitas' },
                                        { id: 'hearts', label: 'Me gusta' },
                                        { id: 'ratio', label: 'Afinidad' },
                                    ] as { id: SortMetric; label: string }[]
                                ).map((opt) => (
                                    <button
                                        key={opt.id}
                                        type="button"
                                        onClick={() => setSortBy(opt.id)}
                                        aria-pressed={sortBy === opt.id}
                                        className={`px-2.5 py-1.5 text-xs font-bold rounded-vj-sm transition-colors ${
                                            sortBy === opt.id
                                                ? 'bg-vj-yellow text-vj-ink'
                                                : 'text-vj-text-soft hover:text-vj-text'
                                        }`}
                                    >
                                        {opt.label}
                                    </button>
                                ))}
                            </div>
                        }
                        footer={
                            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-vj-text-soft">
                                <div className="inline-flex items-center gap-2 font-semibold">
                                    <span className="inline-grid *:[grid-area:1/1]">
                                        <span className="status status-primary animate-ping motion-reduce:animate-none" />
                                        <span className="status status-primary" />
                                    </span>
                                    <span>Datos en tiempo real vía SpacetimeDB</span>
                                </div>
                                {hasData && (
                                    <div className="flex flex-wrap items-center gap-4 tabular-nums">
                                        <span>
                                            Juegos con actividad:{' '}
                                            <strong className="text-vj-text">
                                                {communityStats.gamesWithTraffic}
                                            </strong>
                                        </span>
                                        <span>
                                            Total Me gusta:{' '}
                                            <strong className="text-vj-red">
                                                {communityStats.totalHearts.toLocaleString('es-VE')}
                                            </strong>
                                        </span>
                                        <span>
                                            Afinidad media:{' '}
                                            <strong className="text-vj-yellow">
                                                {communityStats.globalRatio}%
                                            </strong>
                                        </span>
                                    </div>
                                )}
                            </div>
                        }
                        dataLabels={communityStats.top12.map((r) => r.title)}
                        dataSeries={[
                            { label: 'Visitas', values: communityStats.top12.map((r) => r.visits) },
                            {
                                label: 'Me gusta',
                                values: communityStats.top12.map((r) => r.hearts),
                            },
                            {
                                label: 'Afinidad',
                                values: communityStats.top12.map((r) => `${r.ratio}%`),
                            },
                        ]}
                    >
                        {hasData ? (
                            <EChartCanvas
                                option={barOption}
                                heightClass="h-[360px]"
                                lazy={false}
                                interactiveCursor
                                onItemClick={handleBarClick}
                                ariaLabel="Gráfico combinado de visitas, me gusta y afinidad de los juegos más populares"
                            />
                        ) : (
                            <div className="h-[300px] flex flex-col items-center justify-center text-center px-6">
                                <p className="text-vj-text font-bold text-base">
                                    Esperando telemetría en vivo
                                </p>
                                <p className="text-vj-muted text-sm mt-1 max-w-md">
                                    Aún no hay visitas registradas para el alcance filtrado o la conexión en tiempo real se está sincronizando.
                                </p>
                            </div>
                        )}
                    </ChartCard>
                </div>

                <div className="xl:col-span-4">
                    <ChartCard
                        title="Mapa de afinidad"
                        subtitle="Correlación entre visitas y me gusta. Los nodos verdes superan la afinidad media."
                        badge={`${communityStats.globalRatio}% media`}
                    >
                        {communityStats.scatterRows.length > 0 ? (
                            <EChartCanvas
                                option={scatterOption}
                                heightClass="h-[360px]"
                                lazy={false}
                                interactiveCursor
                                onItemClick={handleScatterClick}
                                ariaLabel="Gráfico de dispersión comparando visitas contra me gusta por videojuego"
                            />
                        ) : (
                            <div className="h-[300px] flex items-center justify-center text-center text-vj-muted text-sm px-4">
                                Sin suficientes datos en vivo para graficar correlación.
                            </div>
                        )}
                    </ChartCard>
                </div>
            </div>
        );
    }
);
