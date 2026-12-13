import { memo } from 'preact/compat';
import { useMemo, useState } from 'preact/hooks';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowRight, faGamepad, faTags } from '@fortawesome/free-solid-svg-icons';
import type { Game } from '@/types';
import { CATEGORY_PRESETS, type CategoryPreset } from '@/features/catalog/components/hero';
import { getTopGenres } from '@/common/components/layout/header/headerData';
import { countCategoryPresetMatches } from '../homeData';

interface HomeCategoriesSectionProps {
    games: Game[];
    jamGames: Game[];
    catalogEnabled: boolean;
    jamsEnabled: boolean;
    isLoading?: boolean;
    onSelectCategoryPreset: (preset: CategoryPreset) => void;
    onSelectGenre: (genre: string) => void;
    onNavigate: (path: string) => void;
}

export const HomeCategoriesSection = memo(({
    games,
    jamGames,
    catalogEnabled,
    jamsEnabled,
    isLoading = false,
    onSelectCategoryPreset,
    onSelectGenre,
    onNavigate,
}: HomeCategoriesSectionProps) => {
    const [brokenUrls, setBrokenUrls] = useState<Record<string, boolean>>({});

    const categories = useMemo(() => {
        const effectiveJamGames = jamsEnabled ? jamGames : [];
        const usedCovers = new Set<string>();

        return CATEGORY_PRESETS.filter((preset) => {
            if (preset.dataSource === 'jams') return jamsEnabled;
            return catalogEnabled;
        })
            .map((preset) => {
                const { count, coverCandidates } = countCategoryPresetMatches(
                    preset,
                    games,
                    effectiveJamGames,
                    usedCovers
                );
                const validCover = coverCandidates.find((url) => !brokenUrls[url]);
                if (validCover) {
                    usedCovers.add(validCover);
                }
                return { preset, count, coverSrc: validCover };
            })
            .filter((entry) => entry.count > 0);
    }, [games, jamGames, catalogEnabled, jamsEnabled, brokenUrls]);

    const topGenres = useMemo(
        () => (catalogEnabled ? getTopGenres(games, 8) : []),
        [games, catalogEnabled]
    );

    if (!catalogEnabled && !jamsEnabled) return null;
    if (!isLoading && categories.length === 0 && topGenres.length === 0) return null;

    return (
        <section
            aria-labelledby="home-categories-heading"
            data-testid="home-categories-section"
            className="space-y-6"
        >
            <div className="flex flex-wrap items-center justify-between gap-4">
                <h2
                    id="home-categories-heading"
                    className="text-[length:var(--vj-text-h2)] font-black text-vj-text tracking-tight text-balance"
                >
                    Catálogo de videojuegos
                </h2>

                {catalogEnabled && (
                    <button
                        type="button"
                        onClick={() => onNavigate('/games')}
                        className="min-h-[44px] px-4 py-2 rounded-vj-sm bg-vj-bg-deep/30 hover:bg-vj-surface-2 border border-vj-border hover:border-vj-yellow text-xs font-bold text-vj-text flex items-center gap-2 transition-colors cursor-pointer group"
                    >
                        <span>Ver todo el catálogo</span>
                        <FontAwesomeIcon
                            icon={faArrowRight}
                            className="text-xs text-vj-yellow group-hover:translate-x-0.5 transition-transform"
                            aria-hidden="true"
                        />
                    </button>
                )}
            </div>

            {isLoading && categories.length === 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
                    {[1, 2, 3, 4, 5, 6].map((i) => (
                        <div
                            key={i}
                            className="skeleton h-40 rounded-vj border border-vj-border-soft opacity-45"
                        />
                    ))}
                </div>
            ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
                    {categories.map(({ preset, count, coverSrc }) => (
                        <button
                            key={preset.id}
                            type="button"
                            onClick={() => onSelectCategoryPreset(preset)}
                            className="group relative min-h-[160px] rounded-vj border border-vj-border-soft hover:border-vj-border bg-vj-surface overflow-hidden p-5 flex flex-col justify-between text-left transition-all duration-300 cursor-pointer hover:-translate-y-0.5 shadow-lg"
                        >
                            {coverSrc ? (
                                <img
                                    src={coverSrc}
                                    alt=""
                                    aria-hidden="true"
                                    loading="lazy"
                                    decoding="async"
                                    onError={() =>
                                        setBrokenUrls((prev) => ({ ...prev, [coverSrc]: true }))
                                    }
                                    className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-45 group-hover:opacity-55 group-hover:scale-105 transition-all duration-500"
                                />
                            ) : (
                                <div
                                    aria-hidden="true"
                                    className="pointer-events-none absolute inset-0 flex items-center justify-end pr-5 opacity-20"
                                >
                                    <FontAwesomeIcon
                                        icon={faGamepad}
                                        className="text-6xl text-vj-muted"
                                    />
                                </div>
                            )}
                            <div
                                className="pointer-events-none absolute inset-0"
                                style={{
                                    background:
                                        'linear-gradient(165deg, rgba(13,10,25,0.62) 0%, rgba(13,10,25,0.52) 45%, rgba(13,10,25,0.86) 100%)',
                                }}
                                aria-hidden="true"
                            />
                            <div
                                className="pointer-events-none absolute top-0 left-0 right-0 h-[2px] opacity-80 group-hover:opacity-100 transition-opacity"
                                style={{
                                    background: `linear-gradient(to right, ${preset.accentFrom}, ${preset.accentTo}, transparent)`,
                                }}
                                aria-hidden="true"
                            />

                            <div className="relative z-10 flex items-baseline gap-1.5">
                                <span
                                    className="text-[length:var(--vj-text-kpi)] font-black tracking-tighter leading-none tabular-nums text-vj-text drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)] group-hover:scale-[1.03] origin-left transition-transform duration-300"
                                    style={{
                                        textShadow: `0 6px 20px ${preset.accentFrom}45`,
                                    }}
                                >
                                    {count}
                                </span>
                            </div>

                            <div className="relative z-10 mt-5">
                                <h3 className="text-xs sm:text-sm font-black uppercase tracking-[0.06em] text-vj-text leading-snug drop-shadow-[0_1px_6px_rgba(0,0,0,0.8)] group-hover:text-vj-cyan transition-colors">
                                    {preset.label}
                                </h3>
                            </div>
                        </button>
                    ))}
                </div>
            )}

            {catalogEnabled && topGenres.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-vj-muted mr-1">
                        <FontAwesomeIcon icon={faTags} className="text-xs" aria-hidden="true" />
                        <span>Explorar por género:</span>
                    </span>
                    {topGenres.map(({ genre, count }) => (
                        <button
                            key={genre}
                            type="button"
                            onClick={() => onSelectGenre(genre)}
                            className="vj-hit-44 min-h-[36px] px-3 py-1.5 rounded-vj-sm bg-vj-surface hover:bg-vj-surface-2 border border-vj-border hover:border-vj-yellow text-xs font-bold text-vj-text-soft hover:text-vj-text inline-flex items-center gap-2 whitespace-nowrap transition-colors cursor-pointer"
                        >
                            <span>{genre}</span>
                            <span className="text-xs font-bold text-vj-muted tabular-nums">
                                {count}
                            </span>
                        </button>
                    ))}
                </div>
            )}
        </section>
    );
});

export default HomeCategoriesSection;
