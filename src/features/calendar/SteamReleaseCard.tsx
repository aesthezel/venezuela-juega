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
            className="group relative w-full flex flex-col text-left rounded-vj-sm bg-vj-bg-deep border border-vj-hairline hover:border-vj-yellow overflow-hidden shadow-[0_8px_24px_rgba(0,0,0,0.35)] transition-all duration-200 hover:-translate-y-0.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vj-yellow"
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
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-vj-surface-2 to-vj-bg-deep">
                        <FontAwesomeIcon
                            icon={faGamepad}
                            className="text-2xl text-vj-muted/60"
                            aria-hidden="true"
                        />
                        <span className="text-xs text-vj-muted font-medium">Sin portada</span>
                    </div>
                )}

                {/* Steam-style top-left status/date ribbon */}
                <div
                    className={`absolute top-2.5 left-0 px-2.5 py-1 text-[11px] font-black uppercase tracking-[0.06em] shadow-md flex items-center gap-1.5 rounded-r-vj-sm ${ribbon.toneClass}`}
                >
                    {ribbon.isStarred && (
                        <FontAwesomeIcon icon={faStar} className="text-[10px]" aria-hidden="true" />
                    )}
                    <span>{ribbon.label}</span>
                </div>
            </div>

            {/* Steam-style dark bottom metadata strip */}
            <div className="px-3.5 py-2.5 bg-vj-bg-deep border-t border-vj-hairline flex items-center justify-between gap-3 min-w-0">
                <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-bold text-vj-text truncate group-hover:text-vj-yellow transition-colors leading-snug">
                        {game.title}
                    </h3>
                    <p className="text-xs text-vj-muted truncate">{devLabel}</p>
                </div>
                <span className="shrink-0 px-2 py-0.5 rounded-vj-sm bg-vj-surface-2 border border-vj-border text-[11px] font-bold uppercase tracking-wider text-vj-text-soft">
                    {primaryPlatform}
                </span>
            </div>
        </button>
    );
});

export default SteamReleaseCard;
