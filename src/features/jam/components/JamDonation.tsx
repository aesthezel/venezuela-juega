import { h } from 'preact';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faHeart } from '@fortawesome/free-solid-svg-icons';
import type { JamDonationSection, JamEvent } from '../types';
import { renderRichText } from '../renderRichText';

interface JamDonationProps {
    jam: JamEvent;
    section?: JamDonationSection;
}

const JamDonation = ({ jam, section }: JamDonationProps) => {
    const title = section?.title || 'Evento benéfico';
    const description =
        section?.description ||
        'Esta edición apoya una causa solidaria de la comunidad. Cada aporte suma para amplificar su impacto.';
    const imageUrl = section?.imageUrl || '';
    const donationUrl = section?.donationUrl || jam.donationUrl || '';
    const donationGoal = section?.goal ?? jam.donationGoal;
    const ctaLabel = section?.ctaLabel || 'Dona ahora';

    return (
        <section className="py-20 px-6 bg-vj-bg-deep border-y border-vj-hairline">
            <div className="max-w-4xl mx-auto">
                <div className="flex flex-col lg:flex-row bg-vj-surface border border-vj-hairline rounded-vj overflow-hidden">
                    {imageUrl && (
                        <figure className="lg:w-1/3 overflow-hidden">
                            <img
                                src={imageUrl}
                                alt={title}
                                className="w-full h-full object-cover"
                            />
                        </figure>
                    )}
                    <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between">
                        <div>
                            <h2 className="text-[length:var(--vj-text-h2)] font-semibold text-vj-text">
                                {title}
                            </h2>
                            <p className="text-vj-text-soft text-base my-4 leading-relaxed">
                                {renderRichText(description)}
                            </p>

                            {donationGoal && (
                                <div className="w-full mb-4">
                                    <div className="flex justify-between text-sm font-medium mb-1.5">
                                        <span className="text-vj-text">Meta de recaudación</span>
                                        <span className="text-vj-yellow font-mono tabular-nums">
                                            {donationGoal}
                                        </span>
                                    </div>
                                    <progress className="progress progress-warning w-full" value="0" max="100" />
                                </div>
                            )}
                        </div>

                        <div className="flex justify-end mt-4">
                            {donationUrl ? (
                                <a
                                    href={donationUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 rounded-vj-sm bg-vj-yellow text-vj-ink font-semibold text-sm hover:opacity-90 transition-opacity"
                                >
                                    <FontAwesomeIcon icon={faHeart} className="text-sm" aria-hidden="true" />
                                    <span>{ctaLabel}</span>
                                </a>
                            ) : (
                                <button
                                    type="button"
                                    disabled
                                    className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-vj-sm border border-vj-border bg-vj-surface-2 text-vj-muted font-medium text-sm opacity-75 cursor-not-allowed"
                                >
                                    Enlace de donación próximamente
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
};

export default JamDonation;
