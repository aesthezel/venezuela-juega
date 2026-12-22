import { memo } from 'preact/compat';
import { useState } from 'preact/hooks';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCalendarDays, faGamepad } from '@fortawesome/free-solid-svg-icons';
import type { Game } from '@/types';
import { getGameCoverSrc } from '@/common/components/layout/header/headerData';
import {
    MONTHS_FULL_ES,
    WEEKDAYS_MON_FIRST_ES,
    WEEKDAYS_SHORT_ES,
    formatHeaderDayMonth,
    type CalendarDayCell,
} from './calendarUtils';
import { SteamReleaseCard } from './SteamReleaseCard';

interface MonthVisualGridProps {
    year: number;
    month: number;
    cells: CalendarDayCell[];
    gamesByDate: Map<string, Game[]>;
    onGameClick: (game: Game) => void;
    onJumpToNearestMonth?: () => void;
    nearestMonthLabel?: string | null;
}

const MAX_VISIBLE_COVERS_PER_DAY = 2;

const DayCellGameCard = memo(({ game, onClick }: { game: Game; onClick: (game: Game) => void }) => {
    const [imgError, setImgError] = useState(false);
    const coverSrc = getGameCoverSrc(game);

    return (
        <button
            type="button"
            onClick={() => onClick(game)}
            title={`${game.title}${game.developers?.length ? ` — ${game.developers.join(', ')}` : ''}`}
            className="group relative w-full text-left rounded-[6px] overflow-hidden bg-vj-surface-2 border border-vj-hairline hover:border-vj-yellow transition-all duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-vj-yellow"
        >
            <div className="relative aspect-[16/10] w-full overflow-hidden bg-vj-bg-deep">
                {coverSrc && !imgError ? (
                    <img
                        src={coverSrc}
                        alt={game.title}
                        loading="lazy"
                        decoding="async"
                        onError={() => setImgError(true)}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-vj-surface-2 to-vj-bg-deep">
                        <FontAwesomeIcon
                            icon={faGamepad}
                            className="text-base text-vj-muted/60"
                            aria-hidden="true"
                        />
                    </div>
                )}
                <div
                    className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-vj-bg-deep/95 via-vj-bg-deep/75 to-transparent px-2 pt-4 pb-1.5"
                >
                    <p className="text-[11px] font-bold text-vj-text leading-tight line-clamp-1 group-hover:text-vj-yellow transition-colors">
                        {game.title}
                    </p>
                </div>
            </div>
        </button>
    );
});

export const MonthVisualGrid = memo(({
    year,
    month,
    cells,
    gamesByDate,
    onGameClick,
    onJumpToNearestMonth,
    nearestMonthLabel,
}: MonthVisualGridProps) => {
    const [expandedDays, setExpandedDays] = useState<Record<string, boolean>>({});

    const toggleDayExpand = (dateKey: string) => {
        setExpandedDays((prev) => ({ ...prev, [dateKey]: !prev[dateKey] }));
    };

    const mobileActiveDays = cells.filter(
        (cell) => cell.isCurrentMonth && (gamesByDate.get(cell.dateKey)?.length ?? 0) > 0
    );

    const monthName = MONTHS_FULL_ES[month] || '';

    return (
        <div>
            {/* ── Desktop Steam-style 7-column visual cover grid ── */}
            <div className="hidden lg:block">
                <div
                    className="grid grid-cols-7 gap-2.5 mb-2.5 px-0.5"
                    role="row"
                    aria-hidden="true"
                >
                    {WEEKDAYS_MON_FIRST_ES.map((dayName) => (
                        <div
                            key={dayName}
                            className="text-center text-xs font-black uppercase tracking-[0.12em] text-vj-text-soft py-1"
                        >
                            {dayName}
                        </div>
                    ))}
                </div>

                <div className="grid grid-cols-7 gap-2.5" role="grid" aria-label={`Calendario de ${monthName} ${year}`}>
                    {cells.map((cell) => {
                        const dayGames = gamesByDate.get(cell.dateKey) ?? [];
                        const isExpanded = Boolean(expandedDays[cell.dateKey]);
                        const visibleGames = isExpanded
                            ? dayGames
                            : dayGames.slice(0, MAX_VISIBLE_COVERS_PER_DAY);
                        const hiddenCount = dayGames.length - visibleGames.length;

                        return (
                            <div
                                key={cell.dateKey}
                                data-date={cell.dateKey}
                                data-today={cell.isToday ? 'true' : undefined}
                                className={`min-h-[146px] flex flex-col rounded-vj-sm border overflow-hidden transition-colors ${
                                    cell.isToday
                                        ? 'bg-vj-cyan/10 border-vj-cyan/70 ring-1 ring-vj-cyan/30'
                                        : cell.isCurrentMonth
                                          ? 'bg-vj-bg-deep/80 border-vj-hairline hover:border-vj-border'
                                          : 'bg-vj-bg-deep/35 border-vj-hairline/50 opacity-45'
                                }`}
                            >
                                {/* Day header bar (Steam-style) */}
                                <div
                                    className={`px-2.5 py-1.5 flex items-center justify-between gap-1 text-[11px] font-black uppercase tracking-[0.06em] ${
                                        cell.isToday
                                            ? 'bg-vj-cyan text-vj-ink'
                                            : cell.isCurrentMonth
                                              ? 'bg-vj-surface-2/85 text-vj-text-soft border-b border-vj-hairline'
                                              : 'bg-vj-surface/40 text-vj-muted border-b border-vj-hairline/50'
                                    }`}
                                >
                                    <span className="truncate tabular-nums">
                                        {cell.dayNumber} DE {cell.shortMonth.toUpperCase()}
                                    </span>
                                    {dayGames.length > 1 && (
                                        <span
                                            className={`px-1.5 py-0.2 rounded text-[10px] font-black tabular-nums ${
                                                cell.isToday
                                                    ? 'bg-vj-ink/20 text-vj-ink'
                                                    : 'bg-vj-yellow/15 text-vj-yellow'
                                            }`}
                                        >
                                            {dayGames.length}
                                        </span>
                                    )}
                                </div>

                                {/* Day body: actual game cover art cards */}
                                <div className="p-1.5 flex-1 flex flex-col gap-1.5">
                                    {visibleGames.map((game) => (
                                        <DayCellGameCard
                                            key={String(game.uid || game.slug || game.id)}
                                            game={game}
                                            onClick={onGameClick}
                                        />
                                    ))}

                                    {hiddenCount > 0 && (
                                        <button
                                            type="button"
                                            onClick={() => toggleDayExpand(cell.dateKey)}
                                            className="mt-auto w-full py-1 rounded text-[11px] font-bold text-vj-cyan hover:text-vj-yellow hover:bg-vj-surface-2/80 transition-colors cursor-pointer"
                                        >
                                            +{hiddenCount} más
                                        </button>
                                    )}
                                    {isExpanded && dayGames.length > MAX_VISIBLE_COVERS_PER_DAY && (
                                        <button
                                            type="button"
                                            onClick={() => toggleDayExpand(cell.dateKey)}
                                            className="mt-auto w-full py-1 rounded text-[11px] font-bold text-vj-muted hover:text-vj-text transition-colors cursor-pointer"
                                        >
                                            Ver menos
                                        </button>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* ── Mobile & Tablet Agenda View (cover-first, never squished) ── */}
            <div className="lg:hidden space-y-5">
                {mobileActiveDays.length > 0 ? (
                    mobileActiveDays.map((cell) => {
                        const dayGames = gamesByDate.get(cell.dateKey) ?? [];
                        const weekday = WEEKDAYS_SHORT_ES[cell.date.getDay()] || 'DÍA';
                        return (
                            <div key={cell.dateKey} className="space-y-2.5">
                                <div className="flex items-center gap-2">
                                    <span
                                        className={`px-2.5 py-1 rounded-vj-sm text-xs font-black uppercase tracking-[0.08em] tabular-nums ${
                                            cell.isToday
                                                ? 'bg-vj-cyan text-vj-ink'
                                                : 'bg-vj-surface-2 border border-vj-border text-vj-yellow'
                                        }`}
                                    >
                                        {weekday} · {formatHeaderDayMonth(cell.date)}
                                    </span>
                                    <span className="text-xs text-vj-muted font-semibold">
                                        {dayGames.length} {dayGames.length === 1 ? 'juego' : 'juegos'}
                                    </span>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    {dayGames.map((game) => (
                                        <SteamReleaseCard
                                            key={String(game.uid || game.slug || game.id)}
                                            game={game}
                                            releaseDate={cell.date}
                                            onClick={onGameClick}
                                        />
                                    ))}
                                </div>
                            </div>
                        );
                    })
                ) : (
                    <div className="py-10 px-4 text-center rounded-vj bg-vj-bg-deep/60 border border-vj-hairline space-y-3">
                        <FontAwesomeIcon
                            icon={faCalendarDays}
                            className="text-2xl text-vj-muted/60"
                            aria-hidden="true"
                        />
                        <p className="text-sm text-vj-text-soft font-semibold">
                            No hay lanzamientos registrados en {monthName.toLowerCase()} de {year}.
                        </p>
                        {onJumpToNearestMonth && nearestMonthLabel && (
                            <button
                                type="button"
                                onClick={onJumpToNearestMonth}
                                className="min-h-[44px] px-4 rounded-vj-sm bg-vj-yellow text-vj-ink text-xs font-black uppercase tracking-[0.06em] hover:brightness-105 transition-all cursor-pointer"
                            >
                                Ir a {nearestMonthLabel}
                            </button>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
});

export default MonthVisualGrid;
