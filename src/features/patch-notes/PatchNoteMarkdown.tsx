import { memo } from 'preact/compat';
import { useMemo } from 'preact/hooks';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import {
    faCircleCheck,
    faCircleExclamation,
    faCircleInfo,
    faLightbulb,
    faNoteSticky,
    faTriangleExclamation,
} from '@fortawesome/free-solid-svg-icons';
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

const CALLOUT_STYLES: Record<string, { border: string; bg: string; title: string; icon: IconDefinition }> = {
    info: { border: 'border-vj-cyan/40', bg: 'bg-vj-cyan/10', title: 'text-vj-cyan', icon: faCircleInfo },
    note: { border: 'border-vj-border', bg: 'bg-vj-surface-2', title: 'text-vj-text', icon: faNoteSticky },
    tip: { border: 'border-vj-lime/40', bg: 'bg-vj-lime/10', title: 'text-vj-lime', icon: faLightbulb },
    warning: { border: 'border-vj-yellow/40', bg: 'bg-vj-yellow/10', title: 'text-vj-yellow', icon: faTriangleExclamation },
    danger: { border: 'border-vj-red/40', bg: 'bg-vj-red/10', title: 'text-vj-red', icon: faCircleExclamation },
    success: { border: 'border-vj-lime/40', bg: 'bg-vj-lime/10', title: 'text-vj-lime', icon: faCircleCheck },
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
                        className="text-lg sm:text-xl font-semibold text-vj-text pt-4 pb-2 flex items-center gap-2.5 border-b border-vj-hairline"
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
                        className="text-base sm:text-lg font-medium text-vj-text pt-3 flex items-baseline gap-2"
                    >
                        <span className="text-vj-muted font-medium" aria-hidden="true">›</span>
                        <span>{renderRichText(block.text)}</span>
                    </h3>
                );
            }
            return (
                <h4 key={index} className="text-sm font-semibold text-vj-text pt-2">
                    {renderRichText(block.text)}
                </h4>
            );
        }

        case 'quote':
            return (
                <blockquote
                    key={index}
                    className="border-l-2 border-vj-border bg-vj-surface-2/60 rounded-r-vj-sm px-4 py-3 text-sm text-vj-text-soft leading-relaxed"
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
            const title =
                block.params.title ||
                block.type.charAt(0).toUpperCase() + block.type.slice(1).toLowerCase();
            return (
                <div
                    key={index}
                    className={`rounded-vj-sm border ${style.border} ${style.bg} px-4 py-3 space-y-1.5`}
                >
                    <div className={`text-xs font-semibold flex items-center gap-2 ${style.title}`}>
                        <FontAwesomeIcon icon={style.icon} className="text-sm" aria-hidden="true" />
                        <span>{title}</span>
                    </div>
                    <div className="text-sm text-vj-text-soft leading-relaxed">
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
