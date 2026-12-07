import type { VNode } from 'preact';

/**
 * Renderiza texto plano con soporte para markdown inline:
 *   - enlaces internos de blog: [[post:123]] o [[post:123|Texto]] o [[post:mi-slug]]
 *   - imágenes: ![alt](url) o con opciones ![alt](url){width=300, height=200, align=center}
 *   - enlaces:  [texto](https://url)
 *   - negrita:  **texto**
 *   - cursiva:  *texto*
 *   - código:   `texto`
 *
 * Utilidad genérica reutilizable por cualquier contenido markdown.
 */
const TOKEN =
    /\[\[post:([^\]|]+?)(?:\|([^\]]+))?\]\]|!\[([^\]]+)\]\(([^)]+)\)(?:\s*\{([^}]*)\})?|\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*|\*([^*]+)\*|`([^`]+)`/g;

const POST_REF_RE = /\[\[post:([^\]|]+?)(?:\|[^\]]+)?\]\]/g;

export interface RenderRichTextOptions {
    /** Resuelve sintaxis `[[post:<id|slug>]]` o `[[post:<id|slug>|Etiqueta]]` a un VNode enriquecido. */
    resolvePostLink?: (ref: string, label: string | undefined, key: string) => VNode | null;
}

/** Extrae referencias únicas `[[post:...]]` presentes en un texto Markdown. */
export function extractReferencedPostRefs(text: string): string[] {
    if (!text) return [];
    const refs = new Set<string>();
    const re = new RegExp(POST_REF_RE.source, 'g');
    let match: RegExpExecArray | null;
    while ((match = re.exec(text)) !== null) {
        const ref = match[1]?.trim();
        if (ref) refs.add(ref);
    }
    return Array.from(refs);
}

interface ImageAttrs {
    width?: string;
    height?: string;
    align?: string;
}

function parseImageAttrs(raw: string | undefined): ImageAttrs {
    const attrs: ImageAttrs = {};
    if (!raw) return attrs;
    const attrRegex = /(\w+)\s*[:=]\s*([^\s,}]+)/g;
    let match: RegExpExecArray | null;
    while ((match = attrRegex.exec(raw)) !== null) {
        const key = match[1] as keyof ImageAttrs;
        const val = match[2].trim();
        if (key === 'width' || key === 'height') {
            attrs[key] = /^\d+$/.test(val) ? `${val}px` : val;
        } else if (key === 'align') {
            attrs.align = val;
        }
    }
    return attrs;
}

const SAFE_ABSOLUTE_URL_RE = /^https?:\/\//i;
const SAFE_LINK_URL_RE = /^(https?:\/\/|mailto:|\/(?!\/)|#)/i;

/**
 * Validates that a URL uses a safe scheme (blocks `javascript:`, `data:`, `vbscript:`, protocol-relative `//`).
 */
export function sanitizeSafeUrl(rawUrl: string | undefined | null, allowRelativeAndMailto = true): string | null {
    if (!rawUrl) return null;
    const trimmed = rawUrl.trim();
    if (!trimmed) return null;
    // Strip ASCII control characters & whitespace that browsers ignore inside schemes
    const normalized = trimmed.replace(/[\u0000-\u001f\u007f]+/g, '');
    const regex = allowRelativeAndMailto ? SAFE_LINK_URL_RE : SAFE_ABSOLUTE_URL_RE;
    return regex.test(normalized) ? trimmed : null;
}

export function renderRichText(text: string, options?: RenderRichTextOptions): (string | VNode)[] {
    if (!text) return [];
    const parts: (string | VNode)[] = [];
    let last = 0;
    let match: RegExpExecArray | null;

    const tokenRegex = new RegExp(TOKEN.source, 'g');

    while ((match = tokenRegex.exec(text)) !== null) {
        if (match.index > last) parts.push(text.slice(last, match.index));

        const [
            rawMatch,
            postRef,
            postLabel,
            imgAlt,
            imgUrl,
            imgAttrs,
            linkLabel,
            linkUrl,
            boldText,
            italicText,
            codeText,
        ] = match;

        if (postRef) {
            const key = `post-ref-${match.index}`;
            const resolved = options?.resolvePostLink?.(postRef.trim(), postLabel?.trim(), key);
            if (resolved) {
                parts.push(resolved);
            } else {
                parts.push(
                    <a
                        key={key}
                        href={`/blog/${encodeURIComponent(postRef.trim())}`}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-accent-indigo/15 border border-accent-indigo/30 text-accent-indigo text-xs font-bold hover:bg-accent-indigo/25 transition-colors"
                    >
                        {postLabel?.trim() || rawMatch}
                    </a>
                );
            }
        } else if (imgUrl) {
            const safeImgUrl = sanitizeSafeUrl(imgUrl, true);
            if (!safeImgUrl || safeImgUrl.startsWith('mailto:') || safeImgUrl.startsWith('#')) {
                parts.push(imgAlt);
            } else {
                const attrs = parseImageAttrs(imgAttrs);
                const centered = attrs.align === 'center';
                parts.push(
                    <img
                        key={`img-${match.index}`}
                        src={safeImgUrl}
                        alt={imgAlt}
                        loading="lazy"
                        className={`rounded-2xl border border-base-300 shadow-lg max-w-full h-auto my-4 ${
                            centered ? 'block mx-auto' : ''
                        }`}
                        style={
                            attrs.width || attrs.height
                                ? { width: attrs.width, height: attrs.height }
                                : undefined
                        }
                    />
                );
            }
        } else if (linkUrl) {
            const safeLinkUrl = sanitizeSafeUrl(linkUrl, true);
            if (!safeLinkUrl) {
                parts.push(linkLabel);
            } else {
                parts.push(
                    <a
                        key={`link-${match.index}`}
                        href={safeLinkUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="link link-primary font-semibold hover:underline"
                    >
                        {linkLabel}
                    </a>
                );
            }
        } else if (boldText) {
            parts.push(<strong key={`bold-${match.index}`}>{boldText}</strong>);
        } else if (italicText) {
            parts.push(<em key={`italic-${match.index}`}>{italicText}</em>);
        } else if (codeText) {
            parts.push(
                <code key={`code-${match.index}`} className="badge badge-neutral font-mono text-xs px-1.5 py-0.5 mx-0.5">
                    {codeText}
                </code>
            );
        }

        last = match.index + match[0].length;
    }

    if (last < text.length) parts.push(text.slice(last));
    return parts;
}
