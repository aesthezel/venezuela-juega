import { h } from 'preact';
import type { JamEvent } from '../types';
import { renderRichText } from '../renderRichText';

interface JamAboutProps {
    jam: JamEvent;
}

const JamAbout = ({ jam }: JamAboutProps) => {
    return (
        <section className="py-20 px-6 bg-vj-bg">
            <div className="max-w-5xl mx-auto">
                <h2 className="text-[length:var(--vj-text-h2)] font-black text-center text-vj-text mb-4 uppercase tracking-tight">
                    ¿Por qué esta jam?
                </h2>
                <p className="text-vj-muted text-center text-sm uppercase tracking-widest mb-14">
                    Jugamos para ayudar
                </p>

                {/* Objectives */}
                <div className="grid gap-6 sm:grid-cols-1 md:grid-cols-2 lg:grid-cols-2 mb-16">
                    {jam.objectives.map((obj) => (
                        <div key={obj.title} className="bg-vj-surface border border-vj-border/70 rounded-vj p-6 shadow-xl space-y-4">
                            {obj.icon && (
                                <span className="text-5xl block" aria-hidden="true">{obj.icon}</span>
                            )}
                            <h3 className="text-vj-text font-black text-xl">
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
