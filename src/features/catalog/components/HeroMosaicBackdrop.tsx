import type { Ref } from 'preact';
import { memo } from 'preact/compat';
import { useMemo } from 'preact/hooks';
import { Game } from '@/types';
import { CoverImage } from '@/components';

interface HeroMosaicBackdropProps {
    games: Game[];
    gridRef?: Ref<HTMLDivElement>;
}

const MAX_MOSAIC_COVERS = 28;

const HeroMosaicBackdrop = ({ games, gridRef }: HeroMosaicBackdropProps) => {
    const mosaicGames = useMemo(() => {
        const pool = games.filter((game) => {
            const src = game.imageCover || game.imageUrl;
            return src && src.length > 5;
        });

        // Partial Fisher-Yates shuffle: O(min(N, 28)) unbiased sampling
        const count = Math.min(pool.length, MAX_MOSAIC_COVERS);
        for (let i = 0; i < count; i++) {
            const j = i + Math.floor(Math.random() * (pool.length - i));
            const tmp = pool[i];
            pool[i] = pool[j];
            pool[j] = tmp;
        }
        return pool.slice(0, count);
    }, [games]);

    return (
        <div
            data-testid="hero-mosaic-background"
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-0 select-none overflow-hidden"
        >
            <div
                ref={gridRef}
                className="absolute -left-[10vw] -top-[50vh] z-0 hidden h-[200vh] w-[120vw] -rotate-3 grid-cols-7 gap-4 will-change-transform md:grid"
            >
                {mosaicGames.map((game) => (
                    <div
                        key={game.id}
                        data-testid="hero-mosaic-cover"
                        className="relative h-full w-full overflow-hidden rounded-lg border border-surface-700 bg-base-200/50 shadow-xl"
                    >
                        <CoverImage
                            src={game.imageCover || game.imageUrl}
                            alt=""
                            className="h-full w-full object-cover opacity-35 grayscale transition-all duration-700"
                            width={300}
                            height={400}
                            loading="lazy"
                            fetchpriority="low"
                            decoding="async"
                        />
                    </div>
                ))}
            </div>
            <div className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-b from-surface-950/85 via-surface-950/60 to-surface-950/95" />
            <div className="pointer-events-none absolute inset-0 z-10 bg-[radial-gradient(circle_at_center,transparent_0%,#0d0a11_100%)] opacity-90" />
        </div>
    );
};

export default memo(HeroMosaicBackdrop);