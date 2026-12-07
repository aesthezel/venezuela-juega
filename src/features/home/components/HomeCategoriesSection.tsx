import { memo } from 'preact/compat';
import { useMemo, useState } from 'preact/hooks';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowRight, faTags } from '@fortawesome/free-solid-svg-icons';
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
    const [brokenCovers, setBrokenCovers] = useState<Record<string, boolean>>({});

    const categories = useMemo(() => {
        const effectiveJamGames = jamsEnabled ? jamGames : [];
        return CATEGORY_PRESETS.filter((preset) => {
            if (preset.dataSource === 'jams') return jamsEnabled;
            return catalogEnabled;
        })
            .map((preset) => {
                const { count, coverSrc } = countCategoryPresetMatches(
                    preset,
                    games,
                    effectiveJamGames
                );
                return { preset, count, coverSrc };
            })
            .filter((entry) => entry.count > 0);
    }, [games, jamGames, catalogEnabled, jamsEnabled]);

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
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <p className="text-[11px] font-black uppercase tracking-[0.16em] text-accent-teal mb-1">
                        Catálogo y Jams
                    </p>
                    <h2
                        id="home-categories-heading"
                        className="text-2xl sm:text-3xl font-black text-white tracking-tight"
                    >
                        Explorar Videojuegos
                    </h2>
                    <p className="text-sm text-base-content/65 mt-1">
                        Accede directo a juegos filtrados por plataforma, estado o evento
                    </p>
                </div>

                {catalogEnabled && (
                    <button
                        type="button"
                        onClick={() => onNavigate('/games')}
                        className="min-h-[44px] px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-bold text-white flex items-center gap-2 transition-colors cursor-pointer group"
                    >
                        <span>Ver todo el catálogo</span>
                        <FontAwesomeIcon
                            icon={faArrowRight}
                            className="text-[11px] text-accent-teal group-hover:translate-x-0.5 transition-transform"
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
                            className="skeleton h-36 rounded-2xl border border-white/10 opacity-45"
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
                            className="group relative min-h-[144px] rounded-2xl border border-white/10 hover:border-white/25 bg-base-200/80 overflow-hidden p-4 flex flex-col justify-between text-left transition-all duration-300 cursor-pointer hover:-translate-y-0.5 shadow-lg"
                        >
                            {coverSrc && !brokenCovers[preset.id] && (
                                <img
                                    src={coverSrc}
                                    alt=""
                                    aria-hidden="true"
                                    loading="lazy"
                                    decoding="async"
                                    onError={() =>
                                        setBrokenCovers((prev) => ({ ...prev, [preset.id]: true }))
                                    }
                                    className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-20 group-hover:opacity-30 group-hover:scale-105 transition-all duration-500"
                                />
                            )}
                            <div
                                className="pointer-events-none absolute inset-0"
                                style={{
                                    background: `linear-gradient(155deg, ${preset.accentFrom}28 0%, rgba(13,10,17,0.88) 70%)`,
                                }}
                                aria-hidden="true"
                            />

                            <div className="relative z-10 flex items-center justify-between gap-2">
                                <span
                                    className="w-9 h-9 rounded-xl flex items-center justify-center border border-white/15 bg-surface-950/75 text-white shrink-0"
                                    style={{ color: preset.accentTo }}
                                >
                                    <FontAwesomeIcon
                                        icon={preset.icon}
                                        className="text-sm"
                                        aria-hidden="true"
                                    />
                                </span>
                                <span className="px-2 py-0.5 rounded-full bg-surface-950/75 border border-white/10 text-[10px] font-black text-white/90">
                                    {count}
                                </span>
                            </div>

                            <div className="relative z-10 mt-4">
                                <h3 className="text-sm font-black text-white leading-snug group-hover:text-accent-teal transition-colors">
                                    {preset.label}
                                </h3>
                                <p className="text-[11px] text-base-content/60 line-clamp-1 mt-0.5">
                                    {count} {count === 1 ? 'título' : 'títulos'}
                                </p>
                            </div>
                        </button>
                    ))}
                </div>
            )}

            {catalogEnabled && topGenres.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-base-content/55 mr-1">
                        <FontAwesomeIcon icon={faTags} className="text-[11px]" aria-hidden="true" />
                        <span>Explorar por género:</span>
                    </span>
                    {topGenres.map(({ genre, count }) => (
                        <button
                            key={genre}
                            type="button"
                            onClick={() => onSelectGenre(genre)}
                            className="min-h-[44px] px-3.5 py-1.5 rounded-full bg-base-200/80 hover:bg-accent-teal/15 border border-white/10 hover:border-accent-teal/45 text-xs font-semibold text-base-content/85 hover:text-white inline-flex items-center gap-2 transition-colors cursor-pointer"
                        >
                            <span>{genre}</span>
                            <span className="text-[10px] font-bold text-base-content/45">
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
