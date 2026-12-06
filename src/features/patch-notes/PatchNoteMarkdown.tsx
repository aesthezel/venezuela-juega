import { memo } from 'preact/compat';
import { useMemo } from 'preact/hooks';
import {
    buildContentBlocks,
    renderRichText,
    type ContentBlock,
    type ListItem,
} from '@/common/markdown';

interface PatchNoteMarkdownProps {
    content: string;
    accentColor?: string;
}

const CALLOUT_STYLES: Record<string, { border: string; bg: string; title: string; icon: string }> = {
    info: { border: 'border-sky-500/40', bg: 'bg-sky-500/10', title: 'text-sky-300', icon: 'ℹ️' },
    note: { border: 'border-indigo-400/40', bg: 'bg-indigo-500/10', title: 'text-indigo-300', icon: '📝' },
    tip: { border: 'border-accent-teal/40', bg: 'bg-accent-teal/10', title: 'text-accent-teal', icon: '💡' },
    warning: { border: 'border-brand-gold/40', bg: 'bg-brand-gold/10', title: 'text-brand-gold', icon: '⚠️' },
    danger: { border: 'border-rose-500/40', bg: 'bg-rose-500/10', title: 'text-rose-300', icon: '🚨' },
    success: { border: 'border-emerald-500/40', bg: 'bg-emerald-500/10', title: 'text-emerald-300', icon: '✅' },
};

function renderListItems(items: ListItem[], keyPrefix: string) {
    return items.map((item, idx) => {
        const key = `${keyPrefix}-${idx}`;
        if (typeof item === 'string') {
            return (
                <li key={key} className="leading-relaxed text-base-content/85 break-words">
                    {renderRichText(item)}
                </li>
            );
        }
        const SubTag = item.ordered ? 'ol' : 'ul';
        return (
            <li key={key} className="leading-relaxed text-base-content/85 break-words">
                {renderRichText(item.text)}
                {item.subItems && item.subItems.length > 0 && (
                    <SubTag
                        className={`${
                            item.ordered ? 'list-decimal' : 'list-disc'
                        } list-outside pl-5 mt-1.5 space-y-1 marker:text-accent-teal/70`}
                    >
                        {renderListItems(item.subItems, `${key}-sub`)}
                    </SubTag>
                )}
            </li>
        );
    });
}

function renderBlock(block: ContentBlock, index: number, accentColor: string) {
    switch (block.kind) {
        case 'header': {
            if (block.level <= 2) {
                return (
                    <h2
                        key={index}
                        className="text-lg sm:text-xl font-black text-white pt-4 pb-2 flex items-center gap-2.5 border-b border-surface-700/70"
                    >
                        <span
                            className="flex-shrink-0 w-1 h-5 rounded-full"
                            style={{ background: accentColor }}
                            aria-hidden="true"
                        />
                        <span>{renderRichText(block.text)}</span>
                    </h2>
                );
            }
            if (block.level === 3) {
                return (
                    <h3
                        key={index}
                        className="text-base sm:text-lg font-bold text-white pt-3 flex items-baseline gap-2"
                    >
                        <span className="text-accent-teal font-black" aria-hidden="true">›</span>
                        <span>{renderRichText(block.text)}</span>
                    </h3>
                );
            }
            return (
                <h4 key={index} className="text-sm font-bold text-white pt-2">
                    {renderRichText(block.text)}
                </h4>
            );
        }

        case 'quote':
            return (
                <blockquote
                    key={index}
                    className="border-l-4 border-accent-teal/60 bg-base-200/70 rounded-r-xl px-4 py-3 text-sm italic text-base-content/80 leading-relaxed"
                >
                    {renderRichText(block.lines.join(' '))}
                </blockquote>
            );

        case 'list':
            return (
                <ul
                    key={index}
                    className="list-disc list-outside pl-5 space-y-1.5 text-sm marker:text-accent-teal"
                >
                    {renderListItems(block.items, `ul-${index}`)}
                </ul>
            );

        case 'ordered-list':
            return (
                <ol
                    key={index}
                    start={block.start}
                    className="list-decimal list-outside pl-5 space-y-1.5 text-sm marker:text-accent-teal marker:font-bold"
                >
                    {renderListItems(block.items, `ol-${index}`)}
                </ol>
            );

        case 'code':
            return (
                <pre
                    key={index}
                    className="rounded-xl border border-surface-700 bg-surface-950/90 p-3.5 text-xs font-mono text-accent-teal overflow-x-auto leading-relaxed"
                >
                    <code>{block.code}</code>
                </pre>
            );

        case 'directive': {
            const style = CALLOUT_STYLES[block.type] ?? CALLOUT_STYLES.info;
            const title = block.params.title || block.type.toUpperCase();
            return (
                <div
                    key={index}
                    className={`rounded-xl border ${style.border} ${style.bg} px-4 py-3 space-y-1.5`}
                >
                    <div className={`text-xs font-black uppercase tracking-wider flex items-center gap-1.5 ${style.title}`}>
                        <span aria-hidden="true">{style.icon}</span>
                        <span>{title}</span>
                    </div>
                    <div className="text-sm text-base-content/85 leading-relaxed">
                        {renderRichText(block.content)}
                    </div>
                </div>
            );
        }

        case 'paragraph':
        default:
            return (
                <p key={index} className="text-sm text-base-content/85 leading-relaxed break-words">
                    {renderRichText(block.lines.join(' '))}
                </p>
            );
    }
}

export const PatchNoteMarkdown = memo(({ content, accentColor = '#06b6d4' }: PatchNoteMarkdownProps) => {
    const blocks = useMemo(() => buildContentBlocks(content), [content]);

    return (
        <div className="space-y-3">
            {blocks.map((block, idx) => renderBlock(block, idx, accentColor))}
        </div>
    );
});

export default PatchNoteMarkdown;
