import { useEffect, useState, useMemo } from 'preact/hooks';
import { RoutableProps, route } from 'preact-router';
import { PageTransition } from '@/components';
import GameCard from '@/features/catalog/components/GameCard';
import { Game } from '@/types';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCompass, faDice, faGhost, faHouse } from '@fortawesome/free-solid-svg-icons';

interface NotFoundPageProps extends RoutableProps {
    games?: Game[];
    onGameClick?: (game: Game) => void;
}

const NotFoundPage = ({ games = [], onGameClick }: NotFoundPageProps) => {
    const [randomGame, setRandomGame] = useState<Game | null>(null);

    const pickRandomGame = () => {
        if (games.length > 0) {
            const randomIndex = Math.floor(Math.random() * games.length);
            setRandomGame(games[randomIndex]);
        }
    };

    useEffect(() => {
        pickRandomGame();
    }, [games]);

    const handleNavigateHome = () => {
        route('/');
    };

    return (
        <PageTransition>
            <div className="hero min-h-[70vh] relative overflow-hidden bg-vj-bg text-vj-text">
                {/* Decorative background elements */}
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-vj-cyan/5 blur-[120px] rounded-full pointer-events-none -z-10" />
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[400px] h-[400px] bg-vj-magenta/5 blur-[100px] rounded-full pointer-events-none -z-10" />

                <div className="hero-content text-center flex-col w-full max-w-2xl gap-8">
                    {/* Error Message Section */}
                    <div className="flex flex-col items-center gap-6">
                        <div className="w-24 h-24 bg-vj-surface rounded-vj flex items-center justify-center text-vj-yellow shadow-2xl border border-vj-border relative group">
                            <FontAwesomeIcon icon={faGhost} className="text-4xl transition-transform duration-500" aria-hidden="true" />
                        </div>

                        <div className="space-y-3">
                            <h1 className="text-[length:var(--vj-text-display)] font-semibold text-vj-text leading-[1.08] tracking-tight text-balance">
                                Ups... Esta ubicación no existe
                            </h1>
                            <p className="text-vj-text-soft text-lg max-w-md mx-auto leading-relaxed">
                                Parece que te has perdido de camino a Delta Amacuro. Pero no te preocupes, hay muchos juegos más por explorar.
                            </p>
                        </div>
                    </div>

                    {/* Suggestion Section */}
                    {randomGame && (
                        <div className="w-full animate-in fade-in slide-in-from-bottom-8 duration-700 delay-300">
                            <h2 className="divider text-xs font-semibold tracking-[0.01em] text-vj-cyan mb-6">
                                ¿Qué tal si pruebas este?
                            </h2>

                            <div className="max-w-sm mx-auto group">
                                <GameCard
                                    game={randomGame}
                                    onClick={() => onGameClick?.(randomGame)}
                                />
                            </div>
                        </div>
                    )}

                    {/* Navigation Buttons */}
                    <div className="mt-4">
                        <button
                            type="button"
                            onClick={handleNavigateHome}
                            className="inline-flex items-center justify-center gap-2.5 min-h-[48px] px-7 rounded-vj-sm bg-vj-yellow text-vj-ink font-semibold text-sm hover:brightness-110 transition-colors cursor-pointer"
                        >
                            <FontAwesomeIcon icon={faHouse} aria-hidden="true" />
                            <span>Volver al inicio</span>
                        </button>
                    </div>
                </div>
            </div>
        </PageTransition>
    );
};

export default NotFoundPage;
