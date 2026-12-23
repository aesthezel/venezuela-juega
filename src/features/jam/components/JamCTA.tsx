import { h } from 'preact';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faClock, faGamepad, faHeart } from '@fortawesome/free-solid-svg-icons';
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
        <section className="relative py-24 px-6 bg-vj-bg-deep border-t border-vj-hairline">
            <div className="relative z-10 max-w-3xl mx-auto text-center flex flex-col items-center gap-6">
                <div className="w-14 h-14 rounded-vj bg-vj-surface border border-vj-hairline flex items-center justify-center text-vj-red">
                    <FontAwesomeIcon icon={faHeart} className="text-2xl" aria-hidden="true" />
                </div>
                <h2 className="text-3xl sm:text-4xl font-semibold text-vj-text leading-tight">
                    Tu donación puede cambiar una vida real
                </h2>
                <p className="text-vj-text-soft text-base sm:text-lg max-w-xl leading-relaxed">
                    Venezuela necesita ayuda. Los desarrolladores de videojuegos tienen el poder
                    de unir a comunidades y recaudar fondos de forma creativa. Únete a la {jam.shortName ?? "Jam benéfica"} y demuestra que los juegos pueden cambiar vidas.
                </p>

                <div className="flex flex-wrap gap-3 justify-center">
                    {isEnded ? (
                        hasGames ? (
                            <button
                                type="button"
                                onClick={() => scrollToJamGames()}
                                className="min-h-[44px] px-6 py-2.5 rounded-vj-sm font-semibold text-sm inline-flex items-center gap-2 border-0 cursor-pointer transition-opacity hover:opacity-90"
                                style={{
                                    backgroundColor: jam.accentColor ?? '#E5484D',
                                    color: jam.accentTextColor ?? '#ffffff'
                                }}
                                aria-label={`Ver los juegos realizados en ${jam.name}`}
                            >
                                <FontAwesomeIcon icon={faGamepad} className="text-sm" aria-hidden="true" />
                                <span>Ver los juegos realizados</span>
                            </button>
                        ) : jam.submissionUrl ? (
                            <a
                                href={jam.submissionUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="min-h-[44px] px-6 py-2.5 rounded-vj-sm font-semibold text-sm inline-flex items-center gap-2 border-0 transition-opacity hover:opacity-90"
                                style={{
                                    backgroundColor: jam.accentColor ?? '#E5484D',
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
                            className="min-h-[44px] px-6 py-2.5 rounded-vj-sm font-semibold text-sm inline-flex items-center gap-2 border-0 transition-opacity hover:opacity-90"
                            style={{ 
                                backgroundColor: jam.accentColor ?? '#E5484D',
                                color: jam.accentTextColor ?? '#ffffff' 
                            }}
                            aria-label={`Participar en ${jam.name} en ${jam.platform ?? 'Itch.io'}`}
                        >
                            <FontAwesomeIcon icon={faGamepad} className="text-sm" aria-hidden="true" />
                            <span>Participar ahora</span>
                        </a>
                    ) : (
                        <button
                            type="button"
                            disabled
                            className="min-h-[44px] px-6 py-2.5 rounded-vj-sm bg-vj-surface-2 border border-vj-border text-vj-muted font-medium text-sm inline-flex items-center gap-2 opacity-60 cursor-not-allowed"
                            aria-label="Inscripciones próximamente"
                        >
                            <FontAwesomeIcon icon={faClock} className="text-sm" aria-hidden="true" />
                            <span>Próximamente</span>
                        </button>
                    )}
                    <a
                        href="/"
                        className="min-h-[44px] px-6 py-2.5 rounded-vj-sm border border-vj-border bg-vj-surface-2 hover:border-vj-text/25 text-vj-text-soft hover:text-vj-text font-medium text-sm inline-flex items-center transition-colors"
                    >
                        Ver catálogo de juegos
                    </a>
                </div>
            </div>
        </section>
    );
};

export default JamCTA;
