import { memo } from 'preact/compat';
import { Game } from '@/types';
import { StatusBadge } from '@/components';

interface HighlightCardProps {
    game: Game;
    onClick: (game: Game) => void;
    fullWidth?: boolean;
}

const HighlightCard = ({ game, onClick, fullWidth = false }: HighlightCardProps) => {
    return (
        <button
            type="button"
            onClick={() => onClick(game)}
            className={`relative block h-full flex-shrink-0 snap-start overflow-hidden rounded-vj shadow-xl cursor-pointer group text-left border border-vj-border/60 hover:border-vj-cyan/60 transition-all ${fullWidth ? 'w-full' : 'w-80'}`}
        >
            <span className="absolute inset-0 block z-0 w-full h-full">
                <img
                    src={game.imageHero || game.imageCover || game.imageUrl}
                    alt={game.title}
                    width="1280"
                    height="720"
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <span className="absolute inset-0 block bg-gradient-to-t from-vj-bg-deep/95 via-vj-bg-deep/65 to-transparent pointer-events-none" />
            </span>

            <span className="relative z-10 flex flex-col justify-end h-full w-full">
                <span className="absolute top-3 left-3 z-10">
                    <StatusBadge status={game.status} size="sm" variant="outline" className="bg-vj-bg-deep/90" />
                </span>
                <span className="block w-full px-4 pb-12 md:pb-14 text-center">
                    <span className="flex flex-col items-center gap-1.5 md:gap-1 max-w-[92%] mx-auto">
                        <span className="block max-w-full text-2xl md:text-3xl font-black text-vj-text truncate drop-shadow">
                            {game.title}
                        </span>
                        <span className="block max-w-full text-sm md:text-base font-bold text-vj-cyan truncate drop-shadow">
                            Realizado por {game.developers.join(', ')}
                        </span>
                        {game.highlightReason && (
                            <span className="mt-1 block text-sm md:text-base font-bold text-vj-yellow line-clamp-2 drop-shadow">
                                {game.highlightReason}
                            </span>
                        )}
                        {game.platform?.length > 0 && (
                            <span className="mt-1.5 flex flex-wrap justify-center gap-1.5 max-h-12 overflow-hidden">
                                {game.platform.map((p) => (
                                    <span
                                        key={p}
                                        className="inline-flex items-center rounded-vj-sm bg-vj-bg-deep/90 text-vj-text-soft border border-vj-border text-xs font-bold px-2 py-0.5"
                                        title={`Disponible en ${p}`}
                                    >
                                        {p}
                                    </span>
                                ))}
                            </span>
                        )}
                    </span>
                </span>
            </span>
        </button>
    );
};

export default memo(HighlightCard);
