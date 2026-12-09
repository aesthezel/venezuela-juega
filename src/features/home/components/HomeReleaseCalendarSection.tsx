import { memo } from 'preact/compat';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faChevronLeft,
    faChevronRight,
    faGamepad,
    faInfoCircle,
} from '@fortawesome/free-solid-svg-icons';
import type { Game } from '@/types';
import { getGameCoverSrc, parseReleaseDate } from '@/common/components/layout/header/headerData';

interface HomeReleaseCalendarSectionProps {
    games: Game[];
    catalogEnabled: boolean;
    gameDetailEnabled?: boolean;
    onGameClick: (game: Game) => void;
    onNavigate: (path: string) => void;
}

interface ReleaseColumn {
    dateKey: string;
    date: Date;
    weekday: string;
    dayMonthLabel: string;
    games: Game[];
}

interface QuarterBucket {
    key: string;
    year: number;
    quarter: number; // 0..3
    label: string; // e.g. "Oct – Dic 2026"
    shortTag: string; // e.g. "T4 2026"
    columns: ReleaseColumn[];
}

const WEEKDAYS_ES = ['DOM', 'LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB'] as const;
const MONTHS_ES = [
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

const QUARTER_RANGES = ['Ene – Mar', 'Abr – Jun', 'Jul – Sep', 'Oct – Dic'] as const;
const MAX_CARDS_PER_COLUMN = 2;

function formatCalendarDate(date: Date): { weekday: string; dayMonthLabel: string } {
    const weekday = WEEKDAYS_ES[date.getDay()] || 'DÍA';
    const day = date.getDate();
    const month = MONTHS_ES[date.getMonth()] || '';
    return {
        weekday,
        dayMonthLabel: `${day} de ${month}`,
    };
}

function toDateKey(date: Date): string {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

export const HomeReleaseCalendarSection = memo(({
    games,
    catalogEnabled,
    gameDetailEnabled = true,
    onGameClick,
    onNavigate,
}: HomeReleaseCalendarSectionProps) => {
    const [brokenCovers, setBrokenCovers] = useState<Record<string, boolean>>({});

    const now = new Date();
    const currentYear = now.getFullYear();
    const currentQuarter = Math.floor(now.getMonth() / 3);
    const currentQuarterOrd = currentYear * 4 + currentQuarter;

    // Group all dated games into chronological quarters (oldest -> newest)
    const { quarters, defaultIndex } = useMemo(() => {
        const dated = games
            .map((game) => {
                const date = parseReleaseDate(game.releaseDate);
                if (!date) return null;
                return {
                    game,
                    date,
                    hasCover: Boolean(getGameCoverSrc(game)),
                };
            })
            .filter((entry): entry is { game: Game; date: Date; hasCover: boolean } => entry !== null)
            .sort((a, b) => {
                const diff = a.date.getTime() - b.date.getTime();
                if (diff !== 0) return diff;
                return Number(b.hasCover) - Number(a.hasCover);
            });

        const quarterMap = new Map<string, { year: number; quarter: number; cols: Map<string, ReleaseColumn> }>();

        for (const entry of dated) {
            const year = entry.date.getFullYear();
            const quarter = Math.floor(entry.date.getMonth() / 3);
            const qKey = `${year}-Q${quarter + 1}`;

            let qBucket = quarterMap.get(qKey);
            if (!qBucket) {
                qBucket = { year, quarter, cols: new Map() };
                quarterMap.set(qKey, qBucket);
            }

            const dateKey = toDateKey(entry.date);
            const existingCol = qBucket.cols.get(dateKey);
            if (existingCol) {
                if (existingCol.games.length < MAX_CARDS_PER_COLUMN) {
                    existingCol.games.push(entry.game);
                }
            } else {
                const { weekday, dayMonthLabel } = formatCalendarDate(entry.date);
                qBucket.cols.set(dateKey, {
                    dateKey,
                    date: entry.date,
                    weekday,
                    dayMonthLabel,
                    games: [entry.game],
                });
            }
        }

        const list: QuarterBucket[] = Array.from(quarterMap.entries())
            .sort(([, a], [, b]) => a.year * 4 + a.quarter - (b.year * 4 + b.quarter))
            .map(([key, bucket]) => ({
                key,
                year: bucket.year,
                quarter: bucket.quarter,
                shortTag: `T${bucket.quarter + 1} ${bucket.year}`,
                label: `${QUARTER_RANGES[bucket.quarter]} ${bucket.year}`,
                columns: Array.from(bucket.cols.values()),
            }));

        if (list.length === 0) {
            return { quarters: list, defaultIndex: 0 };
        }

        // Default to current quarter if present; else first upcoming quarter; else latest past quarter
        let idx = list.findIndex((q) => q.year * 4 + q.quarter === currentQuarterOrd);
        if (idx === -1) {
            idx = list.findIndex((q) => q.year * 4 + q.quarter > currentQuarterOrd);
        }
        if (idx === -1) {
            idx = list.length - 1;
        }

        return { quarters: list, defaultIndex: idx };
    }, [games, currentQuarterOrd]);

    const [activeQuarterIdx, setActiveQuarterIdx] = useState(defaultIndex);

    useEffect(() => {
        setActiveQuarterIdx(defaultIndex);
    }, [defaultIndex]);

    if (quarters.length === 0) return null;

    const safeIdx = Math.min(Math.max(0, activeQuarterIdx), quarters.length - 1);
    const activeQuarter = quarters[safeIdx];
    const canPrev = safeIdx > 0;
    const canNext = safeIdx < quarters.length - 1;
    const isDifferentYear = activeQuarter.year !== currentYear;

    const handleCardClick = (game: Game) => {
        if (catalogEnabled && gameDetailEnabled && game.slug) {
            onNavigate(`/game/${game.slug}`);
            return;
        }
        onGameClick(game);
    };

    return (
        <section
            aria-labelledby="home-release-calendar-heading"
            data-testid="home-release-calendar-section"
            className="space-y-4"
        >
            {/* Header + Quarter Controls (matching O5mBq Calendar Section Header) */}
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                        <p className="text-[11px] font-black uppercase tracking-[0.14em] text-vj-yellow">
                            Lanzamientos
                        </p>
                        <span
                            data-testid="calendar-quarter-badge"
                            className={`px-2 py-[2px] rounded-[2px] border text-[10px] font-black uppercase tracking-[0.08em] tabular-nums ${
                                isDifferentYear
                                    ? 'bg-vj-cyan/15 border-vj-cyan/45 text-vj-cyan'
                                    : 'bg-vj-surface border-vj-border text-vj-text-soft'
                            }`}
                        >
                            {activeQuarter.shortTag} · {QUARTER_RANGES[activeQuarter.quarter]}
                        </span>
                    </div>
                    <h2
                        id="home-release-calendar-heading"
                        className="text-2xl sm:text-3xl font-bold text-vj-text tracking-tight"
                    >
                        Calendario de lanzamientos
                    </h2>
                    <p className="text-sm text-vj-muted">
                        Estrenos del trimestre ({activeQuarter.label}) ordenados cronológicamente.
                    </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                    <button
                        type="button"
                        onClick={() => onNavigate('/calendar')}
                        className="h-9 px-3.5 rounded-vj-sm bg-vj-bg-deep/30 hover:bg-vj-surface-2 border border-vj-border hover:border-vj-yellow text-xs font-black uppercase tracking-[0.06em] text-vj-text inline-flex items-center gap-2 transition-colors cursor-pointer"
                    >
                        <FontAwesomeIcon
                            icon={faInfoCircle}
                            className="text-xs text-vj-muted"
                            aria-hidden="true"
                        />
                        <span>Explorar más</span>
                    </button>

                    <button
                        type="button"
                        disabled={!canPrev}
                        onClick={() => setActiveQuarterIdx((prev) => Math.max(0, prev - 1))}
                        aria-label="Trimestre anterior"
                        className="w-9 h-9 rounded-vj-sm bg-vj-surface hover:bg-vj-surface-2 disabled:opacity-40 disabled:pointer-events-none border border-vj-border hover:border-vj-yellow text-vj-text flex items-center justify-center transition-colors cursor-pointer"
                    >
                        <FontAwesomeIcon icon={faChevronLeft} className="text-xs" aria-hidden="true" />
                    </button>

                    <button
                        type="button"
                        disabled={!canNext}
                        onClick={() =>
                            setActiveQuarterIdx((prev) => Math.min(quarters.length - 1, prev + 1))
                        }
                        aria-label="Siguiente trimestre"
                        className="w-9 h-9 rounded-vj-sm bg-vj-surface hover:bg-vj-surface-2 disabled:opacity-40 disabled:pointer-events-none border border-vj-border hover:border-vj-yellow text-vj-text flex items-center justify-center transition-colors cursor-pointer"
                    >
                        <FontAwesomeIcon icon={faChevronRight} className="text-xs" aria-hidden="true" />
                    </button>
                </div>
            </div>

            {/* Calendar Band (matching O5mBq Calendar Band with radial cyan accent) */}
            <div
                className="w-full rounded-vj p-5 overflow-hidden border border-vj-border-soft"
                style={{
                    backgroundColor: '#221B36',
                    backgroundImage:
                        'radial-gradient(ellipse 90% 140% at 10% 0%, rgba(34,211,238,0.16) 0%, rgba(34,211,238,0) 70%)',
                }}
            >
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                    {activeQuarter.columns.map((column) => (
                        <div key={column.dateKey} className="flex flex-col gap-3 min-w-0">
                            {/* Centered Date Header: (DÍA 3 letras) DÍA de MES */}
                            <div className="flex items-center justify-center gap-1.5 py-0.5 flex-wrap">
                                <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-vj-muted">
                                    {column.weekday}
                                </span>
                                <span className="text-xs font-black tracking-[0.02em] text-vj-yellow tabular-nums">
                                    {column.dayMonthLabel}
                                </span>
                            </div>

                            {/* 1-2 Stacked Release Cards */}
                            <div className="flex flex-col gap-3">
                                {column.games.map((game) => {
                                    const key = String(game.uid || game.slug || game.id);
                                    const coverSrc = getGameCoverSrc(game);
                                    const primaryPlatform = game.platform?.[0] || 'PC';

                                    return (
                                        <button
                                            key={key}
                                            type="button"
                                            onClick={() => handleCardClick(game)}
                                            className="group w-full flex flex-col text-left rounded-[4px] bg-vj-bg-deep border border-vj-hairline hover:border-vj-yellow overflow-hidden transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
                                        >
                                            <div className="relative h-24 w-full overflow-hidden bg-vj-surface-2">
                                                {coverSrc && !brokenCovers[key] ? (
                                                    <img
                                                        src={coverSrc}
                                                        alt={game.title}
                                                        loading="lazy"
                                                        decoding="async"
                                                        onError={() =>
                                                            setBrokenCovers((prev) => ({
                                                                ...prev,
                                                                [key]: true,
                                                            }))
                                                        }
                                                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                                    />
                                                ) : (
                                                    <div className="w-full h-full flex items-center justify-center bg-vj-surface-2">
                                                        <FontAwesomeIcon
                                                            icon={faGamepad}
                                                            className="text-xl text-vj-muted/45"
                                                            aria-hidden="true"
                                                        />
                                                    </div>
                                                )}
                                            </div>

                                            <div className="px-2.5 py-2 flex flex-col gap-0.5 min-w-0">
                                                <h3 className="text-[13px] font-bold text-vj-text truncate group-hover:text-vj-yellow transition-colors">
                                                    {game.title}
                                                </h3>
                                                <span className="text-[10px] font-black uppercase tracking-[0.06em] text-vj-muted truncate">
                                                    {primaryPlatform}
                                                </span>
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
});

export default HomeReleaseCalendarSection;
