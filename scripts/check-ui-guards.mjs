import { execFileSync } from 'node:child_process';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourceRoot = path.join(root, 'src');
const sourceExtensions = new Set(['.css', '.js', '.jsx', '.ts', '.tsx']);
const findings = [];

async function collectSourceFiles(directory) {
    const entries = await readdir(directory, { withFileTypes: true });
    const files = [];

    for (const entry of entries) {
        const entryPath = path.join(directory, entry.name);
        if (entry.isDirectory()) {
            files.push(...(await collectSourceFiles(entryPath)));
        } else if (sourceExtensions.has(path.extname(entry.name))) {
            files.push(entryPath);
        }
    }

    return files;
}

const sourceFiles = await collectSourceFiles(sourceRoot);
for (const file of sourceFiles) {
    const content = await readFile(file, 'utf8');
    const relativePath = path.relative(root, file).replaceAll(path.sep, '/');
    const smallText = [...content.matchAll(/\b(?:[a-z0-9-]+:)*text-\[(?:8|9|10|11)px\]/g)];
    if (smallText.length > 0) {
        findings.push(`${relativePath}: texto menor a 12px (${smallText.length})`);
    }

    const hiddenFocus = [...content.matchAll(/\bfocus:outline-none\b/g)];
    if (hiddenFocus.length > 0) {
        findings.push(`${relativePath}: focus:outline-none sin indicador visible (${hiddenFocus.length})`);
    }

    const hiddenFocusRules = [...content.matchAll(/([^{}]*:focus[^{}]*)\{([^{}]*)\}/g)].filter(
        ([, selector, declarations]) => {
            if (selector.includes(':focus-visible') || !/\boutline\s*:\s*(?:none|0)\b/i.test(declarations)) {
                return false;
            }
            const visibleSelector = selector.replaceAll(':focus', ':focus-visible');
            return !content.includes(visibleSelector);
        }
    );
    if (hiddenFocusRules.length > 0) {
        findings.push(`${relativePath}: CSS de foco elimina el outline sin reemplazo (${hiddenFocusRules.length})`);
    }

    const mainCount = [...content.matchAll(/<main\b/g)].length;
    if (mainCount > 1) {
        findings.push(`${relativePath}: ${mainCount} elementos <main> en un mismo archivo`);
    }
}

const addedDiff = execFileSync('git', ['diff', 'HEAD', '--unified=0', '--', 'src'], {
    cwd: root,
    encoding: 'utf8',
});
const addedLines = addedDiff
    .split(/\r?\n/)
    .filter((line) => line.startsWith('+') && !line.startsWith('+++'))
    .map((line) => line.slice(1));
const untrackedSourceFiles = execFileSync('git', ['ls-files', '--others', '--exclude-standard', '--', 'src'], {
    cwd: root,
    encoding: 'utf8',
})
    .split(/\r?\n/)
    .filter(Boolean);
for (const file of untrackedSourceFiles) {
    addedLines.push(...(await readFile(path.join(root, file), 'utf8')).split(/\r?\n/));
}
const canonicalPalette = await readFile(path.join(sourceRoot, 'styles', 'global.css'), 'utf8');
const approvedHexColors = new Set(
    [...canonicalPalette.matchAll(/--(?:color-)?(?:vj|brand|accent|surface|stream|base|primary|secondary|info|success|warning|error)[\w-]*\s*:\s*(#[\da-f]{3,8})/gi)]
        .map((match) => match[1].toLowerCase())
);
function colorFunctionToHex(colorFunction) {
    const [, name, rawValues] = colorFunction.match(/^(\w+)\(([^)]*)\)/);
    const values = rawValues.split(/[\s,/]+/).filter(Boolean);
    const numbers = values.slice(0, 3).map((value) => Number.parseFloat(value));
    if (numbers.length !== 3 || numbers.some(Number.isNaN)) return null;

    let channels;
    if (name.startsWith('rgb')) {
        channels = numbers.map((value, index) =>
            values[index].endsWith('%') ? Math.round((value / 100) * 255) : Math.round(value)
        );
    } else {
        const [hue, saturationValue, lightnessValue] = numbers;
        const saturation = saturationValue / 100;
        const lightness = lightnessValue / 100;
        if (saturation === 0) {
            const gray = Math.round(lightness * 255);
            channels = [gray, gray, gray];
        } else {
            const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
            const x = chroma * (1 - Math.abs(((hue / 60) % 2) - 1));
            const match = lightness - chroma / 2;
            const sector = ((hue % 360) + 360) % 360;
            const rgb = sector < 60 ? [chroma, x, 0]
                : sector < 120 ? [x, chroma, 0]
                    : sector < 180 ? [0, chroma, x]
                        : sector < 240 ? [0, x, chroma]
                            : sector < 300 ? [x, 0, chroma]
                                : [chroma, 0, x];
            channels = rgb.map((value) => Math.round((value + match) * 255));
        }
    }

    if (channels[0] === channels[1] && channels[1] === channels[2]) return '#grayscale';
    return `#${channels.map((value) => value.toString(16).padStart(2, '0')).join('')}`;
}

const offPaletteUtilities = /\b(?:bg|text|border|ring|outline|from|via|to|fill|stroke)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}(?:\/\w+)?\b/;
for (const line of addedLines) {
    if (offPaletteUtilities.test(line)) {
        findings.push(`color nuevo fuera de tokens vj: ${line.trim()}`);
    }
    const newHexColors = [...line.matchAll(/#[\da-f]{3,8}\b/gi)]
        .map((match) => match[0].toLowerCase())
        .filter((color) => !approvedHexColors.has(color));
    if (newHexColors.length > 0) {
        findings.push(`color hexadecimal nuevo fuera de tokens vj: ${line.trim()}`);
    }
    const newColorFunctions = [...line.matchAll(/\b(?:rgba?|hsla?)\([^)]*\)/gi)]
        .map((match) => colorFunctionToHex(match[0].toLowerCase()))
        .filter((color) => color && color !== '#grayscale' && !approvedHexColors.has(color));
    if (newColorFunctions.length > 0) {
        findings.push(`color rgb/hsl nuevo fuera de tokens vj: ${line.trim()}`);
    }
}

if (findings.length > 0) {
    console.error('Falló la guardia UI:');
    for (const finding of findings) console.error(`- ${finding}`);
    process.exitCode = 1;
} else {
    console.log(`Guardia UI OK: ${sourceFiles.length} archivos; sin textos <12px, foco invisible, <main> duplicados ni colores off-palette nuevos.`);
}