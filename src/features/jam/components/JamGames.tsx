import { h } from 'preact';
import { route } from 'preact-router';
import type { Game } from '@/types';
import type { JamEvent, JamGamesSection } from '../types';
import { JAM_GAMES_SECTION_ID } from '../scrollToJamGames';
import JamGameCard from './JamGameCard';

interface JamGamesProps {
    jam: JamEvent;
    section?: JamGamesSection;
    /** Juegos ya resueltos para esta edición (UID + año). */
    games?: Game[];
    onGameClick?: (game: Game) => void;
}

const JamGames = ({ jam, section, games = [], onGameClick }: JamGamesProps) => {
    if (games.length === 0) return null;

    const accentColor = jam.accentColor || 'var(--vj-yellow)';
    const title = section?.title || jam.gamesTitle || 'Juegos de esta edición';
    const subtitle = section?.subtitle || jam.gamesSubtitle || 'Prototipos creados durante la jam';

    const handleGameClick = (game: Game) => {
        if (onGameClick) {
            onGameClick(game);
            return;
        }

        if (typeof window !== 'undefined') {
            sessionStorage.setItem('game_return_to', window.location.pathname);
        }
        route(`/game/${game.slug}`);
    };

    return (
        <section
            id={JAM_GAMES_SECTION_ID}
            className="py-20 px-6 bg-vj-surface/40 border-y border-vj-border/60"
        >
            <div className="max-w-6xl mx-auto">
                <div className="text-center mb-12">
                    <h2 className="text-[length:var(--vj-text-h2)] font-semibold text-vj-text">
                        {title}
                    </h2>
                    <p className="text-vj-muted text-sm tracking-[0.01em] mt-2">
                        {subtitle}
                    </p>
                    <span
                        className="inline-flex items-center gap-1.5 mt-4 text-xs font-bold px-3 py-1 rounded-vj-sm"
                        style={{
                            color: accentColor,
                            background: `color-mix(in srgb, ${accentColor} 12%, transparent)`,
                            border: `1px solid color-mix(in srgb, ${accentColor} 35%, transparent)`,
                        }}
                    >
                        {games.length} {games.length === 1 ? 'juego' : 'juegos'}
                    </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
                    {games.map((game) => (
                        <JamGameCard
                            key={game.id}
                            game={game}
                            onGameClick={handleGameClick}
                            accentColor={accentColor}
                        />
                    ))}
                </div>
            </div>
        </section>
    );
};

export default JamGames;
