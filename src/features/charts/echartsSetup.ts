import * as echarts from 'echarts/core';
import {
    BarChart,
    LineChart,
    PieChart,
    TreemapChart,
    HeatmapChart,
    ScatterChart,
} from 'echarts/charts';
import {
    TooltipComponent,
    GridComponent,
    LegendComponent,
    DataZoomComponent,
    VisualMapComponent,
    MarkPointComponent,
    MarkLineComponent,
} from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import type { EChartsCoreOption } from 'echarts/core';
import { GameStatus } from '@/types';

let echartsRegistered = false;

export function ensureEChartsRegistered() {
    if (echartsRegistered) return;
    echartsRegistered = true;
    echarts.use([
        BarChart,
        LineChart,
        PieChart,
        TreemapChart,
        HeatmapChart,
        ScatterChart,
        TooltipComponent,
        GridComponent,
        LegendComponent,
        DataZoomComponent,
        VisualMapComponent,
        MarkPointComponent,
        MarkLineComponent,
        CanvasRenderer,
    ]);
}

export { echarts };
export type { EChartsCoreOption };

export interface VjChartPalette {
    background: string;
    bgDeep: string;
    surface: string;
    surface2: string;
    border: string;
    textStrong: string;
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
        bgDeep: read('bg-deep') || read('bg'),
        surface: read('surface') || read('bg'),
        surface2: read('surface-2') || read('surface') || read('bg'),
        border: read('border'),
        textStrong: read('text') || read('text-soft'),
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
        series: [
            palette.blue,
            palette.cyan,
            palette.yellow,
            palette.red,
            palette.lime,
            palette.magenta,
        ],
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

export const withAlpha = (color: string, alpha: number): string => {
    const match = color.match(/^#([\da-f]{6})$/i);
    if (!match) return color;
    const hex = match[1];
    const channels = [0, 2, 4].map((index) => Number.parseInt(hex.slice(index, index + 2), 16));
    return `rgba(${channels.join(', ')}, ${alpha})`;
};

export const createLinearGradient = (
    fromColor: string,
    toColor: string,
    direction: 'vertical' | 'horizontal' = 'vertical'
) =>
    new echarts.graphic.LinearGradient(
        0,
        0,
        direction === 'horizontal' ? 1 : 0,
        direction === 'vertical' ? 1 : 0,
        [
            { offset: 0, color: fromColor },
            { offset: 1, color: toColor },
        ]
    );

export const escapeHtml = (input: string): string =>
    String(input)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

export const baseTooltipStyle = (palette: VjChartPalette) => ({
    backgroundColor: withAlpha(palette.bgDeep || palette.background, 0.96),
    borderColor: palette.border,
    borderWidth: 1,
    padding: [10, 14],
    textStyle: {
        color: palette.textStrong || palette.text,
        fontFamily: "'Lato', system-ui, sans-serif",
        fontSize: 13,
    },
    extraCssText: 'border-radius: 6px; backdrop-filter: blur(12px);',
});

export const baseAxisLabel = (palette: VjChartPalette) => ({
    color: palette.muted,
    fontFamily: "'Lato', system-ui, sans-serif",
    fontSize: 12,
});

export const baseSplitLine = (palette: VjChartPalette) => ({
    lineStyle: {
        color: withAlpha(palette.border, 0.4),
        type: 'dashed' as const,
    },
});
