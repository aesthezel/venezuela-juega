import { h } from 'preact';
import type { JamEvent } from '../types';
import { scrollToJamGames } from '../scrollToJamGames';

interface JamCTAProps {
    jam: JamEvent;
    /** Whether the jam has games to link to (resolved from the spreadsheet). */
    hasGames?: boolean;
}

const JamCTA = ({ jam, hasGames = false }: JamCTAProps) => {
    const isEnded = jam.status === 'ended';

    return (
        <section
            className="relative py-28 px-6 overflow-hidden"
            style={{
                background: `linear-gradient(135deg, #1a0a0d 0%, #0d0a11 50%, #0a0d1a 100%)`,
            }}
        >
            {/* Glow */}
            <div
                className="absolute inset-0 pointer-events-none"
                style={{
                    background: `radial-gradient(ellipse 60% 60% at 50% 50%, ${jam.accentColor ?? '#e34262'}1a 0%, transparent 70%)`,
                }}
            />

            <div className="relative z-10 max-w-3xl mx-auto text-center flex flex-col items-center gap-8">
                <span className="text-6xl" aria-hidden="true">😊</span>
                <h2 className="text-4xl sm:text-5xl font-black text-vj-text leading-tight">
                    Tu donación puede cambiar<br />
                    <span style={{ color: jam.accentColor ?? '#FF3B4E' }}>una vida real</span>
                </h2>
                <p className="text-vj-text-soft text-lg max-w-xl leading-relaxed">
                    Venezuela necesita ayuda. Los desarrolladores de videojuegos tienen el poder
                    de unir a comunidades y recaudar fondos de forma creativa. Únete a la {jam.shortName ?? "Jam benéfica"} y demuestra que los juegos pueden cambiar vidas.
                </p>

                <div className="flex flex-wrap gap-4 justify-center">
                    {isEnded ? (
                        hasGames ? (
                            <button
                                type="button"
                                onClick={() => scrollToJamGames()}
                                className="min-h-[48px] px-6 py-3 rounded-vj-sm font-black text-sm inline-flex items-center gap-2 border-0 shadow-2xl cursor-pointer transition-opacity hover:opacity-90"
                                style={{
                                    backgroundColor: jam.accentColor ?? '#FF3B4E',
                                    color: jam.accentTextColor ?? '#ffffff'
                                }}
                                aria-label={`Ver los juegos realizados en ${jam.name}`}
                            >
                                🎮 Ver los juegos realizados
                            </button>
                        ) : jam.submissionUrl ? (
                            <a
                                href={jam.submissionUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="min-h-[48px] px-6 py-3 rounded-vj-sm font-black text-sm inline-flex items-center gap-2 border-0 shadow-2xl transition-opacity hover:opacity-90"
                                style={{
                                    backgroundColor: jam.accentColor ?? '#FF3B4E',
                                    color: jam.accentTextColor ?? '#ffffff'
                                }}
                                aria-label={`Ver ${jam.name} en ${jam.platform ?? 'Itch.io'} (abre en nueva pestaña)`}
                            >
                                Ver en {jam.platform ?? 'Itch.io'}
                            </a>
                        ) : null
                    ) : jam.submissionUrl ? (
                        <a
                            id="jam-register-cta"
                            href={jam.submissionUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[48px] px-6 py-3 rounded-vj-sm font-black text-sm inline-flex items-center gap-2 border-0 shadow-2xl transition-opacity hover:opacity-90"
                            style={{ 
                                backgroundColor: jam.accentColor ?? '#FF3B4E',
                                color: jam.accentTextColor ?? '#ffffff' 
                            }}
                            aria-label={`Participar en ${jam.name} en ${jam.platform ?? 'Itch.io'}`}
                        >
                            🎮 Participar ahora
                        </a>
                    ) : (
                        <button
                            type="button"
                            disabled
                            className="min-h-[48px] px-6 py-3 rounded-vj-sm bg-vj-surface-2 border border-vj-border text-vj-muted font-black text-sm opacity-60 cursor-not-allowed"
                            aria-label="Inscripciones próximamente"
                        >
                            🕐 Próximamente
                        </button>
                    )}
                    <a
                        href="/"
                        className="min-h-[48px] px-6 py-3 rounded-vj-sm border border-vj-border bg-vj-surface-2 hover:border-vj-cyan text-vj-text-soft hover:text-vj-text font-bold text-sm inline-flex items-center transition-colors"
                    >
                        Ver catálogo de juegos
                    </a>
                </div>
            </div>
        </section>
    );
};

export default JamCTA;
