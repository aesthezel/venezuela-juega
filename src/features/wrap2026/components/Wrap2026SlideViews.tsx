import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faChartColumn,
    faCheck,
    faCopy,
    faDownload,
    faGamepad,
    faHeart,
    faLink,
    faRotateLeft,
} from '@fortawesome/free-solid-svg-icons';
import type { Game } from '@/types';
import type { Wrap2026SlideId, Wrap2026Stats } from '../types';

export interface Wrap2026SlideViewProps {
    slideId: Wrap2026SlideId;
    stats: Wrap2026Stats;
    catalogEnabled: boolean;
    chartsEnabled: boolean;
    developerEnabled: boolean;
    gameDetailEnabled: boolean;
    copiedShare: boolean;
    copiedLink: boolean;
    downloadFeedback: string | null;
    onCopyShare: () => void;
    onCopyLink: () => void;
    onDownloadCard: () => void;
    onRestart: () => void;
    onNavigateFromWrap: (path: string) => void;
    onOpenGameFromWrap: (game: Game) => void;
}

export const Wrap2026SlideView = ({
    slideId,
    stats,
    catalogEnabled,
    chartsEnabled,
    developerEnabled,
    gameDetailEnabled,
    copiedShare,
    copiedLink,
    downloadFeedback,
    onCopyShare,
    onCopyLink,
    onDownloadCard,
    onRestart,
    onNavigateFromWrap,
    onOpenGameFromWrap,
}: Wrap2026SlideViewProps) => {
    switch (slideId) {
        case 'intro': {
            const mosaic = stats.coverMosaicUrls.slice(0, 4);
            return (
                <div className="min-h-full p-6 sm:p-10 lg:p-12 flex flex-col justify-center gap-8 lg:grid lg:grid-cols-12 lg:gap-12 lg:items-center">
                    <div className="lg:col-span-7 space-y-5">
                        <p
                            data-wrap-anim="rise"
                            className="text-xs font-mono font-medium text-vj-muted"
                        >
                            Venezuela Juega {stats.year}
                        </p>
                        <h3
                            data-wrap-anim="rise"
                            className="text-3xl sm:text-4xl lg:text-5xl font-semibold text-vj-text leading-[1.08] tracking-tight text-balance"
                        >
                            Un año histórico para el videojuego venezolano
                        </h3>

                        <div className="pt-2 space-y-2" data-wrap-anim="scale">
                            <p
                                data-wrap-count={String(stats.totalCount)}
                                className="text-6xl sm:text-7xl lg:text-8xl font-semibold text-vj-yellow tabular-nums leading-none tracking-tight"
                            >
                                {stats.totalCount.toLocaleString('es-VE')}
                            </p>
                            <p className="text-sm sm:text-base text-vj-text">
                                obras registradas en {stats.year}
                            </p>
                            {stats.yoyGrowthPct !== null && stats.yoyGrowthPct > 0 && (
                                <p className="text-sm font-mono text-vj-lime tabular-nums">
                                    +{stats.yoyGrowthPct}% frente a {stats.prevYear} ({stats.prevYearTotal})
                                </p>
                            )}
                        </div>
                    </div>

                    {mosaic.length > 0 && (
                        <div
                            className="lg:col-span-5 grid grid-cols-2 gap-3"
                            aria-hidden="true"
                        >
                            {mosaic.map((url) => (
                                <div
                                    key={url}
                                    data-wrap-card
                                    className="aspect-[3/4] rounded-vj-sm overflow-hidden bg-vj-surface"
                                >
                                    <img
                                        src={url}
                                        alt=""
                                        loading="lazy"
                                        decoding="async"
                                        className="w-full h-full object-cover"
                                    />
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            );
        }

        case 'totals': {
            const maxCompare = Math.max(1, stats.totalCount, stats.prevYearTotal);
            const prevPct = Math.round((stats.prevYearTotal / maxCompare) * 100);
            const currPct = Math.round((stats.totalCount / maxCompare) * 100);
            return (
                <div className="min-h-full p-6 sm:p-10 lg:p-12 flex flex-col justify-center gap-8 lg:grid lg:grid-cols-12 lg:gap-12 lg:items-center">
                    <div className="lg:col-span-5 space-y-6">
                        <div className="space-y-2">
                            <p data-wrap-anim="rise" className="text-xs font-mono text-vj-muted">
                                El gran saldo
                            </p>
                            <h3
                                data-wrap-anim="rise"
                                className="text-2xl sm:text-3xl lg:text-4xl font-semibold text-vj-text leading-tight"
                            >
                                Cómo se repartió {stats.year}
                            </h3>
                        </div>

                        <div data-wrap-anim="rise" className="space-y-3.5">
                            <div className="space-y-1.5">
                                <div className="flex items-center justify-between text-xs sm:text-sm font-mono">
                                    <span className="text-vj-text-soft">{stats.prevYear}</span>
                                    <span className="text-vj-text-soft tabular-nums">{stats.prevYearTotal}</span>
                                </div>
                                <div className="h-2.5 rounded-vj-sm bg-vj-surface-2 overflow-hidden">
                                    <div
                                        data-wrap-bar-x
                                        className="h-full rounded-vj-sm bg-vj-text-soft/45 origin-left"
                                        style={{ width: `${Math.max(4, prevPct)}%` }}
                                    />
                                </div>
                            </div>
                            <div className="space-y-1.5">
                                <div className="flex items-center justify-between text-xs sm:text-sm font-mono">
                                    <span className="text-vj-yellow font-medium">{stats.year}</span>
                                    <span className="text-vj-yellow font-medium tabular-nums">{stats.totalCount}</span>
                                </div>
                                <div className="h-2.5 rounded-vj-sm bg-vj-surface-2 overflow-hidden">
                                    <div
                                        data-wrap-bar-x
                                        className="h-full rounded-vj-sm bg-vj-yellow origin-left"
                                        style={{ width: `${Math.max(4, currPct)}%` }}
                                    />
                                </div>
                            </div>
                        </div>

                        <div
                            data-wrap-anim="rise"
                            className="border-t border-vj-hairline pt-4 flex items-baseline justify-between gap-2"
                        >
                            <span className="text-xs sm:text-sm text-vj-text-soft">Archivo histórico</span>
                            <span className="text-sm sm:text-base font-mono font-semibold text-vj-text tabular-nums">
                                {stats.archiveTotalCount.toLocaleString('es-VE')} obras
                            </span>
                        </div>
                    </div>

                    <div className="lg:col-span-7 grid grid-cols-2 border-t border-vj-hairline">
                        <div data-wrap-card className="py-6 pr-4 sm:py-8 sm:pr-8 border-b border-r border-vj-hairline space-y-1.5">
                            <p className="text-xs font-mono text-vj-muted">Total {stats.year}</p>
                            <p
                                data-wrap-count={String(stats.totalCount)}
                                className="text-4xl sm:text-5xl font-semibold text-vj-yellow tabular-nums leading-none"
                            >
                                {stats.totalCount.toLocaleString('es-VE')}
                            </p>
                            <p className="text-xs sm:text-sm text-vj-text-soft">juegos y prototipos</p>
                        </div>
                        <div data-wrap-card className="py-6 pl-4 sm:py-8 sm:pl-8 border-b border-vj-hairline space-y-1.5">
                            <p className="text-xs font-mono text-vj-muted">Catálogo</p>
                            <p
                                data-wrap-count={String(stats.catalogCount)}
                                className="text-4xl sm:text-5xl font-semibold text-vj-text tabular-nums leading-none"
                            >
                                {stats.catalogCount.toLocaleString('es-VE')}
                            </p>
                            <p className="text-xs sm:text-sm text-vj-text-soft">proyectos principales</p>
                        </div>
                        <div data-wrap-card className="py-6 pr-4 sm:py-8 sm:pr-8 border-r border-vj-hairline space-y-1.5">
                            <p className="text-xs font-mono text-vj-muted">Game Jams</p>
                            <p
                                data-wrap-count={String(stats.jamCount)}
                                className="text-4xl sm:text-5xl font-semibold text-vj-text tabular-nums leading-none"
                            >
                                {stats.jamCount.toLocaleString('es-VE')}
                            </p>
                            <p className="text-xs sm:text-sm text-vj-text-soft">entregas en maratones</p>
                        </div>
                        <div data-wrap-card className="py-6 pl-4 sm:py-8 sm:pl-8 space-y-1.5">
                            <p className="text-xs font-mono text-vj-muted">Lanzados</p>
                            <p
                                data-wrap-count={String(stats.releasedCount)}
                                className="text-4xl sm:text-5xl font-semibold text-vj-text tabular-nums leading-none"
                            >
                                {stats.releasedCount.toLocaleString('es-VE')}
                            </p>
                            <p className="text-xs sm:text-sm text-vj-text-soft">{stats.inDevCount} en desarrollo</p>
                        </div>
                    </div>
                </div>
            );
        }

        case 'jams': {
            const topVenues = stats.jamVenues.slice(0, 5);
            return (
                <div className="min-h-full p-6 sm:p-10 lg:p-12 flex flex-col justify-center gap-8 lg:grid lg:grid-cols-12 lg:gap-12 lg:items-center">
                    <div className="lg:col-span-5 space-y-5">
                        <p data-wrap-anim="rise" className="text-xs font-mono text-vj-muted">
                            Game Jams
                        </p>
                        <div className="space-y-1.5" data-wrap-anim="scale">
                            <p
                                data-wrap-count={String(stats.jamCount)}
                                className="text-5xl sm:text-6xl lg:text-7xl font-semibold text-vj-yellow tabular-nums leading-none"
                            >
                                {stats.jamCount.toLocaleString('es-VE')}
                            </p>
                            <p className="text-base sm:text-lg text-vj-text">
                                juegos creados en Game Jams
                            </p>
                        </div>
                        <p data-wrap-anim="rise" className="text-sm text-vj-text-soft leading-relaxed">
                            {stats.totalActiveVenues} sedes y encuentros activos en {stats.year}
                            {stats.jamGrowthPct !== null && stats.jamGrowthPct > 0
                                ? ` (+${stats.jamGrowthPct}% frente a ${stats.prevYear})`
                                : ''}
                            .
                        </p>

                        {stats.featuredJamMilestones.length > 0 && (
                            <div data-wrap-anim="rise" className="border-t border-vj-hairline pt-4 space-y-1.5">
                                <p className="text-xs font-mono text-vj-muted">Encuentros destacados</p>
                                <p className="text-sm text-vj-text-soft leading-relaxed">
                                    {stats.featuredJamMilestones
                                        .slice(0, 4)
                                        .map((jam) => jam.shortName)
                                        .join(', ')}
                                </p>
                            </div>
                        )}
                    </div>

                    <div className="lg:col-span-7 space-y-5">
                        {topVenues.map((venue, idx) => (
                            <div key={venue.uid} data-wrap-card className="space-y-1.5">
                                <div className="flex items-baseline justify-between gap-3">
                                    <div className="min-w-0">
                                        <p className="text-sm font-medium text-vj-text truncate">
                                            {venue.venue}
                                        </p>
                                        <p className="text-xs text-vj-muted truncate">{venue.city}</p>
                                    </div>
                                    <span
                                        className={`text-sm font-mono font-semibold tabular-nums shrink-0 ${
                                            idx === 0 ? 'text-vj-yellow' : 'text-vj-text-soft'
                                        }`}
                                    >
                                        {venue.count}
                                    </span>
                                </div>
                                <div className="h-2 rounded-vj-sm bg-vj-surface-2 overflow-hidden">
                                    <div
                                        data-wrap-bar-x
                                        className={`h-full rounded-vj-sm origin-left ${
                                            idx === 0 ? 'bg-vj-yellow' : 'bg-vj-text-soft/35'
                                        }`}
                                        style={{ width: `${Math.max(6, venue.pctOfMax)}%` }}
                                    />
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            );
        }

        case 'timeline': {
            const peak = stats.peakMonth;
            return (
                <div className="min-h-full p-6 sm:p-10 lg:p-12 flex flex-col justify-between gap-6">
                    <div className="space-y-2">
                        <p data-wrap-anim="rise" className="text-xs font-mono text-vj-muted">
                            Ritmo del año
                        </p>
                        <h3
                            data-wrap-anim="rise"
                            className="text-2xl sm:text-3xl lg:text-4xl font-semibold text-vj-text leading-tight"
                        >
                            {stats.activeMonthsCount} meses con lanzamientos y jams
                        </h3>
                        {peak && (
                            <p data-wrap-anim="rise" className="text-sm sm:text-base text-vj-text-soft">
                                {peak.fullLabel} concentró el pico con{' '}
                                <span className="font-mono font-semibold text-vj-yellow tabular-nums">
                                    {peak.total}
                                </span>{' '}
                                obras.
                            </p>
                        )}
                    </div>

                    <div
                        className="my-auto rounded-vj bg-vj-surface/50 px-3 sm:px-6 pt-6 pb-4 space-y-3"
                        data-wrap-anim="rise"
                    >
                        <div className="h-52 sm:h-64 lg:h-72 flex items-end justify-between gap-1.5 sm:gap-3 lg:gap-4">
                            {stats.monthlyActivity.map((m) => {
                                const isPeak = peak !== null && m.month === peak.month;
                                const heightPct = m.total > 0 ? Math.max(6, m.pctOfMax) : 2;
                                return (
                                    <div
                                        key={m.month}
                                        className="flex-1 h-full flex flex-col items-center justify-end gap-1.5"
                                    >
                                        <span
                                            className={`text-xs font-mono tabular-nums ${
                                                isPeak ? 'text-vj-yellow font-semibold' : 'text-vj-muted'
                                            }`}
                                        >
                                            {m.total > 0 ? m.total : ''}
                                        </span>
                                        <div
                                            data-wrap-bar-y
                                            className={`w-full rounded-vj-sm origin-bottom ${
                                                isPeak
                                                    ? 'bg-vj-yellow'
                                                    : m.total > 0
                                                      ? 'bg-vj-text-soft/40'
                                                      : 'bg-vj-surface-2'
                                            }`}
                                            style={{ height: `${heightPct}%` }}
                                        />
                                    </div>
                                );
                            })}
                        </div>

                        <div className="flex items-center justify-between gap-1.5 sm:gap-3 lg:gap-4 border-t border-vj-hairline pt-2.5">
                            {stats.monthlyActivity.map((m) => (
                                <span
                                    key={m.month}
                                    className="flex-1 text-center text-xs font-mono text-vj-muted"
                                >
                                    <span className="sm:hidden">{m.shortLabel.slice(0, 1)}</span>
                                    <span className="hidden sm:inline">{m.shortLabel}</span>
                                </span>
                            ))}
                        </div>
                    </div>

                    <div
                        data-wrap-anim="rise"
                        className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-vj-hairline pt-4"
                    >
                        {[
                            { label: 'Febrero', note: 'Global Game Jam y arranque del calendario.' },
                            { label: 'Julio', note: 'Juntos: Game Jam para Venezuela.' },
                            { label: 'Octubre', note: 'GameJam+ y Women Game Jam Venezuela.' },
                        ].map((moment) => (
                            <div key={moment.label} className="space-y-0.5">
                                <p className="text-sm font-semibold text-vj-text">{moment.label}</p>
                                <p className="text-xs sm:text-sm text-vj-muted leading-snug">{moment.note}</p>
                            </div>
                        ))}
                    </div>
                </div>
            );
        }

        case 'craft': {
            return (
                <div className="min-h-full p-6 sm:p-10 lg:p-12 flex flex-col justify-center gap-8 lg:grid lg:grid-cols-12 lg:gap-12 lg:items-center">
                    <div className="lg:col-span-6 space-y-6">
                        <div className="space-y-2">
                            <p data-wrap-anim="rise" className="text-xs font-mono text-vj-muted">
                                Motores y géneros
                            </p>
                            <h3
                                data-wrap-anim="rise"
                                className="text-2xl sm:text-3xl lg:text-4xl font-semibold text-vj-text leading-tight"
                            >
                                Con qué se construyó {stats.year}
                            </h3>
                        </div>

                        <div className="space-y-4">
                            {stats.topEngines.length > 0 ? (
                                stats.topEngines.map((engine, idx) => (
                                    <div key={engine.label} data-wrap-card className="space-y-1.5">
                                        <div className="flex items-center justify-between text-xs sm:text-sm">
                                            <span className="font-medium text-vj-text">{engine.label}</span>
                                            <span
                                                className={`font-mono tabular-nums ${
                                                    idx === 0 ? 'text-vj-yellow font-medium' : 'text-vj-text-soft'
                                                }`}
                                            >
                                                {engine.count} obras
                                            </span>
                                        </div>
                                        <div className="h-2 rounded-vj-sm bg-vj-surface-2 overflow-hidden">
                                            <div
                                                data-wrap-bar-x
                                                className={`h-full rounded-vj-sm origin-left ${
                                                    idx === 0 ? 'bg-vj-yellow' : 'bg-vj-text-soft/35'
                                                }`}
                                                style={{ width: `${Math.max(8, engine.pctOfMax)}%` }}
                                            />
                                        </div>
                                    </div>
                                ))
                            ) : (
                                <p className="text-sm text-vj-text-soft">
                                    Motores aún en proceso de documentación para este periodo.
                                </p>
                            )}
                        </div>
                    </div>

                    <div className="lg:col-span-6 space-y-6">
                        {stats.topGenres.length > 0 && (
                            <div
                                data-wrap-anim="rise"
                                className="border-t border-vj-hairline pt-4 space-y-3"
                            >
                                <p className="text-xs font-mono text-vj-muted">Géneros más explorados</p>
                                <div className="flex flex-wrap gap-2">
                                    {stats.topGenres.map((genre) => (
                                        <span
                                            key={genre.label}
                                            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-vj-sm bg-vj-surface text-xs sm:text-sm text-vj-text"
                                        >
                                            <span>{genre.label}</span>
                                            <span className="font-mono text-vj-muted tabular-nums">{genre.count}</span>
                                        </span>
                                    ))}
                                </div>
                            </div>
                        )}

                        {(stats.topPlatforms.length > 0 || stats.topStores.length > 0) && (
                            <div
                                data-wrap-anim="rise"
                                className="border-t border-vj-hairline pt-4 space-y-3"
                            >
                                <p className="text-xs font-mono text-vj-muted">Plataformas y tiendas</p>
                                <div className="grid grid-cols-2 gap-x-6 gap-y-2">
                                    {stats.topPlatforms.slice(0, 4).map((plat) => (
                                        <div
                                            key={plat.label}
                                            className="flex items-baseline justify-between gap-2 text-xs sm:text-sm"
                                        >
                                            <span className="text-vj-text-soft truncate">{plat.label}</span>
                                            <span className="font-mono text-vj-text tabular-nums">{plat.count}</span>
                                        </div>
                                    ))}
                                    {stats.topStores.slice(0, 4).map((store) => (
                                        <div
                                            key={store.label}
                                            className="flex items-baseline justify-between gap-2 text-xs sm:text-sm"
                                        >
                                            <span className="text-vj-text-soft truncate">{store.label}</span>
                                            <span className="font-mono text-vj-text tabular-nums">{store.count}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            );
        }

        case 'creators': {
            return (
                <div className="min-h-full p-6 sm:p-10 lg:p-12 flex flex-col justify-center gap-8 lg:grid lg:grid-cols-12 lg:gap-12 lg:items-center">
                    <div className="lg:col-span-5 space-y-4">
                        <p data-wrap-anim="rise" className="text-xs font-mono text-vj-muted">
                            Talento venezolano
                        </p>
                        <div data-wrap-anim="scale" className="space-y-1.5">
                            <p
                                data-wrap-count={String(stats.uniqueCreatorsCount)}
                                className="text-5xl sm:text-6xl lg:text-7xl font-semibold text-vj-yellow tabular-nums leading-none"
                            >
                                {stats.uniqueCreatorsCount.toLocaleString('es-VE')}
                            </p>
                            <p className="text-base text-vj-text">
                                creadores y estudios acreditados
                            </p>
                        </div>
                        <p data-wrap-anim="rise" className="text-sm text-vj-text-soft leading-relaxed tabular-nums">
                            Promedio de {stats.avgTeamSize.toLocaleString('es-VE')} integrantes por obra y{' '}
                            {stats.collaborativeGamesCount.toLocaleString('es-VE')} proyectos colaborativos.
                        </p>
                    </div>

                    <div className="lg:col-span-7 space-y-2.5">
                        <p data-wrap-anim="rise" className="text-xs font-mono text-vj-muted">
                            Más activos en {stats.year}
                        </p>
                        <div className="divide-y divide-vj-hairline border-y border-vj-hairline">
                            {stats.topCreators.map((creator, idx) => {
                                const canOpenProfile = developerEnabled && Boolean(creator.slug);
                                const inner = (
                                    <>
                                        <div className="flex items-center gap-4 min-w-0">
                                            <span className="w-5 text-xs font-mono text-vj-muted tabular-nums shrink-0">
                                                {idx + 1}
                                            </span>
                                            <span className="text-sm sm:text-base font-medium text-vj-text truncate">
                                                {creator.name}
                                            </span>
                                        </div>
                                        <span className="shrink-0 text-xs sm:text-sm font-mono text-vj-text-soft tabular-nums">
                                            {creator.total} obras
                                        </span>
                                    </>
                                );

                                if (canOpenProfile) {
                                    return (
                                        <button
                                            key={creator.name}
                                            type="button"
                                            data-wrap-card
                                            data-wrap-interactive="true"
                                            onClick={() => onNavigateFromWrap(`/developer/${creator.slug}`)}
                                            className="w-full min-h-[48px] px-2 hover:bg-vj-surface flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
                                        >
                                            {inner}
                                        </button>
                                    );
                                }

                                return (
                                    <div
                                        key={creator.name}
                                        data-wrap-card
                                        className="w-full min-h-[48px] px-2 flex items-center justify-between gap-3"
                                    >
                                        {inner}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            );
        }

        case 'showcase': {
            const hasTelemetry =
                stats.communityTelemetry.totalVisits > 0 || stats.communityTelemetry.totalLikes > 0;
            return (
                <div className="min-h-full p-6 sm:p-10 lg:p-12 flex flex-col justify-between gap-6">
                    <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-3">
                        <div className="space-y-1.5">
                            <p data-wrap-anim="rise" className="text-xs font-mono text-vj-muted">
                                Vitrina {stats.year}
                            </p>
                            <h3
                                data-wrap-anim="rise"
                                className="text-2xl sm:text-3xl lg:text-4xl font-semibold text-vj-text leading-tight"
                            >
                                Proyectos que marcaron el año
                            </h3>
                        </div>

                        {hasTelemetry && (
                            <p
                                data-wrap-anim="rise"
                                className="inline-flex items-center gap-4 text-xs sm:text-sm font-mono text-vj-text-soft tabular-nums shrink-0"
                            >
                                <span>{stats.communityTelemetry.totalVisits.toLocaleString('es-VE')} visitas</span>
                                <span className="inline-flex items-center gap-1.5 text-vj-text">
                                    <FontAwesomeIcon icon={faHeart} className="text-vj-red" aria-hidden="true" />
                                    {stats.communityTelemetry.totalLikes.toLocaleString('es-VE')}
                                </span>
                            </p>
                        )}
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4 my-auto">
                        {stats.showcaseGames.map((item) => (
                            <button
                                key={item.key}
                                type="button"
                                data-wrap-card
                                data-wrap-interactive="true"
                                onClick={() => {
                                    if (gameDetailEnabled && item.slug) {
                                        onNavigateFromWrap(`/game/${item.slug}`);
                                    } else {
                                        onOpenGameFromWrap(item.game);
                                    }
                                }}
                                className="group relative aspect-[4/3] sm:aspect-[16/10] rounded-vj-sm overflow-hidden border border-transparent hover:border-vj-yellow/60 bg-vj-surface text-left transition-colors cursor-pointer"
                            >
                                {item.coverSrc ? (
                                    <img
                                        src={item.coverSrc}
                                        alt=""
                                        loading="lazy"
                                        decoding="async"
                                        className="w-full h-full object-cover"
                                    />
                                ) : (
                                    <div className="w-full h-full flex items-center justify-center bg-vj-bg-deep text-vj-muted">
                                        <FontAwesomeIcon icon={faGamepad} className="text-2xl" aria-hidden="true" />
                                    </div>
                                )}
                                <div
                                    aria-hidden="true"
                                    className="pointer-events-none absolute inset-0"
                                    style={{
                                        background:
                                            'linear-gradient(180deg, transparent 35%, color-mix(in srgb, var(--vj-bg-deep) 92%, transparent) 100%)',
                                    }}
                                />
                                <div className="absolute bottom-0 inset-x-0 p-3 space-y-0.5">
                                    <p className="text-xs sm:text-sm font-semibold text-vj-text line-clamp-1 group-hover:text-vj-yellow transition-colors">
                                        {item.title}
                                    </p>
                                    <p className="text-xs text-vj-text-soft truncate">
                                        {item.developer}
                                    </p>
                                </div>
                            </button>
                        ))}
                    </div>
                </div>
            );
        }

        case 'finale': {
            return (
                <div className="min-h-full p-6 sm:p-10 lg:p-12 flex flex-col justify-center gap-8 lg:grid lg:grid-cols-12 lg:gap-12 lg:items-center">
                    <div className="lg:col-span-5 space-y-6">
                        <div className="space-y-2.5">
                            <p data-wrap-anim="rise" className="text-xs font-mono text-vj-muted">
                                Hitos y cierre
                            </p>
                            <h3
                                data-wrap-anim="rise"
                                className="text-2xl sm:text-3xl lg:text-4xl font-semibold text-vj-text leading-tight"
                            >
                                Gracias por construir comunidad en {stats.year}
                            </h3>
                            <p data-wrap-anim="rise" className="text-sm sm:text-base text-vj-text-soft leading-relaxed">
                                Venezuela Juega también creció este año para acompañar cada lanzamiento hacia 2027.
                            </p>
                        </div>

                        <div data-wrap-anim="rise" className="space-y-3" data-wrap-interactive="true">
                            <div className="flex flex-wrap gap-2.5">
                                <button
                                    type="button"
                                    data-wrap-interactive="true"
                                    onClick={onCopyShare}
                                    className="min-h-[44px] px-4 rounded-vj-sm bg-vj-yellow hover:bg-vj-yellow/90 text-vj-ink text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                                >
                                    <FontAwesomeIcon
                                        icon={copiedShare ? faCheck : faCopy}
                                        aria-hidden="true"
                                    />
                                    <span>{copiedShare ? 'Copiado' : 'Copiar resumen'}</span>
                                </button>
                                <button
                                    type="button"
                                    data-wrap-interactive="true"
                                    onClick={onDownloadCard}
                                    className="min-h-[44px] px-4 rounded-vj-sm bg-vj-surface-2 hover:border-vj-text/30 border border-vj-border text-vj-text text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                                >
                                    <FontAwesomeIcon icon={faDownload} aria-hidden="true" />
                                    <span>Descargar tarjeta</span>
                                </button>
                                <button
                                    type="button"
                                    data-wrap-interactive="true"
                                    onClick={onCopyLink}
                                    className="min-h-[44px] px-4 rounded-vj-sm bg-vj-surface-2 hover:border-vj-text/30 border border-vj-border text-vj-text text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                                >
                                    <FontAwesomeIcon
                                        icon={copiedLink ? faCheck : faLink}
                                        aria-hidden="true"
                                    />
                                    <span>{copiedLink ? 'Enlace copiado' : 'Copiar enlace'}</span>
                                </button>
                            </div>

                            {downloadFeedback && (
                                <p role="status" className="text-xs font-mono text-vj-lime">
                                    {downloadFeedback}
                                </p>
                            )}

                            <div className="flex flex-wrap items-center gap-4 pt-1">
                                <button
                                    type="button"
                                    data-wrap-interactive="true"
                                    onClick={onRestart}
                                    className="min-h-[44px] text-vj-text-soft hover:text-vj-text text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer"
                                >
                                    <FontAwesomeIcon icon={faRotateLeft} aria-hidden="true" />
                                    <span>Ver de nuevo</span>
                                </button>
                                {catalogEnabled && (
                                    <button
                                        type="button"
                                        data-wrap-interactive="true"
                                        onClick={() => onNavigateFromWrap('/games')}
                                        className="min-h-[44px] text-vj-text-soft hover:text-vj-text text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer"
                                    >
                                        <FontAwesomeIcon icon={faGamepad} aria-hidden="true" />
                                        <span>Catálogo</span>
                                    </button>
                                )}
                                {chartsEnabled && (
                                    <button
                                        type="button"
                                        data-wrap-interactive="true"
                                        onClick={() => onNavigateFromWrap('/charts')}
                                        className="min-h-[44px] text-vj-text-soft hover:text-vj-text text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer"
                                    >
                                        <FontAwesomeIcon icon={faChartColumn} aria-hidden="true" />
                                        <span>Métricas</span>
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-6">
                        {stats.platformMilestones.map((m) => (
                            <div
                                key={m.id}
                                data-wrap-card
                                className="border-t border-vj-hairline pt-4 space-y-1.5"
                            >
                                <p className="text-sm sm:text-base font-semibold text-vj-text">
                                    {m.title}
                                </p>
                                <p className="text-xs sm:text-sm text-vj-text-soft leading-relaxed">
                                    {m.detail}
                                </p>
                            </div>
                        ))}
                    </div>
                </div>
            );
        }
    }
};

export default Wrap2026SlideView;
