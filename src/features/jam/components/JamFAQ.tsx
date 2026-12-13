import { h } from 'preact';
import { useState } from 'preact/hooks';
import type { JamEvent } from '../types';
import { renderRichText } from '../renderRichText';

interface JamFAQProps {
    jam: JamEvent;
}

const JamFAQ = ({ jam }: JamFAQProps) => {
    const [openIndex, setOpenIndex] = useState<number | null>(0);
    if (!jam.faqs.length) return null;

    return (
        <section className="py-20 px-6 bg-vj-surface/40">
            <div className="max-w-3xl mx-auto">
                <h2 className="text-[length:var(--vj-text-h2)] font-black text-center text-vj-text mb-4 uppercase tracking-tight">
                    Preguntas frecuentes
                </h2>
                <p className="text-vj-muted text-center text-sm uppercase tracking-widest mb-14">
                    Todo lo que necesitas saber
                </p>

                <div className="flex flex-col gap-3">
                    {jam.faqs.map((faq, i) => {
                        const isOpen = openIndex === i;
                        const contentId = `jam-faq-panel-${i}`;
                        return (
                            <div key={i} className="bg-vj-surface border border-vj-border rounded-vj shadow overflow-hidden">
                                <button
                                    type="button"
                                    onClick={() => setOpenIndex(isOpen ? null : i)}
                                    aria-expanded={isOpen}
                                    aria-controls={contentId}
                                    className="w-full min-h-[44px] flex items-center justify-between gap-4 px-5 py-4 text-left font-black text-vj-text text-sm hover:bg-vj-surface-2 transition-colors cursor-pointer"
                                >
                                    <span>{faq.question}</span>
                                    <span className="text-vj-cyan text-base font-black shrink-0" aria-hidden="true">
                                        {isOpen ? '−' : '+'}
                                    </span>
                                </button>
                                {isOpen && (
                                    <div id={contentId} className="px-5 pb-4 pt-1 border-t border-vj-border/50">
                                        <p className="text-vj-text-soft text-sm sm:text-base leading-relaxed pt-2">
                                            {renderRichText(faq.answer)}
                                        </p>
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>
        </section>
    );
};

export default JamFAQ;
