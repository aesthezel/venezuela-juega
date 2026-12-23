import { h } from 'preact';
import { route } from 'preact-router';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faNewspaper, faLinkSlash } from '@fortawesome/free-solid-svg-icons';
import type { BlogPostView } from '../types';
import { getBlogCategoryMeta } from '../categories';

interface BlogPostLinkChipProps {
    refKey: string;
    label?: string;
    postsById: Record<string, BlogPostView>;
    postsBySlug: Record<string, BlogPostView>;
}

/**
 * Resuelve un enlace interno `[[post:<id|slug>]]` o `[[post:<id|slug>|Texto]]`
 * a una tarjeta/chip enriquecida clicable vía SPA.
 */
export function resolveBlogPostLink(
    ref: string,
    label: string | undefined,
    key: string,
    postsById: Record<string, BlogPostView>,
    postsBySlug: Record<string, BlogPostView>
) {
    return (
        <BlogPostLinkChip
            key={key}
            refKey={ref}
            label={label}
            postsById={postsById}
            postsBySlug={postsBySlug}
        />
    );
}

const BlogPostLinkChip = ({ refKey, label, postsById, postsBySlug }: BlogPostLinkChipProps) => {
    const cleanRef = refKey.replace(/^#/, '').trim();
    const post = postsById[cleanRef] ?? postsBySlug[cleanRef];

    if (!post) {
        return (
            <span
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 mx-0.5 rounded-vj-sm border border-vj-border bg-vj-surface-2 text-vj-muted text-xs font-semibold align-baseline"
                title={`Artículo referenciado (${cleanRef}) no disponible o eliminado`}
            >
                <FontAwesomeIcon icon={faLinkSlash} className="text-xs" aria-hidden="true" />
                <span>{label || 'Artículo no disponible'}</span>
            </span>
        );
    }

    const cat = getBlogCategoryMeta(post.category);
    const href = `/blog/${post.slug}`;

    return (
        <a
            href={href}
            onClick={(e) => {
                if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                    e.preventDefault();
                    route(href);
                }
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-0.5 mx-0.5 rounded-vj-sm border text-xs font-bold transition-colors hover:brightness-110 align-baseline no-underline"
            style={{
                color: cat.color,
                background: `${cat.color}18`,
                borderColor: `${cat.color}45`,
            }}
            title={`${post.title} — ${cat.label}`}
        >
            <FontAwesomeIcon icon={faNewspaper} className="text-xs" aria-hidden="true" />
            <span>{label || post.title}</span>
        </a>
    );
};

export default BlogPostLinkChip;
