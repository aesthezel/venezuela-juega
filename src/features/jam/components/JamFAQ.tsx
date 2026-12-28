import { h } from 'preact';
import { useState } from 'preact/hooks';
import type { JamEvent, JamFaqSection } from '../types';
import { renderRichText } from '../renderRichText';

interface JamFAQProps {
    jam: JamEvent;
    section?: JamFaqSection;
}

const JamFAQ = ({ jam, section }: JamFAQProps) => {
    const [openIndex, setOpenIndex] = useState<number | null>(0);
    const items = section?.items ?? jam.faqs;
    if (!items.length) return null;

    const title = section?.title || 'Preguntas frecuentes';
    const subtitle = section?.subtitle ?? 'Todo lo que necesitas saber';

    return (
        <section className="py-20 px-6 bg-vj-surface/40">
            <div className="max-w-3xl mx-auto">
                <h2 className="text-[length:var(--vj-text-h2)] font-semibold text-center text-vj-text mb-4">
                    {title}
                </h2>
                {subtitle && (
                    <p className="text-vj-muted text-center text-sm tracking-[0.01em] mb-14">
                        {subtitle}
                    </p>
                )}
                {!subtitle && <div className="mb-12" />}

                <div className="flex flex-col gap-3">
                    {items.map((faq, i) => {
                        const isOpen = openIndex === i;
                        const contentId = `jam-faq-panel-${section?.id ?? 'default'}-${i}`;
                        return (
                            <div
                                key={`${faq.question}-${i}`}
                                className="bg-vj-surface border border-vj-border rounded-vj shadow overflow-hidden"
                            >
                                <button
                                    type="button"
                                    onClick={() => setOpenIndex(isOpen ? null : i)}
                                    aria-expanded={isOpen}
                                    aria-controls={contentId}
                                    className="w-full min-h-[44px] flex items-center justify-between gap-4 px-5 py-4 text-left font-semibold text-vj-text text-sm hover:bg-vj-surface-2 transition-colors cursor-pointer"
                                >
                                    <span>{faq.question}</span>
                                    <span className="text-vj-cyan text-base font-semibold shrink-0" aria-hidden="true">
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
