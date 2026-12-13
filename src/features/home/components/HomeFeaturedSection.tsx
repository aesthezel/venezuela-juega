import { memo } from 'preact/compat';
import { useMemo, useState } from 'preact/hooks';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowRight, faGamepad } from '@fortawesome/free-solid-svg-icons';
import type { Game } from '@/types';
import { getGameCoverSrc, parseReleaseDate } from '@/common/components/layout/header/headerData';
import { selectHomeFeaturedGames } from '../homeData';

interface HomeFeaturedSectionProps {
    games: Game[];
    gameDetailEnabled?: boolean;
    isLoading?: boolean;
    onGameClick: (game: Game) => void;
    onNavigate: (path: string) => void;
}

export const HomeFeaturedSection = memo(({
    games,
    gameDetailEnabled = true,
    isLoading = false,
    onGameClick,
    onNavigate,
}: HomeFeaturedSectionProps) => {
    const [brokenCovers, setBrokenCovers] = useState<Record<string, boolean>>({});
    const featuredGames = useMemo(() => selectHomeFeaturedGames(games, 4), [games]);

    if (!isLoading && featuredGames.length === 0) return null;

    const handleCardClick = (game: Game) => {
        if (gameDetailEnabled && game.slug) {
            onNavigate(`/game/${game.slug}`);
            return;
        }
        onGameClick(game);
    };

    return (
        <section
            aria-labelledby="home-featured-heading"
            data-testid="home-featured-section"
            className="space-y-4"
        >
            {/* Section Header matching nwQbW */}
            <div className="flex flex-wrap items-center justify-between gap-4">
                <h2
                    id="home-featured-heading"
                    className="text-[length:var(--vj-text-h2)] font-black text-vj-text tracking-tight text-balance"
                >
                    Destacados del catálogo
                </h2>

                <button
                    type="button"
                    onClick={() => onNavigate('/games')}
                    className="inline-flex items-center gap-1.5 text-sm font-bold text-vj-muted hover:text-vj-yellow transition-colors cursor-pointer group"
                >
                    <span>
                        {games.length > 0
                            ? `Ver los ${games.length} juegos`
                            : 'Ver catálogo completo'}
                    </span>
                    <FontAwesomeIcon
                        icon={faArrowRight}
                        className="text-xs group-hover:translate-x-0.5 transition-transform"
                        aria-hidden="true"
                    />
                </button>
            </div>

            {isLoading && featuredGames.length === 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {[1, 2, 3, 4].map((i) => (
                        <div
                            key={i}
                            className="rounded-vj bg-vj-surface border border-vj-border-soft overflow-hidden"
                        >
                            <div className="skeleton h-[190px] w-full rounded-none opacity-40" />
                            <div className="p-3.5 space-y-2">
                                <div className="skeleton h-4 w-3/4 opacity-40" />
                                <div className="skeleton h-3 w-1/2 opacity-30" />
                            </div>
                        </div>
                    ))}
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {featuredGames.map((game) => {
                        const key = String(game.uid || game.slug || game.id);
                        const coverSrc = getGameCoverSrc(game);
                        const primaryPlatform = game.platform?.[0] || 'PC';
                        const releaseYear = parseReleaseDate(game.releaseDate)?.getFullYear();

                        return (
                            <button
                                key={key}
                                type="button"
                                onClick={() => handleCardClick(game)}
                                className="group flex flex-col overflow-hidden rounded-vj bg-vj-surface border border-vj-border-soft hover:border-vj-yellow text-left transition-all duration-200 hover:-translate-y-0.5 shadow-lg cursor-pointer"
                            >
                                <div className="relative h-[190px] w-full overflow-hidden bg-vj-bg-deep">
                                    {coverSrc && !brokenCovers[key] ? (
                                        <img
                                            src={coverSrc}
                                            alt={game.title}
                                            loading="lazy"
                                            decoding="async"
                                            onError={() =>
                                                setBrokenCovers((prev) => ({ ...prev, [key]: true }))
                                            }
                                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                                        />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center bg-vj-surface-2">
                                            <FontAwesomeIcon
                                                icon={faGamepad}
                                                className="text-2xl text-vj-muted/45"
                                                aria-hidden="true"
                                            />
                                        </div>
                                    )}

                                    {game.isHighlighted && (
                                        <span className="absolute top-2.5 left-2.5 px-2 py-[3px] rounded-[2px] bg-vj-yellow text-vj-ink text-xs font-black uppercase tracking-[0.08em]">
                                            Destacado
                                        </span>
                                    )}
                                </div>

                                <div className="p-3.5 flex flex-col gap-1.5 min-w-0 w-full flex-1 justify-between">
                                    <div className="min-w-0">
                                        <h3 className="text-base font-bold text-vj-text truncate group-hover:text-vj-yellow transition-colors">
                                            {game.title}
                                        </h3>
                                        <p className="text-xs text-vj-muted truncate">
                                            {game.developers?.[0] || 'Desarrollo venezolano'}
                                        </p>
                                    </div>

                                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-vj-hairline text-xs font-black uppercase tracking-[0.06em] text-vj-muted">
                                        <span className="truncate">{primaryPlatform}</span>
                                        {releaseYear && (
                                            <span className="tabular-nums text-vj-text-dim shrink-0">
                                                {releaseYear}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </button>
                        );
                    })}
                </div>
            )}
        </section>
    );
});

export default HomeFeaturedSection;
