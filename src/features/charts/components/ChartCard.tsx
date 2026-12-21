import { ComponentChildren } from 'preact';
import { formatPercent } from '../analytics';

export interface ChartTableSeries {
    label: string;
    values: (number | string)[];
}

export const ChartDataTable = ({
    caption,
    labels,
    series,
    showShare = false,
    shareTotal,
}: {
    caption: string;
    labels: string[];
    series: ChartTableSeries[];
    showShare?: boolean;
    shareTotal?: number;
}) => {
    const computedTotal =
        shareTotal ??
        (showShare && series.length > 0
            ? series[0].values.reduce<number>(
                  (sum, v) => sum + (typeof v === 'number' ? v : 0),
                  0
              )
            : 0);

    return (
        <details className="w-full mt-4 text-sm group">
            <summary className="cursor-pointer select-none inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-vj-cyan hover:text-vj-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vj-yellow py-1">
                <span>Ver desglose en tabla ({labels.length})</span>
            </summary>
            <div className="overflow-x-auto mt-3 rounded-vj-sm border border-vj-border/60 bg-vj-bg-deep/50">
                <table className="w-full border-collapse text-left text-xs sm:text-sm tabular-nums">
                    <caption className="sr-only">{caption}</caption>
                    <thead>
                        <tr className="border-b border-vj-border bg-vj-surface-2/60 text-vj-text">
                            <th scope="col" className="px-3 py-2.5 font-bold">
                                Categoría
                            </th>
                            {series.map((item) => (
                                <th
                                    key={item.label}
                                    scope="col"
                                    className="px-3 py-2.5 font-bold text-right"
                                >
                                    {item.label}
                                </th>
                            ))}
                            {showShare && (
                                <th scope="col" className="px-3 py-2.5 font-bold text-right">
                                    Cuota
                                </th>
                            )}
                        </tr>
                    </thead>
                    <tbody>
                        {labels.map((label, index) => {
                            const primaryVal = series[0]?.values[index];
                            const numericPrimary =
                                typeof primaryVal === 'number' ? primaryVal : 0;
                            return (
                                <tr
                                    key={`${label}-${index}`}
                                    className="border-b border-vj-border/40 last:border-b-0 text-vj-text-soft hover:bg-vj-surface-2/40 transition-colors"
                                >
                                    <th
                                        scope="row"
                                        className="px-3 py-2 font-semibold text-vj-text"
                                    >
                                        {label}
                                    </th>
                                    {series.map((item) => (
                                        <td key={item.label} className="px-3 py-2 text-right">
                                            {item.values[index] ?? 0}
                                        </td>
                                    ))}
                                    {showShare && (
                                        <td className="px-3 py-2 text-right text-vj-cyan font-semibold">
                                            {formatPercent(numericPrimary, computedTotal)}
                                        </td>
                                    )}
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </details>
    );
};

export interface ChartCardProps {
    title: string;
    subtitle?: string;
    badge?: string;
    headerActions?: ComponentChildren;
    footer?: ComponentChildren;
    children: ComponentChildren;
    dataLabels?: string[];
    dataSeries?: ChartTableSeries[];
    showTableShare?: boolean;
    tableShareTotal?: number;
}

export const ChartCard = ({
    title,
    subtitle,
    badge,
    headerActions,
    footer,
    children,
    dataLabels,
    dataSeries,
    showTableShare = false,
    tableShareTotal,
}: ChartCardProps) => (
    <section className="bg-vj-surface border border-vj-border/60 rounded-vj shadow-xl overflow-hidden h-full flex flex-col">
        <div className="px-5 py-4 border-b border-vj-border/60 bg-vj-surface-2/50 flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base sm:text-lg font-black text-vj-text tracking-tight">
                        {title}
                    </h3>
                    {badge && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-vj-sm text-xs font-bold bg-vj-bg-deep/70 border border-vj-border/70 text-vj-cyan">
                            {badge}
                        </span>
                    )}
                </div>
                {subtitle && (
                    <p className="text-xs sm:text-sm text-vj-muted mt-1 leading-snug">
                        {subtitle}
                    </p>
                )}
            </div>
            {headerActions && (
                <div className="flex items-center gap-1.5 flex-shrink-0">{headerActions}</div>
            )}
        </div>
        <div className="p-5 flex-1 flex flex-col justify-between">
            <div className="w-full flex-1 flex flex-col justify-center">{children}</div>
            {footer && <div className="mt-4 pt-3 border-t border-vj-border/40">{footer}</div>}
            {dataLabels && dataSeries && dataLabels.length > 0 && (
                <ChartDataTable
                    caption={`Datos de ${title}`}
                    labels={dataLabels}
                    series={dataSeries}
                    showShare={showTableShare}
                    shareTotal={tableShareTotal}
                />
            )}
        </div>
    </section>
);
