import { memo } from 'preact/compat';
import { useMemo } from 'preact/hooks';
import { Game } from '@/types';
import {
    buildLanguageStats,
    buildPublishingAndHealth,
    buildStoreStats,
    formatPercent,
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

export const DistributionAndHealthSection = memo(
    ({ games, palette }: { games: Game[]; palette: VjChartPalette }) => {
        const storeStats = useMemo(() => buildStoreStats(games), [games]);
        const languageStats = useMemo(() => buildLanguageStats(games), [games]);
        const health = useMemo(() => buildPublishingAndHealth(games), [games]);

        const storeOption = useMemo<EChartsCoreOption>(() => {
            const rows = storeStats.rows.slice(0, 10);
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
                            `<div>Juegos listados: <strong style="color:${palette.lime}">${row.value}</strong> (${formatPercent(row.value, games.length)} del total)</div>`,
                        ].join('');
                    },
                },
                grid: { left: 132, right: 56, top: 12, bottom: 26 },
                xAxis: {
                    type: 'value',
                    splitLine: baseSplitLine(palette),
                    axisLabel: baseAxisLabel(palette),
                },
                yAxis: {
                    type: 'category',
                    inverse: true,
                    data: rows.map((r) => r.label),
                    axisLine: { lineStyle: { color: palette.border } },
                    axisLabel: { ...baseAxisLabel(palette), color: palette.text },
                },
                series: [
                    {
                        name: 'Juegos',
                        type: 'bar',
                        barMaxWidth: 22,
                        data: rows.map((r, idx) => ({
                            value: r.value,
                            itemStyle: {
                                borderRadius: [0, 4, 4, 0],
                                color:
                                    idx === 0
                                        ? createLinearGradient(
                                              palette.cyan,
                                              palette.lime,
                                              'horizontal'
                                          )
                                        : createLinearGradient(
                                              withAlpha(palette.blue, 0.85),
                                              palette.cyan,
                                              'horizontal'
                                          ),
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
        }, [storeStats, games.length, palette]);

        const languageOption = useMemo<EChartsCoreOption>(() => {
            const rows = languageStats.rows.slice(0, 12);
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
                            `<div>Juegos disponibles: <strong style="color:${palette.yellow}">${row.value}</strong> (${formatPercent(row.value, games.length)})</div>`,
                        ].join('');
                    },
                },
                grid: { left: 120, right: 56, top: 12, bottom: 26 },
                xAxis: {
                    type: 'value',
                    splitLine: baseSplitLine(palette),
                    axisLabel: baseAxisLabel(palette),
                },
                yAxis: {
                    type: 'category',
                    inverse: true,
                    data: rows.map((r) => r.label),
                    axisLine: { lineStyle: { color: palette.border } },
                    axisLabel: { ...baseAxisLabel(palette), color: palette.text },
                },
                series: [
                    {
                        name: 'Idioma',
                        type: 'bar',
                        barMaxWidth: 20,
                        data: rows.map((r, idx) => ({
                            value: r.value,
                            itemStyle: {
                                borderRadius: [0, 4, 4, 0],
                                color: createLinearGradient(
                                    withAlpha(palette.yellow, idx < 2 ? 0.95 : 0.72),
                                    withAlpha(palette.red, idx < 2 ? 0.85 : 0.55),
                                    'horizontal'
                                ),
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
        }, [languageStats, games.length, palette]);

        const publishingOption = useMemo<EChartsCoreOption>(() => {
            const slices = [
                {
                    name: 'Autopublicado',
                    value: health.selfPublished,
                    itemStyle: { color: palette.cyan },
                },
                {
                    name: 'Con publisher externo',
                    value: health.externalPublisher,
                    itemStyle: { color: palette.yellow },
                },
                {
                    name: 'Sin publisher declarado',
                    value: health.unspecified,
                    itemStyle: { color: palette.border },
                },
            ].filter((s) => s.value > 0);

            return {
                tooltip: {
                    ...baseTooltipStyle(palette),
                    trigger: 'item',
                    formatter: (params: any) =>
                        `<strong>${escapeHtml(params.name)}</strong>: ${params.value} (${formatPercent(Number(params.value) || 0, games.length)})`,
                },
                legend: {
                    bottom: 0,
                    textStyle: { color: palette.text, fontSize: 12 },
                    itemGap: 14,
                },
                series: [
                    {
                        type: 'pie',
                        radius: ['48%', '74%'],
                        center: ['50%', '43%'],
                        padAngle: 3,
                        itemStyle: {
                            borderRadius: 5,
                            borderColor: palette.surface,
                            borderWidth: 2,
                        },
                        label: {
                            show: true,
                            formatter: '{d}%',
                            color: palette.textStrong,
                            fontWeight: 700,
                            fontSize: 12,
                        },
                        data: slices,
                    },
                ],
            };
        }, [health, games.length, palette]);

        return (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                <div className="xl:col-span-6">
                    <ChartCard
                        title="Tiendas y canales de distribución"
                        subtitle="Plataformas digitales donde se pueden descargar o comprar los juegos registrados."
                        badge={`${storeStats.totalListings} enlaces`}
                        footer={
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-vj-text-soft tabular-nums">
                                <span>
                                    Con tienda:{' '}
                                    <strong className="text-vj-lime">
                                        {storeStats.gamesWithStore} (
                                        {formatPercent(storeStats.gamesWithStore, games.length)})
                                    </strong>
                                </span>
                                <span>
                                    En 2+ tiendas:{' '}
                                    <strong className="text-vj-cyan">
                                        {storeStats.multiStoreGames}
                                    </strong>
                                </span>
                            </div>
                        }
                        dataLabels={storeStats.rows.map((r) => r.label)}
                        dataSeries={[
                            { label: 'Juegos', values: storeStats.rows.map((r) => r.value) },
                        ]}
                        showTableShare
                        tableShareTotal={games.length}
                    >
                        {storeStats.rows.length > 0 ? (
                            <EChartCanvas
                                option={storeOption}
                                heightClass="h-[340px]"
                                ariaLabel="Gráfico horizontal de tiendas donde están publicados los videojuegos"
                            />
                        ) : (
                            <div className="h-[280px] flex items-center justify-center text-vj-muted text-sm">
                                No hay tiendas registradas para este filtro.
                            </div>
                        )}
                    </ChartCard>
                </div>

                <div className="xl:col-span-6">
                    <ChartCard
                        title="Idiomas y alcance internacional"
                        subtitle="Localización declarada en el archivo (variantes ortográficas normalizadas)."
                        badge={`${languageStats.rows.length} idiomas`}
                        footer={
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-vj-text-soft tabular-nums">
                                <span>
                                    Multilingüe (2+):{' '}
                                    <strong className="text-vj-yellow">
                                        {languageStats.multilingualCount} (
                                        {formatPercent(
                                            languageStats.multilingualCount,
                                            games.length
                                        )}
                                        )
                                    </strong>
                                </span>
                                <span>
                                    Políglotas (4+ idiomas):{' '}
                                    <strong className="text-vj-cyan">
                                        {languageStats.polyglotCount}
                                    </strong>
                                </span>
                            </div>
                        }
                        dataLabels={languageStats.rows.map((r) => r.label)}
                        dataSeries={[
                            { label: 'Juegos', values: languageStats.rows.map((r) => r.value) },
                        ]}
                        showTableShare
                        tableShareTotal={games.length}
                    >
                        {languageStats.rows.length > 0 ? (
                            <EChartCanvas
                                option={languageOption}
                                heightClass="h-[340px]"
                                ariaLabel="Gráfico horizontal de idiomas disponibles en los videojuegos"
                            />
                        ) : (
                            <div className="h-[280px] flex items-center justify-center text-vj-muted text-sm">
                                Sin idiomas registrados en este filtro.
                            </div>
                        )}
                    </ChartCard>
                </div>

                <div className="xl:col-span-7">
                    <ChartCard
                        title="Completitud y riqueza multimedia de fichas"
                        subtitle="Porcentaje de videojuegos que cuentan con recursos clave de documentación y distribución."
                        dataLabels={health.indicators.map((i) => i.label)}
                        dataSeries={[
                            { label: 'Juegos', values: health.indicators.map((i) => i.count) },
                            {
                                label: 'Cobertura',
                                values: health.indicators.map((i) => `${i.pct}%`),
                            },
                        ]}
                    >
                        <div className="space-y-4 py-1">
                            {health.indicators.map((item) => {
                                const barColor = palette[item.colorKey];
                                return (
                                    <div key={item.key}>
                                        <div className="flex items-baseline justify-between gap-3 text-sm mb-1.5">
                                            <span className="font-bold text-vj-text">
                                                {item.label}
                                            </span>
                                            <span className="text-xs font-bold tabular-nums text-vj-text-soft">
                                                <strong className="text-vj-text text-sm">
                                                    {item.pct}%
                                                </strong>{' '}
                                                ({item.count} / {item.total})
                                            </span>
                                        </div>
                                        <div className="w-full h-2.5 rounded-vj-sm bg-vj-bg-deep border border-vj-border/50 overflow-hidden">
                                            <div
                                                className="h-full rounded-vj-sm transition-colors duration-500"
                                                style={{
                                                    width: `${Math.min(100, item.pct)}%`,
                                                    backgroundColor: barColor,
                                                }}
                                            />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </ChartCard>
                </div>

                <div className="xl:col-span-5">
                    <ChartCard
                        title="Modelo de publicación y financiamiento"
                        subtitle="Proporción entre títulos autopublicados por su propio equipo y aquellos con publisher externo."
                        badge={
                            health.funded > 0
                                ? `${health.funded} financiados`
                                : 'Auto-sostenido'
                        }
                        dataLabels={[
                            'Autopublicado',
                            'Con publisher externo',
                            'Sin publisher declarado',
                        ]}
                        dataSeries={[
                            {
                                label: 'Juegos',
                                values: [
                                    health.selfPublished,
                                    health.externalPublisher,
                                    health.unspecified,
                                ],
                            },
                        ]}
                        showTableShare
                        tableShareTotal={games.length}
                    >
                        <EChartCanvas
                            option={publishingOption}
                            heightClass="h-[290px]"
                            ariaLabel="Proporción de videojuegos autopublicados versus con publisher externo"
                        />
                    </ChartCard>
                </div>
            </div>
        );
    }
);
