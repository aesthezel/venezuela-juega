import { h } from 'preact';
import type { VNode } from 'preact';
import { useMemo } from 'preact/hooks';
import type { DocArticle, DocSection } from '../types';
import { getCalloutKind } from '../parser';
import DocInfoBox from './DocInfoBox';
import { buildContentBlocks, cleanHeadingText, renderRichText, sanitizeSafeUrl, slugifyHeading } from '@/common/markdown';
import type { ContentBlock, ListItem, TocItem } from '@/common/markdown';

interface DocMarkdownBodyProps {
    article: DocArticle;
}

/** Assigns every heading block the anchor id generated for the TOC. */
function resolveHeadingIds(blocks: ContentBlock[], toc: TocItem[]): Map<number, string> {
    const ids = new Map<number, string>();
    let cursor = 0;

    blocks.forEach((block, index) => {
        if (block.kind !== 'header') return;
        const cleaned = cleanHeadingText(block.text);
        for (let i = cursor; i < toc.length; i++) {
            if (toc[i].text === cleaned && toc[i].level === block.level) {
                ids.set(index, toc[i].id);
                cursor = i + 1;
                return;
            }
        }
        ids.set(index, slugifyHeading(block.text));
    });

    return ids;
}

function renderSectionBlock(section: DocSection): VNode {
    if (section.type === 'embed' && section.embedUrl) {
        const safeEmbedUrl = sanitizeSafeUrl(section.embedUrl, false);
        if (!safeEmbedUrl) return <></>;
        return (
            <div className="aspect-video w-full rounded-vj overflow-hidden border border-vj-border bg-vj-surface-2 my-6">
                <iframe
                    src={safeEmbedUrl}
                    title={section.title || 'Contenido embebido'}
                    className="w-full h-full border-0"
                    allowFullScreen
                />
            </div>
        );
    }

    return (
        <div className="space-y-6">{renderBlocks(buildContentBlocks(section.content || ''), new Map(), '#22D3EE')}</div>
    );
}

function renderDocListItem(item: ListItem, index: number): VNode {
    if (typeof item === 'string') {
        return (
            <li key={index} className="text-vj-text-soft">
                {renderRichText(item)}
            </li>
        );
    }

    const isSubOrdered = item.ordered ?? false;
    return (
        <li key={index} className="text-vj-text-soft space-y-2">
            <div>{renderRichText(item.text)}</div>
            {item.subItems && item.subItems.length > 0 && (
                isSubOrdered ? (
                    <ol
                        className="list-[lower-alpha] list-outside pl-6 space-y-2 marker:text-vj-cyan marker:font-semibold"
                        style={{ listStyleType: 'lower-alpha' }}
                    >
                        {item.subItems.map((sub, sIdx) => renderDocListItem(sub, sIdx))}
                    </ol>
                ) : (
                    <ul className="list-disc list-outside pl-6 space-y-2 marker:text-vj-cyan">
                        {item.subItems.map((sub, sIdx) => renderDocListItem(sub, sIdx))}
                    </ul>
                )
            )}
        </li>
    );
}

function renderBlocks(blocks: ContentBlock[], headingIds: Map<number, string>, accentColor: string): VNode[] {
    return blocks.map((block, idx) => {
        switch (block.kind) {
            case 'header': {
                const id = headingIds.get(idx) ?? slugifyHeading(block.text);
                if (block.level <= 2) {
                    return (
                        <h2
                            key={idx}
                            id={id}
                            className="scroll-mt-28 text-2xl sm:text-3xl font-black text-vj-text pt-10 pb-2 flex items-center gap-3 border-b border-vj-border/60"
                        >
                            <span
                                className="flex-shrink-0 w-1 h-8 rounded-full"
                                style={{ background: accentColor }}
                                aria-hidden="true"
                            />
                            {renderRichText(block.text)}
                        </h2>
                    );
                }
                if (block.level === 3) {
                    return (
                        <h3
                            key={idx}
                            id={id}
                            className="scroll-mt-28 text-xl sm:text-2xl font-black text-vj-text pt-8 flex items-baseline gap-2"
                        >
                            <span className="text-vj-cyan text-sm font-black" aria-hidden="true">›</span>
                            {renderRichText(block.text)}
                        </h3>
                    );
                }
                return (
                    <h4 key={idx} id={id} className="scroll-mt-28 text-lg font-bold text-vj-text pt-4">
                        {renderRichText(block.text)}
                    </h4>
                );
            }

            case 'quote':
                return (
                    <blockquote
                        key={idx}
                        className="border-l-4 border-vj-cyan/70 bg-vj-surface rounded-r-vj px-5 py-4 italic text-vj-text-soft"
                    >
                        {renderRichText(block.lines.join('\n'))}
                    </blockquote>
                );

            case 'list':
                return (
                    <ul key={idx} className="list-disc list-outside pl-6 space-y-2.5 marker:text-vj-cyan">
                        {block.items.map((item, i) => renderDocListItem(item, i))}
                    </ul>
                );

            case 'ordered-list':
                return (
                    <ol
                        key={idx}
                        start={block.start}
                        className="list-decimal list-outside pl-6 space-y-2.5 marker:text-vj-cyan marker:font-bold"
                    >
                        {block.items.map((item, i) => renderDocListItem(item, i))}
                    </ol>
                );

            case 'code':
                return (
                    <div key={idx} className="relative rounded-vj overflow-hidden border border-vj-border bg-vj-bg-deep">
                        {block.lang && (
                            <span className="absolute top-2 right-3 text-xs font-mono uppercase tracking-widest text-vj-muted">
                                {block.lang}
                            </span>
                        )}
                        <pre className="p-4 pt-7 overflow-x-auto text-sm leading-relaxed">
                            <code className="font-mono text-vj-text-soft">{block.code}</code>
                        </pre>
                    </div>
                );

            case 'directive': {
                const calloutKind = getCalloutKind(block.type);
                if (calloutKind) {
                    return (
                        <DocInfoBox
                            key={idx}
                            callout={{
                                id: block.params.id || `callout-${idx}`,
                                kind: calloutKind,
                                title: block.params.title,
                                content: block.content,
                                index: idx,
                            }}
                        />
                    );
                }

                // Sources are rendered by <DocSources /> at their layout position
                if (['sources', 'references', 'fuentes'].includes(block.type)) return null;

                if (['custom', 'markdown', 'section', 'embed'].includes(block.type)) {
                    const section: DocSection = {
                        id: block.params.id || `custom-${idx}`,
                        type: block.type === 'embed' ? 'embed' : 'markdown',
                        title: block.params.title,
                        subtitle: block.params.subtitle,
                        badge: block.params.badge,
                        content: block.content,
                        embedUrl: block.params.url || block.params.embedUrl,
                        theme: (block.params.theme as DocSection['theme']) || 'base-100',
                    };
                    return (
                        <section key={idx} className="rounded-vj border border-vj-border bg-vj-surface p-6">
                            {section.badge && (
                                <span className="text-xs font-black uppercase tracking-widest text-vj-cyan">
                                    {section.badge}
                                </span>
                            )}
                            {section.title && (
                                <h3 className="text-xl font-black text-vj-text mt-1 mb-3">{section.title}</h3>
                            )}
                            {section.subtitle && (
                                <p className="text-sm text-vj-muted mb-4">{section.subtitle}</p>
                            )}
                            {renderSectionBlock(section)}
                        </section>
                    );
                }

                // Unknown directive: render its inner content as plain blocks
                return (
                    <div key={idx} className="space-y-6">
                        {renderBlocks(buildContentBlocks(block.content), new Map(), accentColor)}
                    </div>
                );
            }

            default:
                return (
                    <p key={idx} className="text-vj-text-soft">
                        {renderRichText(block.lines.join(' '))}
                    </p>
                );
        }
    });
}

const DocMarkdownBody = ({ article }: DocMarkdownBodyProps) => {
    const accentColor = article.accentColor || '#22D3EE';
    const blocks = useMemo(() => buildContentBlocks(article.body), [article.body]);
    const headingIds = useMemo(() => resolveHeadingIds(blocks, article.toc), [blocks, article.toc]);

    return (
        <article
            lang="es"
            className="vj-prose flex flex-col gap-6"
        >
            {renderBlocks(blocks, headingIds, accentColor)}
        </article>
    );
};

export default DocMarkdownBody;
