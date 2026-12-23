import { h } from 'preact';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faHeart } from '@fortawesome/free-solid-svg-icons';
import type { JamEvent } from '../types';

interface JamDonationProps {
    jam: JamEvent;
}

const JamDonation = ({ jam }: JamDonationProps) => {
    return (
        <section className="py-20 px-6 bg-vj-bg-deep border-y border-vj-hairline">
            <div className="max-w-4xl mx-auto">
                <div className="flex flex-col lg:flex-row bg-vj-surface border border-vj-hairline rounded-vj overflow-hidden">
                    <figure className="lg:w-1/3 overflow-hidden">
                        <img src="https://venezuela-juega.s3.us-east-005.dream.io/globalgamejam/juntos/donation-image.jpg" alt="Donación Venezuela Juega" className="w-full h-full object-cover" />
                    </figure>
                    <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between">
                        <div>
                            <h2 className="text-[length:var(--vj-text-h2)] font-semibold text-vj-text">
                                Evento benéfico
                            </h2>
                            <p className="text-vj-text-soft text-base my-4 leading-relaxed">
                                Esta jam no tiene premios competitivos. Nuestro único objetivo es recaudar fondos y ayudar a las víctimas de la crisis.
                                Cada juego publicado y cada aporte cuenta. Puedes donar directamente a las organizaciones verificadas.
                            </p>

                            {jam.donationGoal && (
                                <div className="w-full mb-4">
                                    <div className="flex justify-between text-sm font-medium mb-1.5">
                                        <span className="text-vj-text">Meta de recaudación</span>
                                        <span className="text-vj-yellow font-mono tabular-nums">{jam.donationGoal}</span>
                                    </div>
                                    <progress className="progress progress-warning w-full" value="0" max="100"></progress>
                                </div>
                            )}
                        </div>

                        <div className="flex justify-end mt-4">
                            {jam.donationUrl ? (
                                <a
                                    href={jam.donationUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 rounded-vj-sm bg-vj-yellow text-vj-ink font-semibold text-sm hover:bg-[#f5c61d] transition-colors"
                                >
                                    <FontAwesomeIcon icon={faHeart} className="text-sm" aria-hidden="true" />
                                    <span>Dona ahora</span>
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
