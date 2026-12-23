import { h } from 'preact';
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
import { cleanHeadingText, renderRichText, sanitizeSafeUrl, slugifyHeading } from '@/common/markdown';
import type { RenderRichTextOptions, TocItem } from '@/common/markdown';
import type { BlogCalloutKind, BlogContentDocument, BlogParagraphBlock, BlogPostView } from '../types';
import { resolveBlogPostLink } from './BlogPostLinkChip';

interface BlogContentRendererProps {
    document: BlogContentDocument;
    accentColor?: string;
    postsById: Record<string, BlogPostView>;
    postsBySlug: Record<string, BlogPostView>;
}

const CALLOUT_STYLES: Record<BlogCalloutKind, { border: string; bg: string; badge: string; icon: IconDefinition }> = {
    info: { border: 'border-vj-cyan/40', bg: 'bg-vj-cyan/10', badge: 'text-vj-cyan', icon: faCircleInfo },
    note: { border: 'border-vj-border', bg: 'bg-vj-surface-2', badge: 'text-vj-text', icon: faNoteSticky },
    tip: { border: 'border-vj-lime/40', bg: 'bg-vj-lime/10', badge: 'text-vj-lime', icon: faLightbulb },
    warning: { border: 'border-vj-yellow/40', bg: 'bg-vj-yellow/10', badge: 'text-vj-yellow', icon: faTriangleExclamation },
    danger: { border: 'border-vj-red/40', bg: 'bg-vj-red/10', badge: 'text-vj-red', icon: faCircleExclamation },
    success: { border: 'border-vj-lime/40', bg: 'bg-vj-lime/10', badge: 'text-vj-lime', icon: faCircleCheck },
};

/**
 * Extrae la tabla de contenidos (H2/H3/H4) desde los bloques estructurados del blog,
 * garantizando IDs únicos idénticos a los renderizados por `BlogContentRenderer`.
 */
export function extractBlogToc(document: BlogContentDocument): TocItem[] {
    const items: TocItem[] = [];
    const seen = new Map<string, number>();

    for (const block of document.blocks) {
        if (block.type !== 'heading') continue;
        const text = cleanHeadingText(block.md);
        if (!text) continue;
        const base = slugifyHeading(text);
        const count = seen.get(base) ?? 0;
        seen.set(base, count + 1);
        items.push({
            id: count > 0 ? `${base}-${count + 1}` : base,
            text,
            level: block.level,
        });
    }

    return items;
}

function renderBlock(
    block: BlogParagraphBlock,
    accentColor: string,
    richOpts: RenderRichTextOptions,
    seenHeadings: Map<string, number>
) {
    switch (block.type) {
        case 'heading': {
            const headingMd = typeof block.md === 'string' ? block.md : '';
            const base = slugifyHeading(headingMd);
            const count = seenHeadings.get(base) ?? 0;
            seenHeadings.set(base, count + 1);
            const anchorId = count > 0 ? `${base}-${count + 1}` : base;

            if (block.level === 2) {
                return (
                    <h2
                        key={block.id}
                        id={anchorId}
                        className="scroll-mt-28 text-[length:var(--vj-text-h2)] font-semibold text-vj-text text-balance pt-6 pb-2.5 flex items-center gap-3 border-b border-vj-hairline"
                    >
                        <span
                            className="flex-shrink-0 w-1 h-7 rounded-full"
                            style={{ background: accentColor }}
                            aria-hidden="true"
                        />
                        <span>{renderRichText(headingMd, richOpts)}</span>
                    </h2>
                );
            }
            if (block.level === 3) {
                return (
                    <h3
                        key={block.id}
                        id={anchorId}
                        className="scroll-mt-28 text-[length:var(--vj-text-h3)] font-medium text-vj-text text-balance pt-4 flex items-baseline gap-2"
                    >
                        <span className="text-vj-muted text-sm font-medium" aria-hidden="true">›</span>
                        <span>{renderRichText(headingMd, richOpts)}</span>
                    </h3>
                );
            }
            return (
                <h4 key={block.id} id={anchorId} className="scroll-mt-28 text-lg font-semibold text-vj-text text-balance pt-2">
                    {renderRichText(headingMd, richOpts)}
                </h4>
            );
        }

        case 'quote':
            return (
                <blockquote
                    key={block.id}
                    className="border-l-2 border-vj-border bg-vj-surface-2/60 rounded-r-vj-sm px-6 py-4 text-vj-text-soft text-pretty leading-relaxed"
                >
                    {renderRichText(typeof block.md === 'string' ? block.md : '', richOpts)}
                </blockquote>
            );

        case 'list': {
            const ListTag = block.ordered ? 'ol' : 'ul';
            const safeItems = Array.isArray(block.items) ? block.items : [];
            return (
                <ListTag
                    key={block.id}
                    className={`${
                        block.ordered ? 'list-decimal marker:font-bold' : 'list-disc'
                    } list-outside pl-6 space-y-2.5 marker:text-vj-cyan`}
                >
                    {safeItems.map((item, idx) => (
                        <li key={`${block.id}-${idx}`} className="text-vj-text-soft text-pretty break-words">
                            {renderRichText(item, richOpts)}
                        </li>
                    ))}
                </ListTag>
            );
        }

        case 'code':
            return (
                <div
                    key={block.id}
                    role="region"
                    aria-label={block.lang ? `Bloque de código en ${block.lang}` : 'Bloque de código'}
                    tabIndex={0}
                    className="relative rounded-vj overflow-hidden border border-vj-border bg-vj-bg-deep"
                >
                    {block.lang && (
                        <span className="absolute top-2.5 right-3.5 text-xs font-mono tracking-[0.01em] text-vj-muted">
                            {block.lang}
                        </span>
                    )}
                    <pre className="p-5 pt-7 overflow-x-auto text-sm leading-relaxed">
                        <code className="font-mono text-vj-text">{block.code}</code>
                    </pre>
                </div>
            );

        case 'callout': {
            const style = CALLOUT_STYLES[block.kind] ?? CALLOUT_STYLES.info;
            return (
                <aside
                    key={block.id}
                    className={`rounded-vj border ${style.border} ${style.bg} p-5 sm:p-6 space-y-2`}
                >
                    <div className={`flex items-center gap-2 text-xs font-semibold ${style.badge}`}>
                        <FontAwesomeIcon icon={style.icon} className="text-sm" aria-hidden="true" />
                        <span>{block.title || (block.kind.charAt(0).toUpperCase() + block.kind.slice(1))}</span>
                    </div>
                    <p className="text-base leading-[1.65] text-vj-text-soft text-pretty break-words">
                        {renderRichText(block.md, richOpts)}
                    </p>
                </aside>
            );
        }

        case 'image': {
            const safeImgUrl = sanitizeSafeUrl(block.url, true);
            if (!safeImgUrl || safeImgUrl.startsWith('mailto:') || safeImgUrl.startsWith('#')) {
                return null;
            }
            return (
                <figure
                    key={block.id}
                    className={`my-2 space-y-2.5 ${block.align === 'center' ? 'text-center' : ''}`}
                >
                    <img
                        src={safeImgUrl}
                        alt={block.alt || ''}
                        loading="lazy"
                        className={`rounded-vj border border-vj-border shadow-xl max-w-full h-auto ${
                            block.align === 'center' ? 'mx-auto' : ''
                        }`}
                    />
                    {block.caption && (
                        <figcaption className="text-xs sm:text-sm text-vj-muted italic">
                            {renderRichText(block.caption, richOpts)}
                        </figcaption>
                    )}
                </figure>
            );
        }

        case 'embed': {
            const safeEmbedUrl = sanitizeSafeUrl(block.url, false);
            if (!safeEmbedUrl) return null;
            return (
                <div
                    key={block.id}
                    className="aspect-video w-full rounded-vj overflow-hidden border border-vj-border bg-vj-surface-2 shadow-lg"
                >
                    <iframe
                        src={safeEmbedUrl}
                        title={block.title || 'Contenido embebido'}
                        className="w-full h-full border-0"
                        allowFullScreen
                    />
                </div>
            );
        }

        case 'paragraph':
        default:
            return (
                <p
                    key={block.id}
                    className="text-vj-text-soft text-pretty break-words whitespace-pre-line"
                >
                    {renderRichText(typeof block.md === 'string' ? block.md : '', richOpts)}
                </p>
            );
    }
}

/**
 * Renderizador memoizado del cuerpo JSON por bloques de un Blog Post.
 * Reutiliza `renderRichText` de `@/common/markdown` con resolución de enlaces `[[post:...]]`.
 */
const BlogContentRenderer = memo(
    ({ document, accentColor = '#22D3EE', postsById, postsBySlug }: BlogContentRendererProps) => {
        const richOpts = useMemo<RenderRichTextOptions>(
            () => ({
                resolvePostLink: (ref, label, key) =>
                    resolveBlogPostLink(ref, label, key, postsById, postsBySlug),
            }),
            [postsById, postsBySlug]
        );

        const seenHeadings = new Map<string, number>();

        return (
            <div lang="es" className="vj-prose flex flex-col gap-6">
                {document.blocks.map((block) => renderBlock(block, accentColor, richOpts, seenHeadings))}
            </div>
        );
    }
);

export default BlogContentRenderer;
