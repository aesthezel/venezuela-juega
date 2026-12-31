import type { Ref } from 'preact';
import { memo } from 'preact/compat';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { Game } from '@/types';
import { CoverImage } from '@/components';

interface HeroMosaicBackdropProps {
    games: Game[];
    gridRef?: Ref<HTMLDivElement>;
}

const MAX_MOSAIC_COVERS_MOBILE = 10;
const MAX_MOSAIC_COVERS_DESKTOP = 21;
const MOBILE_MEDIA_QUERY = '(max-width: 767px)';

function detectIsMobile(): boolean {
    if (typeof window === 'undefined') return false;
    if (typeof window.matchMedia === 'function') {
        return window.matchMedia(MOBILE_MEDIA_QUERY).matches;
    }
    return window.innerWidth < 768;
}

const HeroMosaicBackdrop = ({ games, gridRef }: HeroMosaicBackdropProps) => {
    const [isMobile, setIsMobile] = useState<boolean>(detectIsMobile);

    useEffect(() => {
        if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
        const mql = window.matchMedia(MOBILE_MEDIA_QUERY);
        const onChange = (event: MediaQueryListEvent) => setIsMobile(event.matches);
        setIsMobile(mql.matches);
        if (typeof mql.addEventListener === 'function') {
            mql.addEventListener('change', onChange);
            return () => mql.removeEventListener('change', onChange);
        }
        return undefined;
    }, []);

    const maxCovers = isMobile ? MAX_MOSAIC_COVERS_MOBILE : MAX_MOSAIC_COVERS_DESKTOP;

    const mosaicGames = useMemo(() => {
        const pool = games.filter((game) => {
            const src = game.imageCover || game.imageUrl;
            return src && src.length > 5;
        });

        // Partial Fisher-Yates shuffle: O(min(N, maxCovers)) unbiased sampling
        const count = Math.min(pool.length, maxCovers);
        for (let i = 0; i < count; i++) {
            const j = i + Math.floor(Math.random() * (pool.length - i));
            const tmp = pool[i];
            pool[i] = pool[j];
            pool[j] = tmp;
        }
        return pool.slice(0, count);
    }, [games, maxCovers]);

    return (
        <div
            data-testid="hero-mosaic-background"
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-0 select-none overflow-hidden"
        >
            <div
                ref={gridRef}
                className="absolute -left-[10vw] -top-[35vh] z-0 grid h-[170vh] w-[120vw] -rotate-3 grid-cols-4 gap-3 sm:grid-cols-5 md:grid-cols-7 md:gap-4"
            >
                {mosaicGames.map((game) => (
                    <div
                        key={game.uid || game.slug || game.id}
                        data-testid="hero-mosaic-cover"
                        className="relative h-full w-full overflow-hidden rounded-vj-sm border border-vj-hairline bg-vj-surface"
                    >
                        <CoverImage
                            src={game.imageCover || game.imageUrl}
                            alt=""
                            className="h-full w-full object-cover opacity-30 grayscale"
                            width={300}
                            height={400}
                            loading="lazy"
                            fetchpriority="low"
                            decoding="async"
                        />
                    </div>
                ))}
            </div>
            <div className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-b from-vj-bg/85 via-vj-bg/55 to-vj-bg" />
            <div className="pointer-events-none absolute inset-0 z-10 bg-[radial-gradient(circle_at_center,transparent_0%,var(--vj-bg,#141519)_100%)] opacity-90" />
        </div>
    );
};

export default memo(HeroMosaicBackdrop);
