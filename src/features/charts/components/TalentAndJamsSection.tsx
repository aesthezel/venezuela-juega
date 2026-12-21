import { memo } from 'preact/compat';
import { useCallback, useMemo } from 'preact/hooks';
import { route } from 'preact-router';
import { Game, JamSettingRow } from '@/types';
import {
    buildDeveloperAnalytics,
    buildJamEcosystem,
    buildTeamSizeDistribution,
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

export const TalentAndJamsSection = memo(
    ({
        games,
        jamKeySet,
        jamSettings,
        palette,
    }: {
        games: Game[];
        jamKeySet: Set<string>;
        jamSettings: JamSettingRow[];
        palette: VjChartPalette;
    }) => {
        const devAnalytics = useMemo(
            () => buildDeveloperAnalytics(games, jamKeySet, 12),
            [games, jamKeySet]
        );

        const teamSizes = useMemo(
            () => buildTeamSizeDistribution(games, jamKeySet),
            [games, jamKeySet]
        );

        const jamEcosystem = useMemo(
            () => buildJamEcosystem(games, jamKeySet, jamSettings),
            [games, jamKeySet, jamSettings]
        );

        const devOption = useMemo<EChartsCoreOption>(() => {
            const rows = devAnalytics.leaderboard;
            const hasJams = rows.some((r) => r.jamCount > 0);
            const hasCatalog = rows.some((r) => r.catalogCount > 0);
            const series: any[] = [];

            if (hasCatalog) {
                series.push({
                    name: 'Catálogo',
                    type: 'bar',
                    stack: 'dev',
                    barMaxWidth: 20,
                    data: rows.map((r) => r.catalogCount),
                    itemStyle: {
                        borderRadius: hasJams ? [0, 0, 0, 0] : [0, 4, 4, 0],
                        color: createLinearGradient(
                            palette.blue,
                            palette.cyan,
                            'horizontal'
                        ),
                    },
                });
            }

            if (hasJams) {
                series.push({
                    name: 'Game Jams',
                    type: 'bar',
                    stack: 'dev',
                    barMaxWidth: 20,
                    data: rows.map((r) => r.jamCount),
                    itemStyle: {
                        borderRadius: [0, 4, 4, 0],
                        color: createLinearGradient(
                            palette.yellow,
                            withAlpha(palette.magenta, 0.9),
                            'horizontal'
                        ),
                    },
                });
            }

            return {
                tooltip: {
                    ...baseTooltipStyle(palette),
                    trigger: 'axis',
                    axisPointer: { type: 'shadow' },
                    formatter: (params: any) => {
                        const list = Array.isArray(params) ? params : [params];
                        const idx = list[0]?.dataIndex ?? 0;
                        const row = rows[idx];
                        if (!row) return '';
                        return [
                            `<div style="font-weight:800;margin-bottom:5px;color:${palette.textStrong}">${escapeHtml(row.name)}</div>`,
                            `<div>Total acreditado: <strong style="color:${palette.yellow}">${row.total}</strong></div>`,
                            `<div>Catálogo: <strong style="color:${palette.cyan}">${row.catalogCount}</strong> · Jams: <strong style="color:${palette.magenta}">${row.jamCount}</strong></div>`,
                            `<div style="margin-top:5px;font-size:12px;color:${palette.muted}">Clic para ver perfil del estudio</div>`,
                        ].join('');
                    },
                },
                legend: {
                    top: 0,
                    textStyle: { color: palette.text, fontSize: 12 },
                    itemGap: 16,
                },
                grid: { left: 150, right: 24, top: 38, bottom: 26 },
                xAxis: {
                    type: 'value',
                    minInterval: 1,
                    splitLine: baseSplitLine(palette),
                    axisLabel: baseAxisLabel(palette),
                },
                yAxis: {
                    type: 'category',
                    inverse: true,
                    data: rows.map((r) =>
                        r.name.length > 20 ? `${r.name.slice(0, 20)}…` : r.name
                    ),
                    axisLine: { lineStyle: { color: palette.border } },
                    axisLabel: { ...baseAxisLabel(palette), color: palette.text },
                },
                series,
            };
        }, [devAnalytics.leaderboard, palette]);

        const teamSizeOption = useMemo<EChartsCoreOption>(() => {
            const hasJams = teamSizes.some((b) => b.jams > 0);
            const hasCatalog = teamSizes.some((b) => b.catalog > 0);
            const series: any[] = [];

            if (hasCatalog) {
                series.push({
                    name: 'Catálogo',
                    type: 'bar',
                    barMaxWidth: 28,
                    data: teamSizes.map((b) => b.catalog),
                    itemStyle: {
                        borderRadius: [4, 4, 0, 0],
                        color: palette.cyan,
                    },
                });
            }

            if (hasJams) {
                series.push({
                    name: 'Game Jams',
                    type: 'bar',
                    barMaxWidth: 28,
                    data: teamSizes.map((b) => b.jams),
                    itemStyle: {
                        borderRadius: [4, 4, 0, 0],
                        color: palette.magenta,
                    },
                });
            }

            return {
                tooltip: {
                    ...baseTooltipStyle(palette),
                    trigger: 'axis',
                    axisPointer: { type: 'shadow' },
                    formatter: (params: any) => {
                        const list = Array.isArray(params) ? params : [params];
                        const idx = list[0]?.dataIndex ?? 0;
                        const b = teamSizes[idx];
                        if (!b) return '';
                        return [
                            `<div style="font-weight:800;margin-bottom:4px;color:${palette.textStrong}">${escapeHtml(b.label)}</div>`,
                            `<div>Total: <strong style="color:${palette.textStrong}">${b.total}</strong> (${formatPercent(b.total, games.length)})</div>`,
                            hasCatalog
                                ? `<div>Catálogo: <strong style="color:${palette.cyan}">${b.catalog}</strong></div>`
                                : '',
                            hasJams
                                ? `<div>Game Jams: <strong style="color:${palette.magenta}">${b.jams}</strong></div>`
                                : '',
                        ].join('');
                    },
                },
                legend: {
                    top: 0,
                    textStyle: { color: palette.text, fontSize: 12 },
                    itemGap: 16,
                },
                grid: { left: 42, right: 16, top: 40, bottom: 42 },
                xAxis: {
                    type: 'category',
                    data: teamSizes.map((b) => b.label),
                    axisLine: { lineStyle: { color: palette.border } },
                    axisLabel: { ...baseAxisLabel(palette), interval: 0, rotate: 14 },
                },
                yAxis: {
                    type: 'value',
                    splitLine: baseSplitLine(palette),
                    axisLabel: baseAxisLabel(palette),
                },
                series,
            };
        }, [teamSizes, games.length, palette]);

        const jamVenueOption = useMemo<EChartsCoreOption>(() => {
            const venues = jamEcosystem.venues;
            const orgColorMap = new Map<string, string>();
            jamEcosystem.organizations.forEach((org, idx) => {
                orgColorMap.set(org.label, palette.series[idx % palette.series.length]);
            });

            return {
                tooltip: {
                    ...baseTooltipStyle(palette),
                    trigger: 'axis',
                    axisPointer: { type: 'shadow' },
                    formatter: (params: any) => {
                        const item = Array.isArray(params) ? params[0] : params;
                        const entry = venues[item?.dataIndex ?? 0];
                        if (!entry) return '';
                        return [
                            `<div style="font-weight:800;margin-bottom:4px;color:${palette.textStrong}">${escapeHtml(entry.venue)}</div>`,
                            `<div>Organización: <strong style="color:${palette.cyan}">${escapeHtml(entry.organization)}</strong></div>`,
                            `<div>Ubicación: <strong style="color:${palette.text}">${escapeHtml(entry.city)}</strong></div>`,
                            `<div>Juegos enviados: <strong style="color:${palette.yellow}">${entry.count}</strong> (${formatPercent(entry.count, jamEcosystem.totalJamGames)})</div>`,
                        ].join('');
                    },
                },
                grid: { left: 210, right: 64, top: 14, bottom: 26 },
                xAxis: {
                    type: 'value',
                    splitLine: baseSplitLine(palette),
                    axisLabel: baseAxisLabel(palette),
                },
                yAxis: {
                    type: 'category',
                    inverse: true,
                    data: venues.map((v) =>
                        v.venue.length > 28 ? `${v.venue.slice(0, 28)}…` : v.venue
                    ),
                    axisLine: { lineStyle: { color: palette.border } },
                    axisLabel: { ...baseAxisLabel(palette), color: palette.text },
                },
                series: [
                    {
                        name: 'Juegos',
                        type: 'bar',
                        barMaxWidth: 24,
                        data: venues.map((v) => {
                            const col = orgColorMap.get(v.organization) || palette.cyan;
                            return {
                                value: v.count,
                                itemStyle: {
                                    borderRadius: [0, 4, 4, 0],
                                    color: createLinearGradient(
                                        withAlpha(col, 0.72),
                                        col,
                                        'horizontal'
                                    ),
                                },
                            };
                        }),
                        label: {
                            show: true,
                            position: 'right',
                            color: palette.text,
                            fontSize: 12,
                            fontWeight: 700,
                            formatter: (params: any) => {
                                const val = Number(params.value) || 0;
                                return `${val} (${formatPercent(val, jamEcosystem.totalJamGames)})`;
                            },
                        },
                    },
                ],
            };
        }, [jamEcosystem, palette]);

        const handleDevClick = useCallback(
            (params: any) => {
                const entry = devAnalytics.leaderboard[params?.dataIndex];
                if (entry?.slug) {
                    route(`/developer/${encodeURIComponent(entry.slug)}`);
                }
            },
            [devAnalytics.leaderboard]
        );

        return (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                <div className="xl:col-span-6">
                    <ChartCard
                        title="Creadores y estudios más prolíficos"
                        subtitle="Top 12 por cantidad de títulos acreditados. Haz clic en una barra para abrir su perfil."
                        badge={`${devAnalytics.uniqueDevelopers} únicos`}
                        footer={
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-vj-text-soft tabular-nums">
                                <span>
                                    Promedio:{' '}
                                    <strong className="text-vj-text">
                                        {devAnalytics.avgGamesPerDev.toFixed(2)} juegos/estudio
                                    </strong>
                                </span>
                                <span>
                                    Co-desarrollos (2+ créditos):{' '}
                                    <strong className="text-vj-yellow">
                                        {devAnalytics.collaborativeGames} (
                                        {formatPercent(
                                            devAnalytics.collaborativeGames,
                                            devAnalytics.creditedGames
                                        )}
                                        )
                                    </strong>
                                </span>
                            </div>
                        }
                        dataLabels={devAnalytics.leaderboard.map((d) => d.name)}
                        dataSeries={[
                            {
                                label: 'Catálogo',
                                values: devAnalytics.leaderboard.map((d) => d.catalogCount),
                            },
                            {
                                label: 'Jams',
                                values: devAnalytics.leaderboard.map((d) => d.jamCount),
                            },
                            {
                                label: 'Total',
                                values: devAnalytics.leaderboard.map((d) => d.total),
                            },
                        ]}
                    >
                        {devAnalytics.leaderboard.length > 0 ? (
                            <EChartCanvas
                                option={devOption}
                                heightClass="h-[370px]"
                                interactiveCursor
                                onItemClick={handleDevClick}
                                ariaLabel="Ranking de desarrolladores y estudios con más videojuegos acreditados"
                            />
                        ) : (
                            <div className="h-[300px] flex items-center justify-center text-vj-muted text-sm">
                                Sin créditos de desarrolladores en este filtro.
                            </div>
                        )}
                    </ChartCard>
                </div>

                <div className="xl:col-span-6">
                    <ChartCard
                        title="Tamaño de equipos y colaboración"
                        subtitle="Distribución de juegos según el número de desarrolladores acreditados por título."
                        dataLabels={teamSizes.map((b) => b.label)}
                        dataSeries={[
                            { label: 'Catálogo', values: teamSizes.map((b) => b.catalog) },
                            { label: 'Game Jams', values: teamSizes.map((b) => b.jams) },
                            { label: 'Total', values: teamSizes.map((b) => b.total) },
                        ]}
                        showTableShare
                        tableShareTotal={games.length}
                    >
                        <EChartCanvas
                            option={teamSizeOption}
                            heightClass="h-[370px]"
                            ariaLabel="Distribución de videojuegos por tamaño del equipo de desarrollo"
                        />
                    </ChartCard>
                </div>

                {jamEcosystem.totalJamGames > 0 && (
                    <div className="xl:col-span-12">
                        <ChartCard
                            title="Ecosistema de Game Jams por sede y ciudad"
                            subtitle="Producción desglosada por sede organizadora de eventos en Venezuela y la diáspora."
                            badge={`${jamEcosystem.totalJamGames} juegos de jam`}
                            footer={
                                <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-vj-text-soft">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="font-bold text-vj-muted uppercase tracking-wider">
                                            Organizaciones:
                                        </span>
                                        {jamEcosystem.organizations.map((org, idx) => (
                                            <span
                                                key={org.label}
                                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-vj-sm bg-vj-bg-deep/70 border border-vj-border/60 tabular-nums"
                                            >
                                                <span
                                                    className="w-2 h-2 rounded-full"
                                                    style={{
                                                        backgroundColor:
                                                            palette.series[
                                                                idx % palette.series.length
                                                            ],
                                                    }}
                                                    aria-hidden="true"
                                                />
                                                <span className="font-semibold text-vj-text">
                                                    {org.label}
                                                </span>
                                                <span className="text-vj-cyan font-bold">
                                                    {org.value}
                                                </span>
                                            </span>
                                        ))}
                                    </div>
                                    {jamEcosystem.editions.length > 0 && (
                                        <div className="flex flex-wrap items-center gap-2 tabular-nums">
                                            <span className="font-bold text-vj-muted uppercase tracking-wider">
                                                Ediciones:
                                            </span>
                                            {jamEcosystem.editions.map((ed) => (
                                                <span
                                                    key={ed.label}
                                                    className="px-2 py-0.5 rounded-vj-sm bg-vj-surface-2 text-vj-yellow font-bold"
                                                >
                                                    {ed.label}: {ed.value}
                                                </span>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            }
                            dataLabels={jamEcosystem.venues.map(
                                (v) => `${v.venue} (${v.city})`
                            )}
                            dataSeries={[
                                {
                                    label: 'Juegos',
                                    values: jamEcosystem.venues.map((v) => v.count),
                                },
                            ]}
                            showTableShare
                            tableShareTotal={jamEcosystem.totalJamGames}
                        >
                            <EChartCanvas
                                option={jamVenueOption}
                                heightClass="h-[340px]"
                                ariaLabel="Desglose de videojuegos creados en Game Jams por sede y organización"
                            />
                        </ChartCard>
                    </div>
                )}
            </div>
        );
    }
);
