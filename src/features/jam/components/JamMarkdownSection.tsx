import { h } from 'preact';
import type { VNode } from 'preact';
import type { JamCustomSection } from '../types';
import { renderRichText, buildContentBlocks } from '@/common/markdown';
import type { ContentBlock, ListItem } from '@/common/markdown';

export { buildContentBlocks } from '@/common/markdown';

interface JamMarkdownSectionProps {
    section: JamCustomSection;
    accentColor?: string;
}

function renderJamListItem(item: ListItem, index: number): VNode {
    if (typeof item === 'string') {
        return (
            <li key={index} className="leading-normal">
                {renderRichText(item)}
            </li>
        );
    }

    const isSubOrdered = item.ordered ?? false;
    return (
        <li key={index} className="leading-normal space-y-1">
            <div>{renderRichText(item.text)}</div>
            {item.subItems && item.subItems.length > 0 && (
                isSubOrdered ? (
                    <ol className="list-[lower-alpha] list-inside pl-4 space-y-1" style={{ listStyleType: 'lower-alpha' }}>
                        {item.subItems.map((sub, sIdx) => renderJamListItem(sub, sIdx))}
                    </ol>
                ) : (
                    <ul className="list-disc list-inside pl-4 space-y-1">
                        {item.subItems.map((sub, sIdx) => renderJamListItem(sub, sIdx))}
                    </ul>
                )
            )}
        </li>
    );
}

function renderBlocks(blocks: ContentBlock[]): VNode[] {
    return blocks.map((block, bIdx) => {
        switch (block.kind) {
            case 'header':
                return (
                    <h3 key={bIdx} className="text-2xl font-black text-vj-text pt-4 pb-1">
                        {renderRichText(block.text)}
                    </h3>
                );

            case 'quote':
                return (
                    <div
                        key={bIdx}
                        className="border-l-4 pl-4 py-2 italic bg-vj-surface/80 rounded-r-vj border-vj-magenta"
                    >
                        {renderRichText(block.lines.join('\n'))}
                    </div>
                );

            case 'list':
                return (
                    <ul key={bIdx} className="space-y-2 list-disc list-inside bg-vj-surface/70 p-5 rounded-vj border border-vj-border/60">
                        {block.items.map((item, itemIdx) => renderJamListItem(item, itemIdx))}
                    </ul>
                );

            case 'ordered-list':
                return (
                    <ol key={bIdx} start={block.start} className="space-y-2 list-decimal list-inside bg-vj-surface/70 p-5 rounded-vj border border-vj-border/60">
                        {block.items.map((item, itemIdx) => renderJamListItem(item, itemIdx))}
                    </ol>
                );

            case 'code':
                return (
                    <pre key={bIdx} className="bg-vj-bg-deep border border-vj-border rounded-vj p-4 overflow-x-auto text-sm text-vj-text">
                        <code className="font-mono">{block.code}</code>
                    </pre>
                );

            case 'directive':
                return (
                    <div key={bIdx} className="border-l-2 border-vj-border pl-4 space-y-4">
                        {renderBlocks(buildContentBlocks(block.content))}
                    </div>
                );

            default:
                return <p key={bIdx}>{renderRichText(block.lines.join(' '))}</p>;
        }
    });
}

const JamMarkdownSection = ({ section, accentColor = '#FF3B4E' }: JamMarkdownSectionProps) => {
    const bgClass =
        section.theme === 'base-200'
            ? 'bg-vj-surface/40'
            : section.theme === 'base-300'
            ? 'bg-vj-surface-2/40'
            : section.theme === 'neutral'
            ? 'bg-vj-bg-deep text-vj-text'
            : 'bg-vj-bg';

    if (section.type === 'embed' && section.embedUrl) {
        return (
            <section className={`py-16 px-6 ${bgClass}`}>
                <div className="max-w-4xl mx-auto">
                    {section.title && (
                        <div className="text-center mb-8">
                            {section.badge && (
                                <span className="inline-flex items-center rounded-vj-sm border border-vj-magenta/50 bg-vj-magenta/15 text-vj-magenta text-xs font-bold px-2.5 py-0.5 mb-2 uppercase">
                                    {section.badge}
                                </span>
                            )}
                            <h2 className="text-[length:var(--vj-text-h2)] font-black text-vj-text uppercase tracking-tight">
                                {section.title}
                            </h2>
                            {section.subtitle && (
                                <p className="text-vj-muted text-sm uppercase tracking-widest mt-2">
                                    {section.subtitle}
                                </p>
                            )}
                        </div>
                    )}
                    <div className="aspect-video w-full rounded-vj overflow-hidden shadow-2xl border border-vj-border bg-vj-surface-2">
                        <iframe
                            src={section.embedUrl}
                            title={section.title || 'Embed'}
                            className="w-full h-full border-0"
                            allowFullScreen
                        />
                    </div>
                </div>
            </section>
        );
    }

    // Parse block lines into paragraphs, lists, headers and directives
    const blocks = buildContentBlocks(section.content || '');

    return (
        <section className={`py-20 px-6 ${bgClass}`}>
            <div className="max-w-4xl mx-auto">
                {(section.title || section.badge) && (
                    <div className="text-center mb-12">
                        {section.badge && (
                            <span
                                className="inline-flex items-center rounded-vj-sm border text-xs font-bold mb-3 uppercase tracking-wider px-3 py-1"
                                style={{
                                    borderColor: accentColor,
                                    color: accentColor,
                                }}
                            >
                                {section.badge}
                            </span>
                        )}
                        {section.title && (
                            <h2 className="text-[length:var(--vj-text-h2)] font-black text-vj-text uppercase tracking-tight">
                                {section.title}
                            </h2>
                        )}
                        {section.subtitle && (
                            <p className="text-vj-muted text-sm uppercase tracking-widest mt-2">
                                {section.subtitle}
                            </p>
                        )}
                    </div>
                )}

                <div className="space-y-6 text-vj-text-soft text-base leading-relaxed">
                    {renderBlocks(blocks)}
                </div>
            </div>
        </section>
    );
};

export default JamMarkdownSection;
