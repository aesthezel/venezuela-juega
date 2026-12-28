import { h } from 'preact';
import type { JamAboutSection, JamEvent } from '../types';
import { renderRichText } from '../renderRichText';

interface JamAboutProps {
    jam: JamEvent;
    section?: JamAboutSection;
}

const JamAbout = ({ jam, section }: JamAboutProps) => {
    const items = section?.items ?? jam.objectives;
    if (!items.length) return null;

    const title = section?.title || 'Acerca de esta jam';
    const subtitle = section?.subtitle || '';
    const badge = section?.badge;

    return (
        <section className="py-20 px-6 bg-vj-bg">
            <div className="max-w-5xl mx-auto">
                {badge && (
                    <div className="flex justify-center mb-3">
                        <span className="inline-flex items-center rounded-vj-sm border border-vj-cyan/50 bg-vj-cyan/15 text-vj-cyan text-xs font-semibold px-3 py-1">
                            {badge}
                        </span>
                    </div>
                )}
                <h2 className="text-[length:var(--vj-text-h2)] font-semibold text-center text-vj-text mb-4">
                    {title}
                </h2>
                {subtitle && (
                    <p className="text-vj-muted text-center text-sm tracking-[0.01em] mb-14">
                        {subtitle}
                    </p>
                )}
                {!subtitle && <div className="mb-12" />}

                {/* Objectives */}
                <div className="grid gap-6 sm:grid-cols-1 md:grid-cols-2 lg:grid-cols-2 mb-16">
                    {items.map((obj, idx) => (
                        <div
                            key={`${obj.title}-${idx}`}
                            className="bg-vj-surface border border-vj-border/70 rounded-vj p-6 shadow-xl space-y-4"
                        >
                            {obj.icon && (
                                <span className="text-5xl block" aria-hidden="true">
                                    {obj.icon}
                                </span>
                            )}
                            <h3 className="text-vj-text font-semibold text-xl">
                                {obj.title}
                            </h3>
                            <p className="text-vj-text-soft leading-relaxed">
                                {renderRichText(obj.description)}
                            </p>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
};

export default JamAbout;
