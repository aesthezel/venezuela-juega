import { memo } from 'preact/compat';
import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faCalendarCheck,
    faCalendarDays,
    faCalendarWeek,
    faChartLine,
    faChevronDown,
    faChevronLeft,
    faChevronRight,
    faFire,
    faGamepad,
    faList,
    faRocket,
    faTableColumns,
    faTrophy,
} from '@fortawesome/free-solid-svg-icons';
import type { CalendarPageProps, Game } from '@/types';
import { PageLayout } from '@/components';
import { getGameCoverSrc, parseReleaseDate } from '@/common/components/layout/header/headerData';
import {
    MONTHS_FULL_ES,
    QUARTER_RANGES,
    buildMonthGrid,
    getQuarterColumns,
    getRecentMonthReleases,
    groupGamesByDate,
} from '@/features/calendar/calendarUtils';
import { SteamReleaseCard } from '@/features/calendar/SteamReleaseCard';
import { MonthVisualGrid } from '@/features/calendar/MonthVisualGrid';

type CalendarViewMode = 'month' | 'quarter' | 'list';

export const parseDate = (dateString: string): string | null => {
    const date = parseReleaseDate(dateString);
    if (!date) return null;

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
};

const CalendarStats = memo(({ games, viewYear }: { games: Game[]; viewYear: number }) => {
    const statItems = useMemo(() => {
        const now = new Date();
        const currentYear = now.getFullYear();
        const isCurrentYear = viewYear === currentYear;
        const isPastYear = viewYear < currentYear;

        const currentMonthForStats = isCurrentYear ? now.getMonth() : isPastYear ? 11 : 0;
        const currentQuarterForStats = Math.floor(currentMonthForStats / 3) + 1;

        let gamesThisYear = 0;
        let gamesThisQuarter = 0;
        let gamesThisMonth = 0;
        let upcomingThisYear = 0;
        const monthCounts = new Array<number>(12).fill(0);
        const yearCounts = new Map<number, number>();
        const maxAllowedStatsYear = currentYear + 5;

        for (const game of games) {
            const d = parseReleaseDate(game.releaseDate);
            if (!d) continue;
            const y = d.getFullYear();

            if (y > 1980 && y <= maxAllowedStatsYear) {
                yearCounts.set(y, (yearCounts.get(y) ?? 0) + 1);
            }

            if (y === viewYear) {
                gamesThisYear++;
                const m = d.getMonth();
                monthCounts[m]++;
                if (Math.floor(m / 3) + 1 === currentQuarterForStats) {
                    gamesThisQuarter++;
                }
                if (m === currentMonthForStats) {
                    gamesThisMonth++;
                }
                if (!isPastYear && d > now) {
                    upcomingThisYear++;
                }
            }
        }

        const monthsElapsed = isCurrentYear ? now.getMonth() + 1 : isPastYear ? 12 : 1;
        const monthlyAverage =
            monthsElapsed > 0 && gamesThisYear > 0
                ? Math.round((gamesThisYear / monthsElapsed) * 10) / 10
                : 0;

        let peakMonth = currentMonthForStats;
        let peakMonthCount = 0;
        for (let i = 0; i < 12; i++) {
            if (monthCounts[i] > peakMonthCount) {
                peakMonthCount = monthCounts[i];
                peakMonth = i;
            }
        }
        const peakMonthName = new Date(2024, peakMonth, 1).toLocaleDateString('es-ES', {
            month: 'long',
        });

        let bestYear = currentYear;
        let bestYearCount = 0;
        for (const [y, cnt] of yearCounts) {
            if (cnt > bestYearCount) {
                bestYearCount = cnt;
                bestYear = y;
            }
        }

        const monthLabel = isCurrentYear
            ? 'Eventos este mes'
            : isPastYear
              ? 'Eventos en Dic'
              : 'Eventos en Ene';
        const quarterLabel = `Trimestre Q${currentQuarterForStats}`;
        const upcomingLabel = isCurrentYear
            ? `Próximos ${viewYear}`
            : isPastYear
              ? `Pendientes ${viewYear}`
              : `Programados ${viewYear}`;

        return [
            { icon: faGamepad, value: games.length, label: 'Total Histórico', color: 'var(--vj-cyan)' },
            {
                icon: faCalendarWeek,
                value: gamesThisYear,
                label: `Lanzamientos ${viewYear}`,
                color: 'var(--vj-magenta)',
            },
            { icon: faCalendarCheck, value: gamesThisQuarter, label: quarterLabel, color: 'var(--vj-lime)' },
            { icon: faCalendarDays, value: gamesThisMonth, label: monthLabel, color: 'var(--vj-yellow)' },
            { icon: faRocket, value: upcomingThisYear, label: upcomingLabel, color: 'var(--vj-red)' },
            { icon: faChartLine, value: monthlyAverage, label: 'Promedio mensual', color: 'var(--vj-blue)' },
            {
                icon: faFire,
                value: peakMonthCount,
                label: `Mes pico (${peakMonthName})`,
                color: 'var(--vj-magenta)',
            },
            {
                icon: faTrophy,
                value: String(bestYear),
                label: 'Año más activo',
                color: 'var(--vj-cyan)',
                subValue: `(${bestYearCount} juegos)`,
            },
        ];
    }, [games, viewYear]);

    return (
        <div
            className="flex flex-wrap gap-3 mb-8"
            role="group"
            aria-label="Resumen estadístico del calendario"
        >
            {statItems.map(({ icon, value, label, color, subValue }) => (
                <div
                    key={label}
                    className="flex items-center gap-2.5 bg-vj-surface border border-vj-border/60 rounded-vj px-4 py-2.5"
                >
                    <div
                        className="w-8 h-8 rounded-vj-sm flex items-center justify-center flex-shrink-0"
                        style={{ background: `color-mix(in srgb, ${color} 12%, transparent)` }}
                        aria-hidden="true"
                    >
                        <FontAwesomeIcon icon={icon} style={{ color }} className="text-xs" aria-hidden="true" />
                    </div>
                    <div>
                        <div className="flex items-baseline gap-1.5">
                            <p className="text-vj-text font-black text-lg leading-none">{value}</p>
                            {subValue && (
                                <span className="text-xs text-vj-text-soft font-medium">{subValue}</span>
                            )}
                        </div>
                        <p className="text-vj-muted text-xs font-medium uppercase tracking-wide">{label}</p>
                    </div>
                </div>
            ))}
        </div>
    );
});

const CalendarPage = ({ games, onNavigateToCatalog, onEventClick }: CalendarPageProps) => {
    const today = useMemo(() => new Date(), []);
    const dropdownRef = useRef<HTMLDivElement>(null);

    const [viewYear, setViewYear] = useState<number>(today.getFullYear());
    const [viewMonth, setViewMonth] = useState<number>(today.getMonth());
    const [viewMode, setViewMode] = useState<CalendarViewMode>('month');
    const [isDropdownOpen, setIsDropdownOpen] = useState(false);
    const [brokenCovers, setBrokenCovers] = useState<Record<string, boolean>>({});

    const viewQuarter = Math.floor(viewMonth / 3);

    const { availableYears, yearCountsMap } = useMemo(() => {
        const years = new Set<number>();
        const counts: Record<number, number> = {};
        const currentYear = today.getFullYear();

        years.add(currentYear);

        for (const game of games) {
            const parsed = parseReleaseDate(game.releaseDate);
            if (parsed) {
                const year = parsed.getFullYear();
                if (year > 1980 && year <= currentYear + 20) {
                    years.add(year);
                    counts[year] = (counts[year] || 0) + 1;
                }
            }
        }
        return {
            availableYears: Array.from(years).sort((a, b) => b - a),
            yearCountsMap: counts,
        };
    }, [games, today]);

    const gamesByDate = useMemo(() => groupGamesByDate(games), [games]);

    const monthCells = useMemo(
        () => buildMonthGrid(viewYear, viewMonth, today),
        [viewYear, viewMonth, today]
    );

    const releasesForViewYear = useMemo(
        () =>
            games
                .flatMap((game) => {
                    const releaseDate = parseReleaseDate(game.releaseDate);
                    return releaseDate && releaseDate.getFullYear() === viewYear
                        ? [{ game, releaseDate }]
                        : [];
                })
                .sort((a, b) => a.releaseDate.getTime() - b.releaseDate.getTime()),
        [games, viewYear]
    );

    const monthReleasesCount = useMemo(
        () =>
            releasesForViewYear.filter(({ releaseDate }) => releaseDate.getMonth() === viewMonth)
                .length,
        [releasesForViewYear, viewMonth]
    );

    const quarterColumns = useMemo(
        () => getQuarterColumns(games, viewYear, viewQuarter),
        [games, viewYear, viewQuarter]
    );

    const quarterReleasesCount = useMemo(
        () => quarterColumns.reduce((acc, col) => acc + col.games.length, 0),
        [quarterColumns]
    );

    // Top Steam-style showcase: "Lanzados el último mes" when on current year,
    // or the latest 6 releases of viewYear when browsing another year.
    const showcase = useMemo(() => {
        const isCurrentYear = viewYear === today.getFullYear();
        if (isCurrentYear) {
            const recent = getRecentMonthReleases(games, today, 6);
            if (recent.length > 0) {
                return {
                    title: 'Lanzados el último mes',
                    subtitle: 'Últimos 30 días',
                    items: recent,
                };
            }
        }
        const yearLatest = [...releasesForViewYear]
            .reverse()
            .slice(0, 6)
            .map(({ game, releaseDate }) => ({ game, date: releaseDate }));
        return {
            title: `Destacados de ${viewYear}`,
            subtitle: `${releasesForViewYear.length} ${releasesForViewYear.length === 1 ? 'lanzamiento' : 'lanzamientos'} en el año`,
            items: yearLatest,
        };
    }, [games, releasesForViewYear, today, viewYear]);

    // Nearest month with releases in viewYear (helpful when browsing an empty month)
    const nearestActiveMonth = useMemo(() => {
        if (monthReleasesCount > 0 || releasesForViewYear.length === 0) return null;
        const activeMonths = Array.from(
            new Set(releasesForViewYear.map(({ releaseDate }) => releaseDate.getMonth()))
        );
        let best = activeMonths[0];
        let bestDist = Math.abs(best - viewMonth);
        for (const m of activeMonths) {
            const dist = Math.abs(m - viewMonth);
            if (dist < bestDist) {
                best = m;
                bestDist = dist;
            }
        }
        return {
            month: best,
            label: `${MONTHS_FULL_ES[best]} ${viewYear}`,
        };
    }, [monthReleasesCount, releasesForViewYear, viewMonth, viewYear]);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsDropdownOpen(false);
            }
        };
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setIsDropdownOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, []);

    const handleSelectYear = useCallback(
        (year: number) => {
            setViewYear(year);
            setIsDropdownOpen(false);
            if (year === today.getFullYear()) {
                setViewMonth(today.getMonth());
                return;
            }
            const yearMonths = games
                .map((g) => parseReleaseDate(g.releaseDate))
                .filter((d): d is Date => d !== null && d.getFullYear() === year)
                .map((d) => d.getMonth());
            if (yearMonths.length > 0) {
                setViewMonth(Math.max(...yearMonths));
            } else {
                setViewMonth(0);
            }
        },
        [games, today]
    );

    const handlePrevPeriod = useCallback(() => {
        if (viewMode === 'quarter') {
            const nextMonth = viewQuarter * 3 - 3;
            const d = new Date(viewYear, nextMonth, 1);
            setViewYear(d.getFullYear());
            setViewMonth(d.getMonth());
            return;
        }
        if (viewMode === 'list') {
            setViewYear((y) => y - 1);
            return;
        }
        const d = new Date(viewYear, viewMonth - 1, 1);
        setViewYear(d.getFullYear());
        setViewMonth(d.getMonth());
    }, [viewMode, viewMonth, viewQuarter, viewYear]);

    const handleNextPeriod = useCallback(() => {
        if (viewMode === 'quarter') {
            const nextMonth = viewQuarter * 3 + 3;
            const d = new Date(viewYear, nextMonth, 1);
            setViewYear(d.getFullYear());
            setViewMonth(d.getMonth());
            return;
        }
        if (viewMode === 'list') {
            setViewYear((y) => y + 1);
            return;
        }
        const d = new Date(viewYear, viewMonth + 1, 1);
        setViewYear(d.getFullYear());
        setViewMonth(d.getMonth());
    }, [viewMode, viewMonth, viewQuarter, viewYear]);

    const handleGoToday = useCallback(() => {
        setViewYear(today.getFullYear());
        setViewMonth(today.getMonth());
    }, [today]);

    const isViewingCurrentPeriod =
        viewYear === today.getFullYear() &&
        (viewMode === 'list' ||
            (viewMode === 'quarter'
                ? viewQuarter === Math.floor(today.getMonth() / 3)
                : viewMonth === today.getMonth()));

    const activePeriodTitle =
        viewMode === 'month'
            ? `${MONTHS_FULL_ES[viewMonth]} de ${viewYear}`
            : viewMode === 'quarter'
              ? `T${viewQuarter + 1} ${viewYear} · ${QUARTER_RANGES[viewQuarter]}`
              : `Lanzamientos de ${viewYear}`;

    const activePeriodCount =
        viewMode === 'month'
            ? monthReleasesCount
            : viewMode === 'quarter'
              ? quarterReleasesCount
              : releasesForViewYear.length;

    return (
        <PageLayout backButton={{ onClick: onNavigateToCatalog }} className="relative z-10">
            {/* Page header */}
            <section className="mb-8" aria-labelledby="calendar-title">
                <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4 mb-6">
                    <div className="flex-1">
                        <h1
                            id="calendar-title"
                            className="text-[length:var(--vj-text-display)] font-black text-vj-text leading-[1.08] tracking-tight mb-3 text-balance"
                        >
                            Calendario de lanzamientos
                        </h1>
                        <p className="text-vj-text-soft text-base md:text-lg max-w-2xl leading-relaxed">
                            Explora los lanzamientos de videojuegos venezolanos por mes, trimestre o historial completo.
                        </p>
                    </div>

                    {/* Year Selector */}
                    <div
                        className="flex items-center gap-3 self-start md:self-auto relative z-20"
                        ref={dropdownRef}
                    >
                        <FontAwesomeIcon
                            icon={faCalendarDays}
                            className="text-vj-cyan hidden sm:block"
                            aria-hidden="true"
                        />
                        <span className="text-vj-text font-medium text-sm hidden sm:block">Año:</span>

                        <div className="relative">
                            <button
                                type="button"
                                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                                aria-expanded={isDropdownOpen}
                                aria-haspopup="listbox"
                                aria-label="Seleccionar año del calendario"
                                className="flex items-center justify-between min-w-[210px] min-h-[44px] bg-vj-surface-2 hover:bg-vj-surface border border-vj-border hover:border-vj-cyan rounded-vj-sm px-4 py-2 text-vj-text font-bold transition-colors shadow-lg cursor-pointer"
                            >
                                <div className="flex items-center gap-2">
                                    <span className="text-lg tabular-nums">{viewYear}</span>
                                    {yearCountsMap[viewYear] > 0 && (
                                        <span className="bg-vj-cyan/15 text-vj-cyan text-xs uppercase font-black tracking-wider px-2 py-0.5 rounded-vj-sm border border-vj-cyan/40 tabular-nums">
                                            {yearCountsMap[viewYear]} Juegos
                                        </span>
                                    )}
                                </div>
                                <FontAwesomeIcon
                                    icon={faChevronDown}
                                    aria-hidden="true"
                                    className={`text-vj-cyan transition-transform duration-300 ml-3 ${
                                        isDropdownOpen ? 'rotate-180' : ''
                                    }`}
                                />
                            </button>

                            {isDropdownOpen && (
                                <div
                                    role="listbox"
                                    aria-label="Años disponibles"
                                    className="absolute top-full right-0 mt-2 w-full min-w-[220px] max-h-[350px] overflow-y-auto bg-vj-surface border border-vj-border rounded-vj shadow-[0_10px_40px_-5px_rgba(0,0,0,0.6)] z-50 animate-fade-in-fast"
                                >
                                    <div className="p-1.5 flex flex-col gap-1">
                                        {availableYears.map((year) => {
                                            const count = yearCountsMap[year] || 0;
                                            const isActive = viewYear === year;

                                            return (
                                                <button
                                                    key={year}
                                                    type="button"
                                                    role="option"
                                                    aria-selected={isActive}
                                                    onClick={() => handleSelectYear(year)}
                                                    className={`w-full min-h-[44px] flex items-center justify-between px-3 py-2 rounded-vj-sm transition-colors text-left cursor-pointer border ${
                                                        isActive
                                                            ? 'bg-vj-yellow text-vj-ink border-vj-yellow font-black'
                                                            : 'text-vj-text-soft hover:bg-vj-surface-2 hover:text-vj-text border-transparent'
                                                    }`}
                                                >
                                                    <span className="font-bold tabular-nums">{year}</span>

                                                    {count > 0 ? (
                                                        <span
                                                            className={`text-xs font-bold px-2 py-0.5 rounded-vj-sm tabular-nums ${
                                                                isActive
                                                                    ? 'bg-vj-ink text-vj-yellow'
                                                                    : 'bg-vj-surface-2 text-vj-text-soft border border-vj-border'
                                                            }`}
                                                        >
                                                            {count} {count === 1 ? 'juego' : 'juegos'}
                                                        </span>
                                                    ) : (
                                                        <span
                                                            className={`text-xs font-medium px-2 py-0.5 ${
                                                                isActive ? 'text-vj-ink' : 'text-vj-muted'
                                                            }`}
                                                        >
                                                            Sin reg.
                                                        </span>
                                                    )}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                <CalendarStats games={games} viewYear={viewYear} />
            </section>

            {/* ── Band 1: Steam-style Cover Showcase ("Lanzados el último mes" / Year Highlights) ── */}
            {showcase.items.length > 0 && (
                <section
                    aria-labelledby="calendar-recent-heading"
                    data-testid="calendar-recent-showcase"
                    className="mb-10 rounded-vj bg-vj-surface border border-vj-border-soft p-5 sm:p-6 shadow-2xl"
                    style={{
                        backgroundImage:
                            'radial-gradient(ellipse 90% 140% at 10% 0%, rgba(34,211,238,0.14) 0%, rgba(34,211,238,0) 70%)',
                    }}
                >
                    <div className="flex flex-wrap items-baseline justify-between gap-2 mb-5">
                        <h2
                            id="calendar-recent-heading"
                            className="text-base sm:text-lg font-black uppercase tracking-[0.08em] text-vj-text"
                        >
                            {showcase.title}
                        </h2>
                        <span className="text-xs font-bold uppercase tracking-[0.08em] text-vj-cyan">
                            {showcase.subtitle}
                        </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {showcase.items.map(({ game, date }) => (
                            <SteamReleaseCard
                                key={String(game.uid || game.slug || game.id)}
                                game={game}
                                releaseDate={date}
                                onClick={onEventClick}
                            />
                        ))}
                    </div>
                </section>
            )}

            {/* ── Band 2: Visual Calendar Panel (Steam Grid + Home Quarter Band + List) ── */}
            <section
                aria-labelledby="calendar-panel-heading"
                data-testid="calendar-main-panel"
                className="rounded-vj bg-vj-surface border border-vj-border-soft shadow-2xl overflow-hidden"
                style={{
                    backgroundImage:
                        'radial-gradient(ellipse 90% 140% at 10% 0%, rgba(34,211,238,0.16) 0%, rgba(34,211,238,0) 65%)',
                }}
            >
                <div className="p-5 sm:p-6 lg:p-7 space-y-6">
                    {/* Calendar Toolbar */}
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-vj-hairline">
                        {/* Left: Prev / Next / Today */}
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={handlePrevPeriod}
                                aria-label="Periodo anterior"
                                className="w-11 h-11 rounded-vj-sm bg-vj-bg-deep/70 hover:bg-vj-surface-2 border border-vj-border hover:border-vj-yellow text-vj-text flex items-center justify-center transition-colors cursor-pointer"
                            >
                                <FontAwesomeIcon icon={faChevronLeft} className="text-xs" aria-hidden="true" />
                            </button>
                            <button
                                type="button"
                                onClick={handleNextPeriod}
                                aria-label="Siguiente periodo"
                                className="w-11 h-11 rounded-vj-sm bg-vj-bg-deep/70 hover:bg-vj-surface-2 border border-vj-border hover:border-vj-yellow text-vj-text flex items-center justify-center transition-colors cursor-pointer"
                            >
                                <FontAwesomeIcon icon={faChevronRight} className="text-xs" aria-hidden="true" />
                            </button>
                            <button
                                type="button"
                                onClick={handleGoToday}
                                disabled={isViewingCurrentPeriod}
                                className="min-h-[44px] px-4 rounded-vj-sm bg-vj-bg-deep/70 hover:bg-vj-surface-2 disabled:opacity-40 disabled:pointer-events-none border border-vj-border hover:border-vj-cyan text-xs font-black uppercase tracking-[0.08em] text-vj-text transition-colors cursor-pointer"
                            >
                                Hoy
                            </button>
                        </div>

                        {/* Center: Active Period Title + Count */}
                        <div className="flex flex-wrap items-center gap-2.5 md:justify-center">
                            <h2
                                id="calendar-panel-heading"
                                className="text-xl sm:text-2xl font-black text-vj-text tracking-tight"
                            >
                                {activePeriodTitle}
                            </h2>
                            <span className="px-2.5 py-0.5 rounded-vj-sm bg-vj-bg-deep/80 border border-vj-border text-xs font-black uppercase tracking-[0.06em] text-vj-cyan tabular-nums">
                                {activePeriodCount} {activePeriodCount === 1 ? 'juego' : 'juegos'}
                            </span>
                        </div>

                        {/* Right: View Switcher (Mes | Trimestre | Lista) */}
                        <div
                            className="inline-flex items-center p-1 rounded-vj-sm bg-vj-bg-deep/80 border border-vj-border self-start md:self-auto"
                            role="tablist"
                            aria-label="Modo de vista del calendario"
                        >
                            {(
                                [
                                    { id: 'month', label: 'Mes', icon: faCalendarDays },
                                    { id: 'quarter', label: 'Trimestre', icon: faTableColumns },
                                    { id: 'list', label: 'Lista', icon: faList },
                                ] as const
                            ).map((tab) => {
                                const active = viewMode === tab.id;
                                return (
                                    <button
                                        key={tab.id}
                                        type="button"
                                        role="tab"
                                        aria-selected={active}
                                        onClick={() => setViewMode(tab.id)}
                                        className={`min-h-[36px] px-3 rounded-[6px] text-xs font-black uppercase tracking-[0.06em] inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                                            active
                                                ? 'bg-vj-yellow text-vj-ink shadow-sm'
                                                : 'text-vj-text-soft hover:text-vj-text hover:bg-vj-surface-2/60'
                                        }`}
                                    >
                                        <FontAwesomeIcon icon={tab.icon} className="text-[11px]" aria-hidden="true" />
                                        <span>{tab.label}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* View 1: Steam-style Monthly Visual Calendar Grid */}
                    {viewMode === 'month' && (
                        <>
                            <MonthVisualGrid
                                year={viewYear}
                                month={viewMonth}
                                cells={monthCells}
                                gamesByDate={gamesByDate}
                                onGameClick={onEventClick}
                                nearestMonthLabel={nearestActiveMonth?.label ?? null}
                                onJumpToNearestMonth={
                                    nearestActiveMonth
                                        ? () => setViewMonth(nearestActiveMonth.month)
                                        : undefined
                                }
                            />

                            {monthReleasesCount === 0 && nearestActiveMonth && (
                                <div className="hidden lg:flex items-center justify-between gap-4 px-4 py-3 rounded-vj-sm bg-vj-bg-deep/70 border border-vj-border text-sm">
                                    <span className="text-vj-text-soft">
                                        No hay lanzamientos registrados en{' '}
                                        <strong className="text-vj-text">
                                            {MONTHS_FULL_ES[viewMonth].toLowerCase()} de {viewYear}
                                        </strong>
                                        .
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => setViewMonth(nearestActiveMonth.month)}
                                        className="min-h-[36px] px-3.5 rounded-vj-sm bg-vj-yellow text-vj-ink text-xs font-black uppercase tracking-[0.06em] hover:brightness-105 transition-all cursor-pointer shrink-0"
                                    >
                                        Ir a {nearestActiveMonth.label}
                                    </button>
                                </div>
                            )}
                        </>
                    )}

                    {/* View 2: Home-style Quarter Release Columns */}
                    {viewMode === 'quarter' && (
                        quarterColumns.length > 0 ? (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                                {quarterColumns.map((column) => (
                                    <div key={column.dateKey} className="flex flex-col gap-3 min-w-0">
                                        <div className="flex items-center justify-center gap-1.5 py-1 rounded-vj-sm bg-vj-bg-deep/65 border border-vj-hairline flex-wrap">
                                            <span className="text-xs font-bold uppercase tracking-[0.08em] text-vj-muted">
                                                {column.weekday}
                                            </span>
                                            <span className="text-xs font-black tracking-[0.02em] text-vj-yellow tabular-nums">
                                                {column.dayMonthLabel}
                                            </span>
                                        </div>

                                        <div className="flex flex-col gap-3">
                                            {column.games.map((game) => {
                                                const key = String(game.uid || game.slug || game.id);
                                                const coverSrc = getGameCoverSrc(game);
                                                const primaryPlatform = game.platform?.[0] || 'PC';

                                                return (
                                                    <button
                                                        key={key}
                                                        type="button"
                                                        onClick={() => onEventClick(game)}
                                                        className="group w-full flex flex-col text-left rounded-vj bg-vj-bg-deep border border-vj-hairline hover:border-vj-yellow overflow-hidden transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
                                                    >
                                                        <div className="relative aspect-video w-full overflow-hidden bg-vj-surface-2">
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
                                                                <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-vj-surface-2 to-vj-bg-deep">
                                                                    <FontAwesomeIcon
                                                                        icon={faGamepad}
                                                                        className="text-xl text-vj-muted/60"
                                                                        aria-hidden="true"
                                                                    />
                                                                    <span className="text-xs text-vj-muted font-medium">
                                                                        Sin portada
                                                                    </span>
                                                                </div>
                                                            )}
                                                        </div>

                                                        <div className="px-3 py-2.5 flex flex-col gap-0.5 min-w-0">
                                                            <h3 className="text-sm font-bold text-vj-text truncate group-hover:text-vj-yellow transition-colors">
                                                                {game.title}
                                                            </h3>
                                                            <span className="text-xs font-black uppercase tracking-[0.06em] text-vj-muted truncate">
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
                        ) : (
                            <div className="py-12 px-4 text-center rounded-vj bg-vj-bg-deep/60 border border-vj-hairline space-y-2">
                                <FontAwesomeIcon
                                    icon={faCalendarDays}
                                    className="text-2xl text-vj-muted/60"
                                    aria-hidden="true"
                                />
                                <p className="text-sm text-vj-text-soft font-semibold">
                                    No hay lanzamientos registrados en T{viewQuarter + 1} {viewYear} ({QUARTER_RANGES[viewQuarter]}).
                                </p>
                            </div>
                        )
                    )}

                    {/* View 3: Accessible Year Release List */}
                    {viewMode === 'list' && (
                        <div className="overflow-x-auto">
                            <table className="w-full border-collapse text-left text-sm">
                                <caption className="sr-only">
                                    Lanzamientos de videojuegos del año {viewYear}
                                </caption>
                                <thead>
                                    <tr className="border-b border-vj-border text-xs uppercase tracking-[0.08em] text-vj-muted">
                                        <th scope="col" className="px-3 py-2.5">Fecha</th>
                                        <th scope="col" className="px-3 py-2.5">Juego</th>
                                        <th scope="col" className="px-3 py-2.5 hidden sm:table-cell">Desarrolladores</th>
                                        <th scope="col" className="px-3 py-2.5 hidden md:table-cell">Plataforma</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {releasesForViewYear.length > 0 ? (
                                        releasesForViewYear.map(({ game, releaseDate }) => {
                                            const key = String(game.uid || game.slug || game.id);
                                            const coverSrc = getGameCoverSrc(game);
                                            return (
                                                <tr
                                                    key={key}
                                                    onClick={() => onEventClick(game)}
                                                    className="border-b border-vj-hairline hover:bg-vj-surface-2/60 transition-colors cursor-pointer group"
                                                >
                                                    <td className="px-3 py-2.5 whitespace-nowrap text-vj-yellow font-bold tabular-nums">
                                                        {releaseDate.toLocaleDateString('es-ES', {
                                                            day: '2-digit',
                                                            month: 'short',
                                                            year: 'numeric',
                                                        })}
                                                    </td>
                                                    <th scope="row" className="px-3 py-2.5 font-bold text-vj-text">
                                                        <div className="flex items-center gap-3">
                                                            <div className="w-14 aspect-video rounded overflow-hidden bg-vj-bg-deep border border-vj-hairline shrink-0">
                                                                {coverSrc && !brokenCovers[key] ? (
                                                                    <img
                                                                        src={coverSrc}
                                                                        alt=""
                                                                        loading="lazy"
                                                                        decoding="async"
                                                                        onError={() =>
                                                                            setBrokenCovers((prev) => ({
                                                                                ...prev,
                                                                                [key]: true,
                                                                            }))
                                                                        }
                                                                        className="w-full h-full object-cover"
                                                                    />
                                                                ) : (
                                                                    <div className="w-full h-full flex items-center justify-center text-vj-muted/60">
                                                                        <FontAwesomeIcon
                                                                            icon={faGamepad}
                                                                            className="text-xs"
                                                                            aria-hidden="true"
                                                                        />
                                                                    </div>
                                                                )}
                                                            </div>
                                                            <span className="group-hover:text-vj-yellow transition-colors">
                                                                {game.title}
                                                            </span>
                                                        </div>
                                                    </th>
                                                    <td className="px-3 py-2.5 text-vj-text-soft hidden sm:table-cell">
                                                        {game.developers.join(', ') || 'No especificado'}
                                                    </td>
                                                    <td className="px-3 py-2.5 text-vj-muted text-xs font-bold uppercase tracking-wider hidden md:table-cell">
                                                        {game.platform?.[0] || 'PC'}
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    ) : (
                                        <tr>
                                            <td colSpan={4} className="px-3 py-8 text-center text-vj-text-soft">
                                                No hay lanzamientos registrados para {viewYear}.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </section>
        </PageLayout>
    );
};

export default CalendarPage;
