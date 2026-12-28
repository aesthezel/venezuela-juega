import { h } from 'preact';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faClock, faGamepad, faHeart } from '@fortawesome/free-solid-svg-icons';
import type { JamCtaSection, JamEvent } from '../types';
import { scrollToJamGames } from '../scrollToJamGames';

interface JamCTAProps {
    jam: JamEvent;
    section?: JamCtaSection;
    /** Whether the jam has games to link to (resolved from the spreadsheet). */
    hasGames?: boolean;
}

const isExternalUrl = (url: string) => /^https?:\/\//i.test(url);

const JamCTA = ({ jam, section, hasGames = false }: JamCTAProps) => {
    const isEnded = jam.status === 'ended';
    const useHeartIcon = section?.icon === 'heart' || Boolean(jam.isCharity);
    const title = section?.title || '¿Listo para crear tu próximo videojuego?';
    const description =
        section?.description ||
        `Únete a ${jam.shortName ?? jam.name}, arma tu equipo y comparte tu prototipo con la comunidad.`;
    const accentBg = jam.accentColor ?? 'var(--vj-red)';
    const accentFg = jam.accentTextColor ?? 'var(--vj-text)';

    const secondaryUrl = section?.secondaryUrl || '/';
    const secondaryLabel = section?.secondaryLabel || 'Ver catálogo de juegos';
    const secondaryIsExternal = isExternalUrl(secondaryUrl);

    const renderPrimaryAction = () => {
        if (isEnded) {
            if (hasGames) {
                return (
                    <button
                        type="button"
                        onClick={() => scrollToJamGames()}
                        className="min-h-[44px] px-6 py-2.5 rounded-vj-sm font-semibold text-sm inline-flex items-center gap-2 border-0 cursor-pointer transition-opacity hover:opacity-90"
                        style={{
                            backgroundColor: accentBg,
                            color: accentFg,
                        }}
                        aria-label={`Ver los juegos realizados en ${jam.name}`}
                    >
                        <FontAwesomeIcon icon={faGamepad} className="text-sm" aria-hidden="true" />
                        <span>Ver los juegos realizados</span>
                    </button>
                );
            }
            const fallbackUrl = section?.primaryUrl || jam.submissionUrl;
            if (fallbackUrl) {
                return (
                    <a
                        href={fallbackUrl}
                        target={isExternalUrl(fallbackUrl) ? '_blank' : undefined}
                        rel={isExternalUrl(fallbackUrl) ? 'noopener noreferrer' : undefined}
                        className="min-h-[44px] px-6 py-2.5 rounded-vj-sm font-semibold text-sm inline-flex items-center gap-2 border-0 transition-opacity hover:opacity-90"
                        style={{
                            backgroundColor: accentBg,
                            color: accentFg,
                        }}
                        aria-label={`Ver ${jam.name} en ${jam.platform ?? 'Itch.io'} (abre en nueva pestaña)`}
                    >
                        {section?.primaryLabel || `Ver en ${jam.platform ?? 'Itch.io'}`}
                    </a>
                );
            }
            return null;
        }

        const primaryUrl = section?.primaryUrl || jam.submissionUrl || jam.registrationUrl;
        if (primaryUrl) {
            return (
                <a
                    id="jam-register-cta"
                    href={primaryUrl}
                    target={isExternalUrl(primaryUrl) ? '_blank' : undefined}
                    rel={isExternalUrl(primaryUrl) ? 'noopener noreferrer' : undefined}
                    className="min-h-[44px] px-6 py-2.5 rounded-vj-sm font-semibold text-sm inline-flex items-center gap-2 border-0 transition-opacity hover:opacity-90"
                    style={{
                        backgroundColor: accentBg,
                        color: accentFg,
                    }}
                    aria-label={section?.primaryLabel || `Participar en ${jam.name} en ${jam.platform ?? 'Itch.io'}`}
                >
                    <FontAwesomeIcon icon={faGamepad} className="text-sm" aria-hidden="true" />
                    <span>{section?.primaryLabel || 'Participar ahora'}</span>
                </a>
            );
        }

        return (
            <button
                type="button"
                disabled
                className="min-h-[44px] px-6 py-2.5 rounded-vj-sm bg-vj-surface-2 border border-vj-border text-vj-muted font-medium text-sm inline-flex items-center gap-2 opacity-60 cursor-not-allowed"
                aria-label="Inscripciones próximamente"
            >
                <FontAwesomeIcon icon={faClock} className="text-sm" aria-hidden="true" />
                <span>Próximamente</span>
            </button>
        );
    };

    return (
        <section className="relative py-24 px-6 bg-vj-bg-deep border-t border-vj-hairline">
            <div className="relative z-10 max-w-3xl mx-auto text-center flex flex-col items-center gap-6">
                <div
                    className={`w-14 h-14 rounded-vj bg-vj-surface border border-vj-hairline flex items-center justify-center ${
                        useHeartIcon ? 'text-vj-red' : 'text-vj-yellow'
                    }`}
                >
                    <FontAwesomeIcon
                        icon={useHeartIcon ? faHeart : faGamepad}
                        className="text-2xl"
                        aria-hidden="true"
                    />
                </div>
                <h2 className="text-3xl sm:text-4xl font-semibold text-vj-text leading-tight">
                    {title}
                </h2>
                <p className="text-vj-text-soft text-base sm:text-lg max-w-xl leading-relaxed">
                    {description}
                </p>

                <div className="flex flex-wrap gap-3 justify-center">
                    {renderPrimaryAction()}
                    <a
                        href={secondaryUrl}
                        target={secondaryIsExternal ? '_blank' : undefined}
                        rel={secondaryIsExternal ? 'noopener noreferrer' : undefined}
                        className="min-h-[44px] px-6 py-2.5 rounded-vj-sm border border-vj-border bg-vj-surface-2 hover:border-vj-text/25 text-vj-text-soft hover:text-vj-text font-medium text-sm inline-flex items-center transition-colors"
                    >
                        {secondaryLabel}
                    </a>
                </div>
            </div>
        </section>
    );
};

export default JamCTA;
