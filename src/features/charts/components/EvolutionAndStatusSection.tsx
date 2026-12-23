import { memo } from 'preact/compat';
import { useMemo, useState } from 'preact/hooks';
import { Game, GameStatus } from '@/types';
import {
    buildOriginStatusMatrix,
    buildTimelineBreakdown,
    countStatuses,
    formatPercent,
    STATUS_ORDER,
} from '../analytics';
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

export const EvolutionAndStatusSection = memo(
    ({
        games,
        jamKeySet,
        palette,
    }: {
        games: Game[];
        jamKeySet: Set<string>;
        palette: VjChartPalette;
    }) => {
        const [showCumulative, setShowCumulative] = useState(true);
        const [originMode, setOriginMode] = useState<'count' | 'percent'>('count');

        const timeline = useMemo(
            () => buildTimelineBreakdown(games, jamKeySet),
            [games, jamKeySet]
        );

        const statusRows = useMemo(() => {
            const raw = countStatuses(games);
            return Object.entries(raw)
                .map(([label, value]) => ({ label, value }))
                .sort(
                    (a, b) =>
                        STATUS_ORDER.indexOf(a.label as GameStatus) -
                        STATUS_ORDER.indexOf(b.label as GameStatus)
                );
        }, [games]);

        const originMatrix = useMemo(() => buildOriginStatusMatrix(games), [games]);

        const timelineOption = useMemo<EChartsCoreOption>(() => {
            const years = timeline.points.map((p) => p.year);
            const hasJams = timeline.points.some((p) => p.jams > 0);
            const hasCatalog = timeline.points.some((p) => p.catalog > 0);
            const series: any[] = [];

            if (hasCatalog) {
                series.push({
                    name: 'Catálogo principal',
                    type: 'bar',
                    stack: 'yearly',
                    barMaxWidth: 24,
                    data: timeline.points.map((p) => p.catalog),
                    itemStyle: {
                        borderRadius: hasJams ? [0, 0, 0, 0] : [4, 4, 0, 0],
                        color: createLinearGradient(
                            palette.cyan,
                            withAlpha(palette.blue, 0.8)
                        ),
                    },
                });
            }

            if (hasJams) {
                series.push({
                    name: 'Game Jams',
                    type: 'bar',
                    stack: 'yearly',
                    barMaxWidth: 24,
                    data: timeline.points.map((p) => p.jams),
                    itemStyle: {
                        borderRadius: [4, 4, 0, 0],
                        color: createLinearGradient(
                            palette.magenta,
                            withAlpha(palette.red, 0.8)
                        ),
                    },
                });
            }

            if (showCumulative) {
                series.push({
                    name: 'Acumulado histórico',
                    type: 'line',
                    yAxisIndex: 1,
                    smooth: true,
                    symbol: 'circle',
                    symbolSize: 6,
                    data: timeline.points.map((p) => p.cumulative),
                    lineStyle: { color: palette.yellow, width: 2.5 },
                    itemStyle: {
                        color: palette.yellow,
                        borderColor: palette.background,
                        borderWidth: 2,
                    },
                    areaStyle: {
                        color: createLinearGradient(
                            withAlpha(palette.yellow, 0.16),
                            withAlpha(palette.yellow, 0.01)
                        ),
                    },
                });
            }

            return {
                tooltip: {
                    ...baseTooltipStyle(palette),
                    trigger: 'axis',
                    axisPointer: { type: 'cross' },
                    formatter: (params: any) => {
                        const list = Array.isArray(params) ? params : [params];
                        const idx = list[0]?.dataIndex ?? 0;
                        const point = timeline.points[idx];
                        if (!point) return '';
                        return [
                            `<div style="font-weight:800;margin-bottom:6px;color:${palette.textStrong}">Año ${escapeHtml(point.year)}</div>`,
                            `<div>Total del año: <strong style="color:${palette.textStrong}">${point.total}</strong></div>`,
                            hasCatalog
                                ? `<div>Catálogo principal: <strong style="color:${palette.cyan}">${point.catalog}</strong></div>`
                                : '',
                            hasJams
                                ? `<div>Game Jams: <strong style="color:${palette.magenta}">${point.jams}</strong></div>`
                                : '',
                            `<div>Acumulado histórico: <strong style="color:${palette.yellow}">${point.cumulative}</strong></div>`,
                        ].join('');
                    },
                },
                legend: {
                    top: 0,
                    textStyle: { color: palette.text, fontSize: 12 },
                    itemGap: 16,
                },
                grid: { left: 46, right: showCumulative ? 54 : 20, top: 44, bottom: 72 },
                dataZoom:
                    years.length > 8
                        ? [
                              { type: 'inside', start: 0, end: 100 },
                              {
                                  type: 'slider',
                                  height: 22,
                                  bottom: 10,
                                  borderColor: palette.border,
                                  backgroundColor: withAlpha(palette.bgDeep, 0.7),
                                  fillerColor: withAlpha(palette.cyan, 0.18),
                                  handleStyle: { color: palette.yellow, borderColor: palette.yellow },
                                  textStyle: { color: palette.muted, fontSize: 12 },
                              },
                          ]
                        : undefined,
                xAxis: {
                    type: 'category',
                    data: years,
                    axisLine: { lineStyle: { color: palette.border } },
                    axisLabel: baseAxisLabel(palette),
                },
                yAxis: [
                    {
                        type: 'value',
                        name: 'Por año',
                        nameTextStyle: { color: palette.muted, fontSize: 12 },
                        splitLine: baseSplitLine(palette),
                        axisLabel: baseAxisLabel(palette),
                    },
                    {
                        type: 'value',
                        show: showCumulative,
                        name: 'Acumulado',
                        nameTextStyle: { color: palette.yellow, fontSize: 12 },
                        splitLine: { show: false },
                        axisLabel: { ...baseAxisLabel(palette), color: palette.yellow },
                    },
                ],
                series,
            };
        }, [timeline, palette, showCumulative]);

        const statusOption = useMemo<EChartsCoreOption>(() => {
            const total = games.length;
            return {
                tooltip: {
                    ...baseTooltipStyle(palette),
                    trigger: 'item',
                    formatter: (params: any) => {
                        const val = Number(params.value) || 0;
                        return [
                            `<div style="font-weight:800;margin-bottom:4px;color:${palette.textStrong}">${escapeHtml(params.name)}</div>`,
                            `<div>Juegos: <strong style="color:${palette.cyan}">${val}</strong> (${formatPercent(val, total)})</div>`,
                        ].join('');
                    },
                },
                series: [
                    {
                        name: 'Estado',
                        type: 'pie',
                        radius: ['52%', '78%'],
                        center: ['50%', '48%'],
                        avoidLabelOverlap: true,
                        padAngle: 2,
                        itemStyle: {
                            borderRadius: 5,
                            borderColor: palette.surface,
                            borderWidth: 2,
                        },
                        label: {
                            show: true,
                            position: 'center',
                            formatter: `{total|${total}}\n{sub|juegos}`,
                            rich: {
                                total: {
                                    fontSize: 28,
                                    fontWeight: 600,
                                    color: palette.textStrong,
                                    fontFamily: "'IBM Plex Mono', ui-monospace, monospace",
                                    lineHeight: 32,
                                },
                                sub: {
                                    fontSize: 12,
                                    fontWeight: 500,
                                    color: palette.muted,
                                    fontFamily: "'Instrument Sans', system-ui, sans-serif",
                                },
                            },
                        },
                        emphasis: {
                            scale: true,
                            scaleSize: 6,
                        },
                        labelLine: { show: false },
                        data: statusRows.map((row) => ({
                            name: row.label,
                            value: row.value,
                            itemStyle: {
                                color:
                                    palette.status[row.label as GameStatus] || palette.text,
                            },
                        })),
                    },
                ],
            };
        }, [statusRows, games.length, palette]);

        const originMatrixOption = useMemo<EChartsCoreOption>(() => {
            const origins = originMatrix.origins;
            const series = originMatrix.groups
                .filter((g) => g.counts.some((c) => c > 0))
                .map((group) => {
                    const color = palette[group.colorKey];
                    const data = group.counts.map((count, i) => {
                        if (originMode === 'percent') {
                            const rowTotal = originMatrix.totals[i] || 1;
                            return Math.round((count / rowTotal) * 1000) / 10;
                        }
                        return count;
                    });
                    return {
                        name: group.label,
                        type: 'bar',
                        stack: 'origin',
                        barMaxWidth: 28,
                        data,
                        itemStyle: { color },
                    };
                });

            return {
                tooltip: {
                    ...baseTooltipStyle(palette),
                    trigger: 'axis',
                    axisPointer: { type: 'shadow' },
                    formatter: (params: any) => {
                        const list = Array.isArray(params) ? params : [params];
                        const idx = list[0]?.dataIndex ?? 0;
                        const origin = origins[idx] || '';
                        const rowTotal = originMatrix.totals[idx] || 0;
                        const lines = [
                            `<div style="font-weight:800;margin-bottom:6px;color:${palette.textStrong}">${escapeHtml(origin)} (${rowTotal})</div>`,
                        ];
                        for (const item of list) {
                            const group = originMatrix.groups.find(
                                (g) => g.label === item.seriesName
                            );
                            const rawCount = group ? group.counts[idx] : 0;
                            if (rawCount <= 0) continue;
                            lines.push(
                                `<div>${item.marker} ${escapeHtml(item.seriesName)}: <strong>${rawCount}</strong> (${formatPercent(rawCount, rowTotal)})</div>`
                            );
                        }
                        return lines.join('');
                    },
                },
                legend: {
                    top: 0,
                    textStyle: { color: palette.text, fontSize: 12 },
                    itemGap: 14,
                },
                grid: { left: 136, right: 28, top: 44, bottom: 30 },
                xAxis: {
                    type: 'value',
                    max: originMode === 'percent' ? 100 : undefined,
                    splitLine: baseSplitLine(palette),
                    axisLabel: {
                        ...baseAxisLabel(palette),
                        formatter: originMode === 'percent' ? '{value}%' : '{value}',
                    },
                },
                yAxis: {
                    type: 'category',
                    inverse: true,
                    data: origins,
                    axisLine: { lineStyle: { color: palette.border } },
                    axisLabel: { ...baseAxisLabel(palette), color: palette.text },
                },
                series,
            };
        }, [originMatrix, originMode, palette]);

        return (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                <div className="xl:col-span-8">
                    <ChartCard
                        title="Evolución histórica de lanzamientos"
                        subtitle="Desglose anual entre catálogo principal y game jams. Arrastra la barra inferior para hacer zoom por período."
                        badge={
                            timeline.peakYear
                                ? `Pico: ${timeline.peakYear} (${timeline.peakCount})`
                                : undefined
                        }
                        headerActions={
                            <button
                                type="button"
                                onClick={() => setShowCumulative((prev) => !prev)}
                                aria-pressed={showCumulative}
                                className={`px-3 py-1.5 rounded-vj-sm text-xs font-bold border transition-colors ${
                                    showCumulative
                                        ? 'bg-vj-yellow/15 border-vj-yellow text-vj-yellow'
                                        : 'bg-vj-bg-deep/60 border-vj-border text-vj-text-soft hover:text-vj-text'
                                }`}
                            >
                                {showCumulative ? 'Ocultar acumulado' : 'Ver acumulado'}
                            </button>
                        }
                        footer={
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-vj-muted tabular-nums">
                                <span>
                                    Período registrado:{' '}
                                    <strong className="text-vj-text">
                                        {timeline.earliestYear && timeline.latestYear
                                            ? `${timeline.earliestYear} – ${timeline.latestYear}`
                                            : 'Sin fechas'}
                                    </strong>
                                </span>
                                <span>
                                    Con fecha: <strong className="text-vj-text">{timeline.datedGames}</strong>
                                    {timeline.undatedGames > 0 && (
                                        <> · Sin fecha exacta: {timeline.undatedGames}</>
                                    )}
                                </span>
                            </div>
                        }
                        dataLabels={timeline.points.map((p) => p.year)}
                        dataSeries={[
                            { label: 'Catálogo', values: timeline.points.map((p) => p.catalog) },
                            { label: 'Game Jams', values: timeline.points.map((p) => p.jams) },
                            { label: 'Total Año', values: timeline.points.map((p) => p.total) },
                            {
                                label: 'Acumulado',
                                values: timeline.points.map((p) => p.cumulative),
                            },
                        ]}
                    >
                        {timeline.points.length > 0 ? (
                            <EChartCanvas
                                option={timelineOption}
                                heightClass="h-[360px]"
                                lazy={false}
                                ariaLabel="Gráfico evolutivo de videojuegos lanzados por año dividido entre catálogo y game jams"
                            />
                        ) : (
                            <div className="h-[300px] flex items-center justify-center text-vj-muted text-sm">
                                No hay juegos con fecha válida en el filtro actual.
                            </div>
                        )}
                    </ChartCard>
                </div>

                <div className="xl:col-span-4">
                    <ChartCard
                        title="Estados de desarrollo"
                        subtitle="Ciclo de vida actual de todos los títulos analizados."
                        dataLabels={statusRows.map((r) => r.label)}
                        dataSeries={[{ label: 'Juegos', values: statusRows.map((r) => r.value) }]}
                        showTableShare
                        tableShareTotal={games.length}
                    >
                        <EChartCanvas
                            option={statusOption}
                            heightClass="h-[250px]"
                            lazy={false}
                            ariaLabel="Distribución de videojuegos según su estado de desarrollo"
                        />
                        <ul className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs tabular-nums">
                            {statusRows.map((row) => (
                                <li
                                    key={row.label}
                                    className="flex items-center justify-between gap-2 py-0.5 border-b border-vj-border/30 last:border-b-0"
                                >
                                    <span className="inline-flex items-center gap-1.5 min-w-0 text-vj-text-soft">
                                        <span
                                            className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                                            style={{
                                                backgroundColor:
                                                    palette.status[row.label as GameStatus] ||
                                                    palette.text,
                                            }}
                                            aria-hidden="true"
                                        />
                                        <span className="truncate">{row.label}</span>
                                    </span>
                                    <span className="font-bold text-vj-text flex-shrink-0">
                                        {row.value}{' '}
                                        <span className="text-vj-muted font-normal">
                                            ({formatPercent(row.value, games.length)})
                                        </span>
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </ChartCard>
                </div>

                <div className="xl:col-span-12">
                    <ChartCard
                        title="Matriz de madurez: Origen × Estado de desarrollo"
                        subtitle="Compara qué proporción de proyectos nacidos en casa, en game jams, por contrato o tesis logran lanzarse."
                        headerActions={
                            <div
                                className="inline-flex rounded-vj-sm bg-vj-bg-deep/80 border border-vj-border p-0.5"
                                role="group"
                                aria-label="Modo de visualización de origen por estado"
                            >
                                <button
                                    type="button"
                                    onClick={() => setOriginMode('count')}
                                    aria-pressed={originMode === 'count'}
                                    className={`px-2.5 py-1.5 text-xs font-bold rounded-vj-sm transition-colors ${
                                        originMode === 'count'
                                            ? 'bg-vj-yellow text-vj-ink'
                                            : 'text-vj-text-soft hover:text-vj-text'
                                    }`}
                                >
                                    Cantidad
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setOriginMode('percent')}
                                    aria-pressed={originMode === 'percent'}
                                    className={`px-2.5 py-1.5 text-xs font-bold rounded-vj-sm transition-colors ${
                                        originMode === 'percent'
                                            ? 'bg-vj-yellow text-vj-ink'
                                            : 'text-vj-text-soft hover:text-vj-text'
                                    }`}
                                >
                                    Proporción %
                                </button>
                            </div>
                        }
                        dataLabels={originMatrix.origins}
                        dataSeries={[
                            ...originMatrix.groups
                                .filter((g) => g.counts.some((c) => c > 0))
                                .map((g) => ({ label: g.label, values: g.counts })),
                            { label: 'Total', values: originMatrix.totals },
                        ]}
                    >
                        <EChartCanvas
                            option={originMatrixOption}
                            heightClass="h-[300px]"
                            ariaLabel="Barras apiladas mostrando el estado de desarrollo según el origen de cada videojuego"
                        />
                    </ChartCard>
                </div>
            </div>
        );
    }
);
