import { memo } from 'preact/compat';
import { useMemo } from 'preact/hooks';
import type { RefObject } from 'preact';
import type { Game } from '@/types';
import { extractGameYear } from '../wrap2026Analytics';

export interface Wrap2026BannerProps {
    games: Game[];
    jamGames: Game[];
    onOpen: () => void;
    onPrefetch?: () => void;
    triggerRef?: RefObject<HTMLButtonElement>;
}

/**
 * Lightweight homepage banner inviting users to launch the interactive Wrap 2026
 * Stories presentation. Contains zero heavy animation or confetti imports.
 */
export const Wrap2026Banner = memo(({
    games,
    jamGames,
    onOpen,
    onPrefetch,
    triggerRef,
}: Wrap2026BannerProps) => {
    const summary = useMemo(() => {
        const seenKeys = new Set<string>();
        const creators = new Set<string>();
        let total2026 = 0;

        const process = (game: Game, isJam: boolean) => {
            const matches2026 = isJam
                ? String(game.Jam_Edition || '').includes('2026') || extractGameYear(game) === 2026
                : extractGameYear(game) === 2026;
            if (!matches2026) return;

            const key = game.uid?.trim() || game.slug?.trim() || `${game.id}:${game.title}`;
            if (seenKeys.has(key)) return;
            seenKeys.add(key);
            total2026 += 1;

            for (const dev of game.developers || []) {
                const clean = typeof dev === 'string' ? dev.trim().toLowerCase() : '';
                if (clean) creators.add(clean);
            }
        };

        for (const g of games) process(g, false);
        for (const g of jamGames) process(g, true);

        return {
            total2026,
            uniqueCreators: creators.size,
        };
    }, [games, jamGames]);

    const subtitle =
        summary.total2026 > 0
            ? `${summary.total2026} videojuegos registrados y ${summary.uniqueCreators} creadores`
            : 'Lanzamientos, Game Jams y creadores del año';

    return (
        <section
            aria-label="Resumen anual: La industria en 2026"
            data-testid="wrap-2026-banner"
            className="relative w-full border-b border-vj-hairline bg-vj-bg-deep/70"
        >
            <div className="container mx-auto px-4 sm:px-6 py-3 md:py-3.5">
                <button
                    ref={triggerRef}
                    type="button"
                    data-testid="wrap-2026-banner-trigger"
                    onClick={onOpen}
                    onMouseEnter={onPrefetch}
                    onFocus={onPrefetch}
                    className="w-full text-left group relative overflow-hidden rounded-vj border border-vj-border bg-vj-surface hover:border-vj-yellow/55 transition-colors px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 cursor-pointer"
                >
                    <div className="min-w-0 space-y-1">
                        <p className="text-xs font-mono font-medium text-vj-yellow">
                            La industria en 2026
                        </p>
                        <p className="text-base sm:text-lg font-semibold text-vj-text leading-snug">
                            Cómo evolucionó el videojuego venezolano este año
                        </p>
                        <p className="text-xs sm:text-sm text-vj-text-soft leading-snug tabular-nums">
                            {subtitle}
                        </p>
                    </div>

                    <span className="min-h-[44px] px-4 rounded-vj-sm bg-vj-yellow group-hover:bg-vj-yellow/90 text-vj-ink font-semibold text-sm inline-flex items-center justify-center shrink-0 transition-colors">
                        Ver resumen 2026
                    </span>
                </button>
            </div>
        </section>
    );
});

export default Wrap2026Banner;
