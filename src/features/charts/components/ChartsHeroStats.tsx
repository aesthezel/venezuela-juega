import { memo } from 'preact/compat';
import { useMemo } from 'preact/hooks';
import { Game, GameStatus } from '@/types';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faGamepad,
    faDesktop,
    faLayerGroup,
    faCodeBranch,
    faUsers,
    faRocket,
    faStore,
    faLanguage,
} from '@fortawesome/free-solid-svg-icons';
import {
    buildDeveloperAnalytics,
    buildJamKeySet,
    buildLanguageStats,
    buildStoreStats,
    countItems,
    formatPercent,
    isUnspecifiedEngine,
} from '../analytics';

export const ChartsStats = memo(
    ({ games, jamGames }: { games: Game[]; jamGames?: Game[] }) => {
        const statItems = useMemo(() => {
            const totalGames = games.length;
            const jamKeySet = buildJamKeySet(games, jamGames);
            let jamCount = 0;
            let releasedCount = 0;

            for (const g of games) {
                if (jamKeySet.has(g.uid || `${g.slug}::${g.id}`)) jamCount += 1;
                if (
                    g.status === GameStatus.RELEASED ||
                    g.status === GameStatus.EARLY_ACCESS ||
                    g.status === GameStatus.RECOVERED
                ) {
                    releasedCount += 1;
                }
            }
            const catalogCount = totalGames - jamCount;

            const platforms = countItems(games, 'platform');
            const platformEntries = Object.entries(platforms).sort((a, b) => b[1] - a[1]);
            const topPlatform = platformEntries[0] || ['N/A', 0];

            const genres = countItems(games, 'genre');
            const genreEntries = Object.entries(genres).sort((a, b) => b[1] - a[1]);
            const topGenre = genreEntries[0] || ['N/A', 0];

            const engines = countItems(games, 'engine');
            const validEngines = Object.entries(engines)
                .filter(([k]) => !isUnspecifiedEngine(k))
                .sort((a, b) => b[1] - a[1]);
            const declaredEngineTotal = validEngines.reduce((sum, [, count]) => sum + count, 0);
            const topEngine = validEngines[0] || ['N/A', 0];

            const devStats = buildDeveloperAnalytics(games, jamKeySet, 5);
            const storeStats = buildStoreStats(games);
            const langStats = buildLanguageStats(games);

            return [
                {
                    icon: faGamepad,
                    value: totalGames.toLocaleString('es-VE'),
                    label: 'Juegos Analizados',
                    color: 'var(--vj-cyan)',
                    detail:
                        jamCount > 0 && catalogCount > 0
                            ? `${catalogCount} catálogo · ${jamCount} jams`
                            : jamCount > 0
                              ? `${jamCount} de game jams`
                              : `${catalogCount} del catálogo`,
                },
                {
                    icon: faRocket,
                    value: formatPercent(releasedCount, totalGames),
                    label: 'Tasa de Lanzamiento',
                    color: 'var(--vj-lime)',
                    detail: `${releasedCount} publicados o recuperados`,
                },
                {
                    icon: faUsers,
                    value: devStats.uniqueDevelopers.toLocaleString('es-VE'),
                    label: 'Estudios y Creadores',
                    color: 'var(--vj-yellow)',
                    detail: `${devStats.avgGamesPerDev.toFixed(1)} juegos/creador`,
                },
                {
                    icon: faDesktop,
                    value: topPlatform[0],
                    label: 'Plataforma Frecuente',
                    color: 'var(--vj-blue)',
                    detail: `${topPlatform[1]} juegos (${formatPercent(topPlatform[1], totalGames)})`,
                },
                {
                    icon: faLayerGroup,
                    value: topGenre[0],
                    label: 'Género Popular',
                    color: 'var(--vj-lime)',
                    detail: `${topGenre[1]} títulos (${genreEntries.length} géneros)`,
                },
                {
                    icon: faCodeBranch,
                    value: topEngine[0],
                    label: 'Motor Preferido',
                    color: 'var(--vj-magenta)',
                    detail:
                        declaredEngineTotal > 0
                            ? `${topEngine[1]} (${formatPercent(topEngine[1], declaredEngineTotal)} declarados)`
                            : 'Sin motores declarados',
                },
                {
                    icon: faStore,
                    value: formatPercent(storeStats.gamesWithStore, totalGames),
                    label: 'Con Enlace a Tienda',
                    color: 'var(--vj-cyan)',
                    detail: `${storeStats.gamesWithStore} en ${storeStats.rows.length} tiendas`,
                },
                {
                    icon: faLanguage,
                    value: formatPercent(langStats.multilingualCount, totalGames),
                    label: 'Juegos Multilingües',
                    color: 'var(--vj-red)',
                    detail: `${langStats.multilingualCount} con 2+ idiomas`,
                },
            ];
        }, [games, jamGames]);

        return (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-8">
                {statItems.map(({ icon, value, label, color, detail }, idx) => (
                    <div
                        key={idx}
                        className="flex items-start gap-3.5 bg-vj-surface border border-vj-border/60 rounded-vj p-4 shadow-md hover:border-vj-cyan/50 transition-colors"
                    >
                        <div
                            className="w-10 h-10 rounded-vj-sm flex items-center justify-center flex-shrink-0 mt-0.5"
                            style={{ background: `color-mix(in srgb, ${color} 15%, transparent)` }}
                            aria-hidden="true"
                        >
                            <FontAwesomeIcon
                                icon={icon}
                                style={{ color }}
                                className="text-base"
                                aria-hidden="true"
                            />
                        </div>
                        <div className="min-w-0 flex-1">
                            <p className="text-vj-muted text-xs font-bold uppercase tracking-wider truncate">
                                {label}
                            </p>
                            <p
                                className="text-vj-text font-black text-xl leading-tight mt-1 tabular-nums truncate"
                                title={value.toString()}
                            >
                                {value}
                            </p>
                            <p className="text-vj-text-soft text-xs mt-1 truncate">{detail}</p>
                        </div>
                    </div>
                ))}
            </div>
        );
    }
);
