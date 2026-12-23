import { memo } from 'preact/compat';
import { useState } from 'preact/hooks';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faGamepad, faStar } from '@fortawesome/free-solid-svg-icons';
import { GameStatus, type Game } from '@/types';
import { getGameCoverSrc } from '@/common/components/layout/header/headerData';
import { formatShortDayMonth } from './calendarUtils';

interface SteamReleaseCardProps {
    game: Game;
    releaseDate: Date;
    onClick: (game: Game) => void;
}

function getRibbonMeta(game: Game, releaseDate: Date): {
    label: string;
    toneClass: string;
    isStarred?: boolean;
} {
    if (game.isHighlighted) {
        return {
            label: `Destacado · ${formatShortDayMonth(releaseDate)}`,
            toneClass: 'bg-vj-yellow text-vj-ink',
            isStarred: true,
        };
    }
    if (game.status === GameStatus.RELEASED_DEMO) {
        return {
            label: `Demo · ${formatShortDayMonth(releaseDate)}`,
            toneClass: 'bg-vj-cyan text-vj-ink',
        };
    }
    if (game.status === GameStatus.EARLY_ACCESS) {
        return {
            label: `Acceso anticipado · ${formatShortDayMonth(releaseDate)}`,
            toneClass: 'bg-vj-magenta text-vj-text',
        };
    }
    return {
        label: formatShortDayMonth(releaseDate),
        toneClass: 'bg-vj-cyan/95 text-vj-ink',
    };
}

export const SteamReleaseCard = memo(({ game, releaseDate, onClick }: SteamReleaseCardProps) => {
    const [imgError, setImgError] = useState(false);
    const coverSrc = getGameCoverSrc(game);
    const primaryPlatform = game.platform?.[0] || 'PC';
    const devLabel = game.developers?.[0] || 'Desarrollo venezolano';
    const ribbon = getRibbonMeta(game, releaseDate);

    return (
        <button
            type="button"
            onClick={() => onClick(game)}
            className="group relative w-full flex flex-col text-left rounded-vj bg-vj-bg-deep border border-vj-hairline hover:border-vj-border overflow-hidden transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vj-yellow"
        >
            {/* 16:9 Cover */}
            <div className="relative aspect-video w-full overflow-hidden bg-vj-surface-2">
                {coverSrc && !imgError ? (
                    <img
                        src={coverSrc}
                        alt={game.title}
                        loading="lazy"
                        decoding="async"
                        onError={() => setImgError(true)}
                        className="w-full h-full object-cover"
                    />
                ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 bg-vj-surface-2">
                        <FontAwesomeIcon
                            icon={faGamepad}
                            className="text-2xl text-vj-muted/60"
                            aria-hidden="true"
                        />
                        <span className="text-xs text-vj-muted font-normal">Sin portada</span>
                    </div>
                )}

                {/* Top-left status/date ribbon */}
                <div
                    className={`absolute top-2.5 left-0 px-2.5 py-1 text-xs font-mono font-medium flex items-center gap-1.5 rounded-r-md ${ribbon.toneClass}`}
                >
                    {ribbon.isStarred && (
                        <FontAwesomeIcon icon={faStar} className="text-[11px]" aria-hidden="true" />
                    )}
                    <span>{ribbon.label}</span>
                </div>
            </div>

            {/* Dark bottom metadata strip */}
            <div className="px-3.5 py-2.5 bg-vj-bg-deep border-t border-vj-hairline flex items-center justify-between gap-3 min-w-0">
                <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-medium text-vj-text truncate group-hover:text-vj-yellow transition-colors leading-snug">
                        {game.title}
                    </h3>
                    <p className="text-xs text-vj-muted truncate">{devLabel}</p>
                </div>
                <span className="shrink-0 px-2 py-0.5 rounded-md bg-vj-surface-2 border border-vj-hairline text-xs font-mono text-vj-text-soft">
                    {primaryPlatform}
                </span>
            </div>
        </button>
    );
});

export default SteamReleaseCard;
