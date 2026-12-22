import type { Game } from '@/types';
import { getGameCoverSrc, parseReleaseDate } from '@/common/components/layout/header/headerData';

export const WEEKDAYS_SHORT_ES = ['DOM', 'LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB'] as const;
export const WEEKDAYS_MON_FIRST_ES = [
    'LUNES',
    'MARTES',
    'MIÉRCOLES',
    'JUEVES',
    'VIERNES',
    'SÁBADO',
    'DOMINGO',
] as const;

export const MONTHS_SHORT_ES = [
    'Ene',
    'Feb',
    'Mar',
    'Abr',
    'May',
    'Jun',
    'Jul',
    'Ago',
    'Sep',
    'Oct',
    'Nov',
    'Dic',
] as const;

export const MONTHS_FULL_ES = [
    'Enero',
    'Febrero',
    'Marzo',
    'Abril',
    'Mayo',
    'Junio',
    'Julio',
    'Agosto',
    'Septiembre',
    'Octubre',
    'Noviembre',
    'Diciembre',
] as const;

export const QUARTER_RANGES = ['Ene – Mar', 'Abr – Jun', 'Jul – Sep', 'Oct – Dic'] as const;

export interface CalendarDayCell {
    date: Date;
    dateKey: string;
    dayNumber: number;
    shortMonth: string;
    isCurrentMonth: boolean;
    isToday: boolean;
}

export interface ReleaseDayColumn {
    dateKey: string;
    date: Date;
    weekday: string;
    dayMonthLabel: string;
    games: Game[];
}

export function toDateKey(date: Date): string {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

export function isSameDay(a: Date, b: Date): boolean {
    return (
        a.getFullYear() === b.getFullYear() &&
        a.getMonth() === b.getMonth() &&
        a.getDate() === b.getDate()
    );
}

export function formatShortDayMonth(date: Date): string {
    return `${date.getDate()} ${MONTHS_SHORT_ES[date.getMonth()]}`;
}

export function formatHeaderDayMonth(date: Date): string {
    return `${date.getDate()} de ${MONTHS_SHORT_ES[date.getMonth()]}`;
}

export function groupGamesByDate(games: Game[]): Map<string, Game[]> {
    const map = new Map<string, Game[]>();
    for (const game of games) {
        const parsed = parseReleaseDate(game.releaseDate);
        if (!parsed) continue;
        const key = toDateKey(parsed);
        const list = map.get(key);
        if (list) {
            list.push(game);
        } else {
            map.set(key, [game]);
        }
    }

    for (const [, list] of map) {
        list.sort((a, b) => {
            const coverDiff = Number(Boolean(getGameCoverSrc(b))) - Number(Boolean(getGameCoverSrc(a)));
            if (coverDiff !== 0) return coverDiff;
            return a.title.localeCompare(b.title, 'es');
        });
    }

    return map;
}

/**
 * Builds a Monday-first calendar grid (5 or 6 weeks) for the given year & 0-indexed month.
 */
export function buildMonthGrid(year: number, month: number, today: Date): CalendarDayCell[] {
    const firstOfMonth = new Date(year, month, 1);
    const lastOfMonth = new Date(year, month + 1, 0);

    // JS getDay(): 0 = Sun, 1 = Mon ... 6 = Sat -> convert to 0 = Mon ... 6 = Sun
    const startOffset = (firstOfMonth.getDay() + 6) % 7;
    const totalDaysInMonth = lastOfMonth.getDate();
    const totalCells = Math.ceil((startOffset + totalDaysInMonth) / 7) * 7;

    const cells: CalendarDayCell[] = [];
    for (let i = 0; i < totalCells; i++) {
        const date = new Date(year, month, 1 - startOffset + i);
        cells.push({
            date,
            dateKey: toDateKey(date),
            dayNumber: date.getDate(),
            shortMonth: MONTHS_SHORT_ES[date.getMonth()],
            isCurrentMonth: date.getMonth() === month && date.getFullYear() === year,
            isToday: isSameDay(date, today),
        });
    }
    return cells;
}

export function getRecentMonthReleases(
    games: Game[],
    now: Date,
    maxItems = 6
): Array<{ game: Game; date: Date }> {
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    const thirtyDaysAgo = new Date(endOfToday.getTime() - 30 * 24 * 60 * 60 * 1000);

    return games
        .flatMap((game) => {
            const date = parseReleaseDate(game.releaseDate);
            if (!date) return [];
            if (date >= thirtyDaysAgo && date <= endOfToday) {
                return [{ game, date }];
            }
            return [];
        })
        .sort((a, b) => {
            const timeDiff = b.date.getTime() - a.date.getTime();
            if (timeDiff !== 0) return timeDiff;
            return Number(Boolean(getGameCoverSrc(b.game))) - Number(Boolean(getGameCoverSrc(a.game)));
        })
        .slice(0, maxItems);
}

export function getQuarterColumns(
    games: Game[],
    year: number,
    quarter: number
): ReleaseDayColumn[] {
    const cols = new Map<string, ReleaseDayColumn>();

    const entries = games
        .flatMap((game) => {
            const date = parseReleaseDate(game.releaseDate);
            if (!date) return [];
            if (date.getFullYear() !== year) return [];
            if (Math.floor(date.getMonth() / 3) !== quarter) return [];
            return [{ game, date }];
        })
        .sort((a, b) => {
            const diff = a.date.getTime() - b.date.getTime();
            if (diff !== 0) return diff;
            return Number(Boolean(getGameCoverSrc(b.game))) - Number(Boolean(getGameCoverSrc(a.game)));
        });

    for (const { game, date } of entries) {
        const dateKey = toDateKey(date);
        const existing = cols.get(dateKey);
        if (existing) {
            existing.games.push(game);
        } else {
            cols.set(dateKey, {
                dateKey,
                date,
                weekday: WEEKDAYS_SHORT_ES[date.getDay()] || 'DÍA',
                dayMonthLabel: formatHeaderDayMonth(date),
                games: [game],
            });
        }
    }

    return Array.from(cols.values());
}
