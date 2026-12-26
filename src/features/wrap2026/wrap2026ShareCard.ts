import type { Wrap2026Stats } from './types';

interface WrapPalette {
    bg: string;
    bgDeep: string;
    surface: string;
    surface2: string;
    border: string;
    text: string;
    textSoft: string;
    muted: string;
    ink: string;
    yellow: string;
    blue: string;
    red: string;
    cyan: string;
    lime: string;
}

export function readWrapPalette(): WrapPalette {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
        return {
            bg: '#141519',
            bgDeep: '#0E0F12',
            surface: '#1A1B21',
            surface2: '#23252D',
            border: '#2E313B',
            text: '#EDEDEF',
            textSoft: '#A1A3AD',
            muted: '#9498A6',
            ink: '#111216',
            yellow: '#FFD02B',
            blue: '#3B72E6',
            red: '#F0656A',
            cyan: '#5CA9E6',
            lime: '#4CC38A',
        };
    }

    const styles = getComputedStyle(document.documentElement);
    const read = (token: string, fallback: string) =>
        styles.getPropertyValue(token).trim() || fallback;

    return {
        bg: read('--vj-bg', '#141519'),
        bgDeep: read('--vj-bg-deep', '#0E0F12'),
        surface: read('--vj-surface', '#1A1B21'),
        surface2: read('--vj-surface-2', '#23252D'),
        border: read('--vj-border', '#2E313B'),
        text: read('--vj-text', '#EDEDEF'),
        textSoft: read('--vj-text-soft', '#A1A3AD'),
        muted: read('--vj-muted', '#9498A6'),
        ink: read('--vj-ink', '#111216'),
        yellow: read('--vj-yellow', '#FFD02B'),
        blue: read('--vj-blue', '#3B72E6'),
        red: read('--vj-red', '#F0656A'),
        cyan: read('--vj-cyan', '#5CA9E6'),
        lime: read('--vj-lime', '#4CC38A'),
    };
}

function drawTopRoundedBar(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x, y + h);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h);
    ctx.closePath();
}

function truncateText(
    ctx: CanvasRenderingContext2D,
    text: string,
    maxWidth: number
): string {
    if (ctx.measureText(text).width <= maxWidth) return text;
    let trimmed = text;
    while (trimmed.length > 1 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
        trimmed = trimmed.slice(0, -1);
    }
    return `${trimmed.trimEnd()}…`;
}

function loadCorsImage(url: string, timeoutMs = 1400): Promise<HTMLImageElement | null> {
    if (typeof Image === 'undefined' || !url) return Promise.resolve(null);
    return new Promise((resolve) => {
        let settled = false;
        const finish = (img: HTMLImageElement | null) => {
            if (settled) return;
            settled = true;
            window.clearTimeout(timer);
            resolve(img);
        };
        const timer = window.setTimeout(() => finish(null), timeoutMs);
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => finish(img.naturalWidth > 0 ? img : null);
        img.onerror = () => finish(null);
        img.src = url;
    });
}

function drawCoverImage(
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement,
    width: number,
    height: number
) {
    const imgRatio = img.naturalWidth / img.naturalHeight;
    const targetRatio = width / height;
    let drawW = width;
    let drawH = height;
    let offsetX = 0;
    let offsetY = 0;

    if (imgRatio > targetRatio) {
        drawW = height * imgRatio;
        offsetX = (width - drawW) / 2;
    } else {
        drawH = width / imgRatio;
        offsetY = (height - drawH) / 2;
    }

    ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
}

function renderStoryCardToCanvas(
    ctx: CanvasRenderingContext2D,
    stats: Wrap2026Stats,
    p: WrapPalette,
    backdropImg: HTMLImageElement | null
) {
    const W = 1080;
    const H = 1920;
    const PAD = 84;
    const CONTENT_W = W - PAD * 2;

    // Base graphite canvas
    ctx.fillStyle = p.bg;
    ctx.fillRect(0, 0, W, H);

    // Contextual 2026 game screenshot/cover backdrop (when CORS permits)
    if (backdropImg) {
        ctx.save();
        ctx.globalAlpha = 0.34;
        if ('filter' in ctx) {
            ctx.filter = 'blur(4px)';
        }
        drawCoverImage(ctx, backdropImg, W, H);
        ctx.restore();

        // Graphite scrim to guarantee readable editorial contrast
        ctx.save();
        ctx.globalAlpha = 0.72;
        ctx.fillStyle = p.bgDeep;
        ctx.fillRect(0, 0, W, 620);
        ctx.globalAlpha = 0.56;
        ctx.fillStyle = p.bg;
        ctx.fillRect(0, 620, W, 660);
        ctx.globalAlpha = 0.88;
        ctx.fillStyle = p.bgDeep;
        ctx.fillRect(0, 1280, W, H - 1280);
        ctx.restore();
    } else {
        const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
        bgGrad.addColorStop(0, p.bgDeep);
        bgGrad.addColorStop(0.45, p.bg);
        bgGrad.addColorStop(1, p.bgDeep);
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, W, H);
    }

    const drawHairline = (x: number, y: number, w: number, h = 1.5) => {
        ctx.save();
        ctx.globalAlpha = 0.14;
        ctx.fillStyle = p.text;
        ctx.fillRect(x, y, w, h);
        ctx.restore();
    };

    // Header
    ctx.textAlign = 'left';
    ctx.fillStyle = p.muted;
    ctx.font = '500 28px "IBM Plex Mono", monospace';
    ctx.fillText(`Venezuela Juega  ${stats.year}`, PAD, 136);

    ctx.fillStyle = p.text;
    ctx.font = '600 72px "Instrument Sans", system-ui, sans-serif';
    ctx.fillText('Un año histórico para', PAD, 238);
    ctx.fillText('el videojuego venezolano', PAD, 322);

    // Hero figure (open editorial canvas, single yellow bright spot)
    drawHairline(PAD, 386, CONTENT_W);

    ctx.fillStyle = p.yellow;
    ctx.font = '600 208px "Instrument Sans", system-ui, sans-serif';
    ctx.fillText(stats.totalCount.toLocaleString('es-VE'), PAD, 596);

    ctx.fillStyle = p.text;
    ctx.font = '500 38px "Instrument Sans", system-ui, sans-serif';
    ctx.fillText(`obras registradas en ${stats.year}`, PAD, 658);

    if (stats.yoyGrowthPct !== null && stats.yoyGrowthPct > 0) {
        ctx.fillStyle = p.lime;
        ctx.font = '500 30px "IBM Plex Mono", monospace';
        ctx.fillText(
            `+${stats.yoyGrowthPct}% frente a ${stats.prevYear} (${stats.prevYearTotal})`,
            PAD,
            714
        );
    }

    // 2x2 hairline typographic ledger (matches Slide 2 totals)
    const ledgerTop = 780;
    const rowH = 190;
    const colW = CONTENT_W / 2;

    drawHairline(PAD, ledgerTop, CONTENT_W);
    drawHairline(PAD, ledgerTop + rowH, CONTENT_W);
    drawHairline(PAD + colW, ledgerTop, 1.5, rowH * 2);

    const ledgerItems = [
        {
            label: 'Catálogo',
            value: stats.catalogCount.toLocaleString('es-VE'),
            sub: 'proyectos principales',
        },
        {
            label: 'Game Jams',
            value: stats.jamCount.toLocaleString('es-VE'),
            sub: 'entregas en maratones',
        },
        {
            label: 'Creadores',
            value: stats.uniqueCreatorsCount.toLocaleString('es-VE'),
            sub: 'estudios y autores',
        },
        {
            label: 'Archivo histórico',
            value: stats.archiveTotalCount.toLocaleString('es-VE'),
            sub: 'obras desde 2020',
        },
    ];

    ledgerItems.forEach((item, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const x = PAD + col * colW + (col === 1 ? 44 : 0);
        const y = ledgerTop + row * rowH;

        ctx.fillStyle = p.muted;
        ctx.font = '500 24px "IBM Plex Mono", monospace';
        ctx.fillText(item.label, x, y + 48);

        ctx.fillStyle = p.text;
        ctx.font = '600 80px "Instrument Sans", system-ui, sans-serif';
        ctx.fillText(item.value, x, y + 132);

        ctx.fillStyle = p.textSoft;
        ctx.font = '400 24px "Instrument Sans", system-ui, sans-serif';
        ctx.fillText(item.sub, x, y + 168);
    });

    // 12-month rhythm chart (matches Slide 4 timeline)
    const chartTop = 1216;
    drawHairline(PAD, chartTop, CONTENT_W);

    ctx.fillStyle = p.muted;
    ctx.font = '500 24px "IBM Plex Mono", monospace';
    ctx.fillText('Ritmo del año', PAD, chartTop + 48);

    if (stats.peakMonth) {
        ctx.save();
        ctx.textAlign = 'right';
        ctx.fillStyle = p.textSoft;
        ctx.font = '500 24px "IBM Plex Mono", monospace';
        ctx.fillText(
            `Pico en ${stats.peakMonth.fullLabel}: ${stats.peakMonth.total} obras`,
            W - PAD,
            chartTop + 48
        );
        ctx.restore();
    }

    const chartBaseY = chartTop + 260;
    const maxBarH = 156;
    const barGap = 16;
    const barW = (CONTENT_W - barGap * 11) / 12;

    stats.monthlyActivity.forEach((m, idx) => {
        const bx = PAD + idx * (barW + barGap);
        const isPeak = stats.peakMonth !== null && m.month === stats.peakMonth.month;
        const bh = m.total > 0 ? Math.max(12, Math.round((m.pctOfMax / 100) * maxBarH)) : 4;
        const by = chartBaseY - bh;

        ctx.save();
        if (isPeak) {
            ctx.fillStyle = p.yellow;
        } else if (m.total > 0) {
            ctx.fillStyle = p.textSoft;
            ctx.globalAlpha = 0.42;
        } else {
            ctx.fillStyle = p.surface2;
        }
        drawTopRoundedBar(ctx, bx, by, barW, bh, 6);
        ctx.fill();
        ctx.restore();

        if (m.total > 0) {
            ctx.save();
            ctx.textAlign = 'center';
            ctx.fillStyle = isPeak ? p.yellow : p.muted;
            ctx.font = '500 20px "IBM Plex Mono", monospace';
            ctx.fillText(String(m.total), bx + barW / 2, by - 10);
            ctx.restore();
        }

        ctx.save();
        ctx.textAlign = 'center';
        ctx.fillStyle = p.muted;
        ctx.font = '500 20px "IBM Plex Mono", monospace';
        ctx.fillText(m.shortLabel, bx + barW / 2, chartBaseY + 34);
        ctx.restore();
    });

    // Editorial key specs (hairline rows, zero cards/bullets)
    const specsTop = 1540;
    drawHairline(PAD, specsTop, CONTENT_W);

    const topVenue = stats.jamVenues[0];
    const topEngine = stats.topEngines[0];
    const topGenre = stats.topGenres[0];

    const specs = [
        {
            label: 'Sede líder',
            value: topVenue
                ? `${topVenue.venue} (${topVenue.count})`
                : `${stats.totalActiveVenues} sedes activas`,
        },
        {
            label: 'Motor más usado',
            value: topEngine ? `${topEngine.label} (${topEngine.count} obras)` : 'Multi-motor',
        },
        {
            label: 'Género frecuente',
            value: topGenre ? `${topGenre.label} (${topGenre.count})` : 'Varios géneros',
        },
    ];

    specs.forEach((spec, idx) => {
        const ry = specsTop + 56 + idx * 62;
        ctx.textAlign = 'left';
        ctx.fillStyle = p.muted;
        ctx.font = '500 24px "IBM Plex Mono", monospace';
        ctx.fillText(spec.label, PAD, ry);

        ctx.save();
        ctx.textAlign = 'right';
        ctx.fillStyle = p.text;
        ctx.font = '500 26px "Instrument Sans", system-ui, sans-serif';
        ctx.fillText(truncateText(ctx, spec.value, CONTENT_W - 260), W - PAD, ry);
        ctx.restore();
    });

    // Signature footer
    drawHairline(PAD, 1766, CONTENT_W);

    ctx.textAlign = 'left';
    ctx.fillStyle = p.text;
    ctx.font = '600 30px "Instrument Sans", system-ui, sans-serif';
    ctx.fillText('venezuelajuega.com/industria-2026', PAD, 1836);

    ctx.save();
    ctx.textAlign = 'right';
    ctx.fillStyle = p.yellow;
    ctx.font = '500 26px "IBM Plex Mono", monospace';
    ctx.fillText(`La industria en ${stats.year}`, W - PAD, 1834);
    ctx.restore();
}

/**
 * Generates and downloads a 1080x1920 (9:16 Stories) PNG summary card for Wrap 2026
 * aligned with the graphite/ink editorial design system.
 */
export async function downloadWrap2026StoryCard(stats: Wrap2026Stats): Promise<boolean> {
    if (typeof document === 'undefined') return false;

    try {
        const canvas = document.createElement('canvas');
        canvas.width = 1080;
        canvas.height = 1920;
        const ctx = canvas.getContext('2d');
        if (!ctx) return false;

        const palette = readWrapPalette();
        const backdropUrl = stats.slideBackdrops?.intro?.url || stats.coverMosaicUrls[0] || '';
        const backdropImg = await loadCorsImage(backdropUrl);

        renderStoryCardToCanvas(ctx, stats, palette, backdropImg);

        let dataUrl: string;
        try {
            dataUrl = canvas.toDataURL('image/png');
        } catch {
            // Fallback without remote image if the host blocks CORS canvas export
            renderStoryCardToCanvas(ctx, stats, palette, null);
            dataUrl = canvas.toDataURL('image/png');
        }

        const link = document.createElement('a');
        link.href = dataUrl;
        link.download = 'venezuela-juega-industria-2026.png';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        return true;
    } catch {
        return false;
    }
}
