import { h } from 'preact';
import type { VNode } from 'preact';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import {
    faCircleInfo,
    faNoteSticky,
    faLightbulb,
    faTriangleExclamation,
    faCircleXmark,
    faCircleCheck,
} from '@fortawesome/free-solid-svg-icons';
import type { DocCallout, DocCalloutKind } from '../types';
import { buildContentBlocks, renderRichText } from '@/common/markdown';
import type { ContentBlock, ListItem } from '@/common/markdown';

interface DocInfoBoxProps {
    callout: DocCallout;
}

interface CalloutStyle {
    icon: IconDefinition;
    label: string;
    container: string;
    iconColor: string;
}

const CALLOUT_STYLES: Record<DocCalloutKind, CalloutStyle> = {
    info: {
        icon: faCircleInfo,
        label: 'Información',
        container: 'border-vj-cyan/45 bg-vj-cyan/10',
        iconColor: 'text-vj-cyan',
    },
    note: {
        icon: faNoteSticky,
        label: 'Nota',
        container: 'border-vj-border bg-vj-surface-2/80',
        iconColor: 'text-vj-text-soft',
    },
    tip: {
        icon: faLightbulb,
        label: 'Consejo',
        container: 'border-vj-lime/45 bg-vj-lime/10',
        iconColor: 'text-vj-lime',
    },
    warning: {
        icon: faTriangleExclamation,
        label: 'Atención',
        container: 'border-vj-yellow/45 bg-vj-yellow/10',
        iconColor: 'text-vj-yellow',
    },
    danger: {
        icon: faCircleXmark,
        label: 'Importante',
        container: 'border-vj-red/45 bg-vj-red/15',
        iconColor: 'text-vj-red',
    },
    success: {
        icon: faCircleCheck,
        label: 'Recomendado',
        container: 'border-vj-lime/45 bg-vj-lime/10',
        iconColor: 'text-vj-lime',
    },
};

function renderCalloutListItem(item: ListItem, index: number): VNode {
    if (typeof item === 'string') {
        return <li key={index}>{renderRichText(item)}</li>;
    }

    const isSubOrdered = item.ordered ?? false;
    return (
        <li key={index} className="space-y-1">
            <div>{renderRichText(item.text)}</div>
            {item.subItems && item.subItems.length > 0 && (
                isSubOrdered ? (
                    <ol className="list-[lower-alpha] list-inside pl-4 space-y-1" style={{ listStyleType: 'lower-alpha' }}>
                        {item.subItems.map((sub, sIdx) => renderCalloutListItem(sub, sIdx))}
                    </ol>
                ) : (
                    <ul className="list-disc list-inside pl-4 space-y-1">
                        {item.subItems.map((sub, sIdx) => renderCalloutListItem(sub, sIdx))}
                    </ul>
                )
            )}
        </li>
    );
}

/** Compact renderer for callout inner content (no heading anchors). */
function renderCalloutBlocks(blocks: ContentBlock[]): VNode[] {
    return blocks.map((block, idx) => {
        switch (block.kind) {
            case 'header':
                return (
                    <h4 key={idx} className="font-semibold text-vj-text text-sm">
                        {renderRichText(block.text)}
                    </h4>
                );
            case 'quote':
                return (
                    <blockquote key={idx} className="border-l-2 border-vj-border pl-3 italic text-vj-text-soft">
                        {renderRichText(block.lines.join('\n'))}
                    </blockquote>
                );
            case 'list':
                return (
                    <ul key={idx} className="list-disc list-inside space-y-1">
                        {block.items.map((item, i) => renderCalloutListItem(item, i))}
                    </ul>
                );
            case 'ordered-list':
                return (
                    <ol key={idx} start={block.start} className="list-decimal list-inside space-y-1">
                        {block.items.map((item, i) => renderCalloutListItem(item, i))}
                    </ol>
                );
            case 'code':
                return (
                    <pre key={idx} className="bg-vj-bg-deep border border-vj-border rounded-vj-sm p-3 overflow-x-auto text-xs text-vj-text-soft">
                        <code className="font-mono">{block.code}</code>
                    </pre>
                );
            case 'directive':
                return (
                    <div key={idx} className="space-y-2">
                        {renderCalloutBlocks(buildContentBlocks(block.content))}
                    </div>
                );
            default:
                return <p key={idx}>{renderRichText(block.lines.join(' '))}</p>;
        }
    });
}

const DocInfoBox = ({ callout }: DocInfoBoxProps) => {
    const style = CALLOUT_STYLES[callout.kind] ?? CALLOUT_STYLES.note;
    const blocks = buildContentBlocks(callout.content);

    return (
        <aside
            id={callout.id}
            role="note"
            className={`scroll-mt-24 rounded-vj border-l-4 border border-vj-border/60 px-5 py-4 my-2 ${style.container}`}
        >
            <div className="flex items-start gap-3">
                <FontAwesomeIcon icon={style.icon} className={`mt-0.5 text-base ${style.iconColor}`} aria-hidden="true" />
                <div className="flex flex-col gap-2 min-w-0 flex-1 text-sm leading-relaxed">
                    {callout.title && (
                        <p className="font-semibold text-vj-text text-sm tracking-[0.01em]">{callout.title}</p>
                    )}
                    <div className="space-y-2 text-vj-text-soft">{renderCalloutBlocks(blocks)}</div>
                </div>
            </div>
        </aside>
    );
};

export default DocInfoBox;
