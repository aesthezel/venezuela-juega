import { memo } from 'preact/compat';
import { useMemo, useState } from 'preact/hooks';
import { Game } from '@/types';
import {
    buildEnginePlatformHeatmap,
    buildMultiPlatformStats,
    countItems,
    formatPercent,
    isUnspecifiedEngine,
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

export const TechAndGenresSection = memo(
    ({ games, palette }: { games: Game[]; palette: VjChartPalette }) => {
        const [hideUnspecifiedEngines, setHideUnspecifiedEngines] = useState(true);
        const [genreView, setGenreView] = useState<'treemap' | 'bar'>('treemap');

        const engineData = useMemo(() => {
            const raw = Object.entries(countItems(games, 'engine'))
                .map(([label, value]) => ({ label, value }))
                .sort((a, b) => b.value - a.value);
            const unspecifiedCount = raw
                .filter((r) => isUnspecifiedEngine(r.label))
                .reduce((s, r) => s + r.value, 0);
            const filtered = hideUnspecifiedEngines
                ? raw.filter((r) => !isUnspecifiedEngine(r.label))
                : raw;
            const total = filtered.reduce((s, r) => s + r.value, 0);
            return {
                rows: filtered.slice(0, 12),
                allRows: filtered,
                total,
                unspecifiedCount,
            };
        }, [games, hideUnspecifiedEngines]);

        const platformRows = useMemo(
            () =>
                Object.entries(countItems(games, 'platform'))
                    .map(([label, value]) => ({ label, value }))
                    .sort((a, b) => b.value - a.value),
            [games]
        );

        const multiPlatform = useMemo(() => buildMultiPlatformStats(games), [games]);

        const genreRows = useMemo(
            () =>
                Object.entries(countItems(games, 'genre'))
                    .map(([label, value]) => ({ label, value }))
                    .sort((a, b) => b.value - a.value),
            [games]
        );

        const heatmap = useMemo(() => buildEnginePlatformHeatmap(games, 7, 6), [games]);

        const engineOption = useMemo<EChartsCoreOption>(() => {
            const rows = engineData.rows;
            return {
                tooltip: {
                    ...baseTooltipStyle(palette),
                    trigger: 'axis',
                    axisPointer: { type: 'shadow' },
                    formatter: (params: any) => {
                        const item = Array.isArray(params) ? params[0] : params;
                        const row = rows[item?.dataIndex ?? 0];
                        if (!row) return '';
                        return [
                            `<div style="font-weight:800;margin-bottom:4px;color:${palette.textStrong}">${escapeHtml(row.label)}</div>`,
                            `<div>Juegos: <strong style="color:${palette.magenta}">${row.value}</strong> (${formatPercent(row.value, engineData.total)})</div>`,
                        ].join('');
                    },
                },
                grid: { left: 126, right: 64, top: 12, bottom: 28 },
                xAxis: {
                    type: 'value',
                    splitLine: baseSplitLine(palette),
                    axisLabel: baseAxisLabel(palette),
                },
                yAxis: {
                    type: 'category',
                    inverse: true,
                    data: rows.map((r) =>
                        r.label.length > 18 ? `${r.label.slice(0, 18)}…` : r.label
                    ),
                    axisLine: { lineStyle: { color: palette.border } },
                    axisLabel: { ...baseAxisLabel(palette), color: palette.text },
                },
                series: [
                    {
                        name: 'Usos',
                        type: 'bar',
                        barMaxWidth: 22,
                        data: rows.map((r, idx) => ({
                            value: r.value,
                            itemStyle: {
                                borderRadius: [0, 4, 4, 0],
                                color:
                                    idx === 0
                                        ? createLinearGradient(
                                              palette.magenta,
                                              palette.yellow,
                                              'horizontal'
                                          )
                                        : createLinearGradient(
                                              withAlpha(palette.blue, 0.85),
                                              palette.magenta,
                                              'horizontal'
                                          ),
                            },
                        })),
                        label: {
                            show: true,
                            position: 'right',
                            color: palette.text,
                            fontSize: 12,
                            fontWeight: 600,
                            formatter: (params: any) => {
                                const val = Number(params.value) || 0;
                                return `${val} (${formatPercent(val, engineData.total)})`;
                            },
                        },
                    },
                ],
            };
        }, [engineData, palette]);

        const platformOption = useMemo<EChartsCoreOption>(() => {
            const rows = platformRows.slice(0, 12);
            return {
                tooltip: {
                    ...baseTooltipStyle(palette),
                    trigger: 'axis',
                    axisPointer: { type: 'shadow' },
                    formatter: (params: any) => {
                        const item = Array.isArray(params) ? params[0] : params;
                        const row = rows[item?.dataIndex ?? 0];
                        if (!row) return '';
                        return [
                            `<div style="font-weight:800;margin-bottom:4px;color:${palette.textStrong}">${escapeHtml(row.label)}</div>`,
                            `<div>Títulos: <strong style="color:${palette.cyan}">${row.value}</strong> (${formatPercent(row.value, games.length)} del catálogo)</div>`,
                        ].join('');
                    },
                },
                grid: { left: 42, right: 16, top: 24, bottom: 56 },
                xAxis: {
                    type: 'category',
                    data: rows.map((r) => r.label),
                    axisLine: { lineStyle: { color: palette.border } },
                    axisLabel: { ...baseAxisLabel(palette), rotate: 24, interval: 0 },
                },
                yAxis: {
                    type: 'value',
                    splitLine: baseSplitLine(palette),
                    axisLabel: baseAxisLabel(palette),
                },
                series: [
                    {
                        name: 'Lanzamientos',
                        type: 'bar',
                        barMaxWidth: 32,
                        data: rows.map((r, idx) => {
                            const baseColor = palette.series[idx % palette.series.length];
                            return {
                                value: r.value,
                                itemStyle: {
                                    borderRadius: [4, 4, 0, 0],
                                    color: createLinearGradient(
                                        baseColor,
                                        withAlpha(baseColor, 0.55)
                                    ),
                                },
                            };
                        }),
                        label: {
                            show: true,
                            position: 'top',
                            color: palette.text,
                            fontSize: 12,
                            fontWeight: 700,
                        },
                    },
                ],
            };
        }, [platformRows, games.length, palette]);

        const genreOption = useMemo<EChartsCoreOption>(() => {
            const topGenres = genreRows.slice(0, 20);
            const totalMentions = genreRows.reduce((s, r) => s + r.value, 0);

            if (genreView === 'bar') {
                const top14 = genreRows.slice(0, 14);
                return {
                    tooltip: {
                        ...baseTooltipStyle(palette),
                        trigger: 'axis',
                        axisPointer: { type: 'shadow' },
                        formatter: (params: any) => {
                            const item = Array.isArray(params) ? params[0] : params;
                            const row = top14[item?.dataIndex ?? 0];
                            if (!row) return '';
                            return [
                                `<div style="font-weight:800;margin-bottom:4px;color:${palette.textStrong}">${escapeHtml(row.label)}</div>`,
                                `<div>Juegos etiquetados: <strong style="color:${palette.lime}">${row.value}</strong> (${formatPercent(row.value, games.length)})</div>`,
                            ].join('');
                        },
                    },
                    grid: { left: 124, right: 48, top: 10, bottom: 26 },
                    xAxis: {
                        type: 'value',
                        splitLine: baseSplitLine(palette),
                        axisLabel: baseAxisLabel(palette),
                    },
                    yAxis: {
                        type: 'category',
                        inverse: true,
                        data: top14.map((r) => r.label),
                        axisLine: { lineStyle: { color: palette.border } },
                        axisLabel: { ...baseAxisLabel(palette), color: palette.text },
                    },
                    series: [
                        {
                            name: 'Juegos',
                            type: 'bar',
                            barMaxWidth: 20,
                            data: top14.map((r, idx) => ({
                                value: r.value,
                                itemStyle: {
                                    borderRadius: [0, 4, 4, 0],
                                    color: palette.series[idx % palette.series.length],
                                },
                            })),
                            label: {
                                show: true,
                                position: 'right',
                                color: palette.text,
                                fontSize: 12,
                                fontWeight: 700,
                            },
                        },
                    ],
                };
            }

            return {
                tooltip: {
                    ...baseTooltipStyle(palette),
                    formatter: (params: any) => {
                        const val = Number(params.value) || 0;
                        return [
                            `<div style="font-weight:800;margin-bottom:4px;color:${palette.textStrong}">${escapeHtml(params.name)}</div>`,
                            `<div>Títulos: <strong style="color:${palette.cyan}">${val}</strong></div>`,
                            `<div>Presencia en catálogo: <strong>${formatPercent(val, games.length)}</strong></div>`,
                            `<div style="font-size:12px;color:${palette.muted}">Cuota sobre etiquetas: ${formatPercent(val, totalMentions)}</div>`,
                        ].join('');
                    },
                },
                series: [
                    {
                        type: 'treemap',
                        left: 0,
                        right: 0,
                        top: 4,
                        bottom: 4,
                        roam: false,
                        nodeClick: false,
                        breadcrumb: { show: false },
                        itemStyle: {
                            borderColor: palette.bgDeep,
                            borderWidth: 2,
                            gapWidth: 2,
                            borderRadius: 4,
                        },
                        label: {
                            show: true,
                            formatter: '{b}\n{c}',
                            color: palette.bgDeep,
                            fontWeight: 600,
                            fontSize: 12,
                            fontFamily: "'Instrument Sans', system-ui, sans-serif",
                        },
                        data: topGenres.map((row, idx) => {
                            const fill = palette.series[idx % palette.series.length];
                            const darkLabel =
                                fill === palette.yellow ||
                                fill === palette.cyan ||
                                fill === palette.lime;
                            return {
                                name: row.label,
                                value: row.value,
                                itemStyle: { color: withAlpha(fill, 0.9) },
                                label: {
                                    color: darkLabel ? palette.bgDeep : palette.textStrong,
                                },
                            };
                        }),
                    },
                ],
            };
        }, [genreRows, genreView, games.length, palette]);

        const heatmapOption = useMemo<EChartsCoreOption>(() => {
            return {
                tooltip: {
                    ...baseTooltipStyle(palette),
                    position: 'top',
                    formatter: (params: any) => {
                        const [pIdx, eIdx, count] = params.value as [number, number, number];
                        const platform = heatmap.platforms[pIdx] || '';
                        const engine = heatmap.engines[eIdx] || '';
                        return [
                            `<div style="font-weight:800;margin-bottom:4px;color:${palette.textStrong}">${escapeHtml(engine)} × ${escapeHtml(platform)}</div>`,
                            `<div>Juegos combinados: <strong style="color:${palette.yellow}">${count}</strong></div>`,
                        ].join('');
                    },
                },
                grid: { left: 96, right: 16, top: 14, bottom: 64 },
                xAxis: {
                    type: 'category',
                    data: heatmap.platforms,
                    splitArea: { show: false },
                    axisLine: { lineStyle: { color: palette.border } },
                    axisLabel: { ...baseAxisLabel(palette), rotate: 20, interval: 0 },
                },
                yAxis: {
                    type: 'category',
                    inverse: true,
                    data: heatmap.engines,
                    axisLine: { lineStyle: { color: palette.border } },
                    axisLabel: { ...baseAxisLabel(palette), color: palette.text },
                },
                visualMap: {
                    min: 0,
                    max: Math.max(1, heatmap.maxValue),
                    calculable: false,
                    orient: 'horizontal',
                    left: 'center',
                    bottom: 0,
                    itemWidth: 12,
                    itemHeight: 110,
                    text: ['Alto', '0'],
                    textStyle: { color: palette.muted, fontSize: 12 },
                    inRange: {
                        color: [
                            withAlpha(palette.surface2, 0.9),
                            withAlpha(palette.blue, 0.55),
                            withAlpha(palette.cyan, 0.8),
                            palette.yellow,
                        ],
                    },
                },
                series: [
                    {
                        name: 'Motor × Plataforma',
                        type: 'heatmap',
                        data: heatmap.cells,
                        itemStyle: {
                            borderColor: palette.bgDeep,
                            borderWidth: 2,
                            borderRadius: 4,
                        },
                        label: {
                            show: true,
                            fontSize: 12,
                            fontWeight: 600,
                            formatter: (params: any) => {
                                const val = params.value[2];
                                return val > 0 ? String(val) : '·';
                            },
                            color: palette.textStrong,
                        },
                    },
                ],
            };
        }, [heatmap, palette]);

        return (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                <div className="xl:col-span-6">
                    <ChartCard
                        title="Motores gráficos más utilizados"
                        subtitle="Cuota calculada sobre los motores visibles en este panel."
                        badge={`${engineData.allRows.length} motores`}
                        headerActions={
                            engineData.unspecifiedCount > 0 ? (
                                <button
                                    type="button"
                                    onClick={() => setHideUnspecifiedEngines((prev) => !prev)}
                                    aria-pressed={hideUnspecifiedEngines}
                                    className={`px-3 py-1.5 rounded-vj-sm text-xs font-bold border transition-colors ${
                                        hideUnspecifiedEngines
                                            ? 'bg-vj-cyan/15 border-vj-cyan text-vj-cyan'
                                            : 'bg-vj-bg-deep/60 border-vj-border text-vj-text-soft hover:text-vj-text'
                                    }`}
                                >
                                    {hideUnspecifiedEngines
                                        ? `Sin especificar ocultos (${engineData.unspecifiedCount})`
                                        : 'Ocultar sin especificar'}
                                </button>
                            ) : undefined
                        }
                        dataLabels={engineData.allRows.map((r) => r.label)}
                        dataSeries={[
                            { label: 'Juegos', values: engineData.allRows.map((r) => r.value) },
                        ]}
                        showTableShare
                        tableShareTotal={engineData.total}
                    >
                        <EChartCanvas
                            option={engineOption}
                            heightClass="h-[360px]"
                            ariaLabel="Ranking horizontal de motores de videojuegos más utilizados"
                        />
                    </ChartCard>
                </div>

                <div className="xl:col-span-6">
                    <ChartCard
                        title="Lanzamientos por plataforma"
                        subtitle="Presencia por sistema operativo, consola o navegador (un juego puede estar en varias)."
                        badge={`${multiPlatform.avgPlatforms.toFixed(2)} plat./juego`}
                        footer={
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-vj-text-soft tabular-nums">
                                <span>
                                    Exclusivos (1 plat.):{' '}
                                    <strong className="text-vj-text">
                                        {multiPlatform.exclusive} (
                                        {formatPercent(multiPlatform.exclusive, games.length)})
                                    </strong>
                                </span>
                                <span>
                                    Multiplataforma (2+):{' '}
                                    <strong className="text-vj-cyan">
                                        {multiPlatform.multiPlatform} (
                                        {formatPercent(multiPlatform.multiPlatform, games.length)})
                                    </strong>
                                </span>
                            </div>
                        }
                        dataLabels={platformRows.map((r) => r.label)}
                        dataSeries={[
                            { label: 'Lanzamientos', values: platformRows.map((r) => r.value) },
                        ]}
                        showTableShare
                        tableShareTotal={games.length}
                    >
                        <EChartCanvas
                            option={platformOption}
                            heightClass="h-[360px]"
                            ariaLabel="Gráfico de barras de videojuegos disponibles por plataforma"
                        />
                    </ChartCard>
                </div>

                <div className="xl:col-span-7">
                    <ChartCard
                        title="Mapa de géneros del catálogo"
                        subtitle="Top 20 géneros por volumen proporcional. Alterna a barras si prefieres comparación exacta."
                        badge={`${genreRows.length} géneros únicos`}
                        headerActions={
                            <div
                                className="inline-flex rounded-vj-sm bg-vj-bg-deep/80 border border-vj-border p-0.5"
                                role="group"
                                aria-label="Tipo de gráfico para géneros"
                            >
                                <button
                                    type="button"
                                    onClick={() => setGenreView('treemap')}
                                    aria-pressed={genreView === 'treemap'}
                                    className={`px-2.5 py-1.5 text-xs font-bold rounded-vj-sm transition-colors ${
                                        genreView === 'treemap'
                                            ? 'bg-vj-yellow text-vj-ink'
                                            : 'text-vj-text-soft hover:text-vj-text'
                                    }`}
                                >
                                    Treemap
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setGenreView('bar')}
                                    aria-pressed={genreView === 'bar'}
                                    className={`px-2.5 py-1.5 text-xs font-bold rounded-vj-sm transition-colors ${
                                        genreView === 'bar'
                                            ? 'bg-vj-yellow text-vj-ink'
                                            : 'text-vj-text-soft hover:text-vj-text'
                                    }`}
                                >
                                    Barras
                                </button>
                            </div>
                        }
                        dataLabels={genreRows.slice(0, 25).map((r) => r.label)}
                        dataSeries={[
                            {
                                label: 'Juegos',
                                values: genreRows.slice(0, 25).map((r) => r.value),
                            },
                        ]}
                        showTableShare
                        tableShareTotal={games.length}
                    >
                        <EChartCanvas
                            option={genreOption}
                            heightClass="h-[370px]"
                            ariaLabel="Mapa proporcional de distribución por géneros de videojuegos"
                        />
                    </ChartCard>
                </div>

                <div className="xl:col-span-5">
                    <ChartCard
                        title="Cruce técnico: Motor × Plataforma"
                        subtitle="Densidad de juegos combinando los principales motores declarados y plataformas destino."
                        dataLabels={heatmap.engines}
                        dataSeries={heatmap.platforms.map((platform, pIdx) => ({
                            label: platform,
                            values: heatmap.engines.map((_, eIdx) => {
                                const cell = heatmap.cells.find(
                                    ([cP, cE]) => cP === pIdx && cE === eIdx
                                );
                                return cell ? cell[2] : 0;
                            }),
                        }))}
                    >
                        {heatmap.engines.length > 0 && heatmap.platforms.length > 0 ? (
                            <EChartCanvas
                                option={heatmapOption}
                                heightClass="h-[370px]"
                                ariaLabel="Mapa de calor cruzando motores gráficos con plataformas de publicación"
                            />
                        ) : (
                            <div className="h-[300px] flex items-center justify-center text-vj-muted text-sm">
                                Sin datos suficientes de motores declarados para construir la matriz.
                            </div>
                        )}
                    </ChartCard>
                </div>
            </div>
        );
    }
);
