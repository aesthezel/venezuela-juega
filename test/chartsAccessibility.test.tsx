// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/preact';
import { ChartDataTable, readVjChartPalette } from '../src/pages/ChartsPage';

const paletteTokens = ['bg', 'border', 'text-soft', 'muted', 'blue', 'cyan', 'yellow', 'red', 'lime', 'magenta'];

afterEach(() => {
    cleanup();
    paletteTokens.forEach((token) => document.documentElement.style.removeProperty(`--vj-${token}`));
});

describe('Charts accessibility', () => {
    it('provides the chart values in a semantic table', () => {
        const { container } = render(
            <ChartDataTable
                caption="Lanzamientos por plataforma"
                labels={['PC', 'Consola']}
                series={[{ label: 'Juegos', values: [12, 4] }]}
            />
        );

        const table = container.querySelector('table');
        expect(table?.querySelector('caption')?.textContent).toBe('Lanzamientos por plataforma');
        expect(table?.querySelectorAll('thead th')).toHaveLength(2);
        expect(table?.querySelectorAll('tbody th[scope="row"]')).toHaveLength(2);
        expect(table?.textContent).toContain('PC12');
        expect(table?.textContent).toContain('Consola4');
    });

    it('reads the palette from the shared vj CSS custom properties', () => {
        paletteTokens.forEach((token) => document.documentElement.style.setProperty(`--vj-${token}`, `#${token.length.toString(16).padStart(6, '0')}`));

        const palette = readVjChartPalette();

        expect(palette.background).toBe('#000002');
        expect(palette.border).toBe('#000006');
        expect(palette.series).toEqual([
            palette.blue,
            palette.cyan,
            palette.yellow,
            palette.red,
            palette.lime,
            palette.magenta,
        ]);
    });
});