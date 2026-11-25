/**
 * Modelos del sistema de Blog Posts en SpacetimeDB.
 * Contenido estructurado en JSON separado en bloques/párrafos con Markdown interno.
 */

export type BlogStatus = 'draft' | 'published' | 'archived';
export type BlogEditorRole = 'editor' | 'coauthor';
export type BlogCalloutKind = 'info' | 'note' | 'tip' | 'warning' | 'danger' | 'success';

export type BlogParagraphBlock =
    | { id: string; type: 'paragraph'; md: string }
    | { id: string; type: 'heading'; level: 2 | 3 | 4; md: string }
    | { id: string; type: 'quote'; md: string }
    | { id: string; type: 'list'; ordered?: boolean; items: string[] }
    | { id: string; type: 'code'; lang?: string; code: string }
    | { id: string; type: 'callout'; kind: BlogCalloutKind; title?: string; md: string }
    | { id: string; type: 'image'; url: string; alt: string; caption?: string; align?: 'left' | 'center' | 'right' }
    | { id: string; type: 'embed'; url: string; title?: string };

export interface BlogContentDocument {
    version: 1;
    blocks: BlogParagraphBlock[];
}

export interface SocialLink {
    platform: string;
    url: string;
}

export interface PublicProfileView {
    id: string;
    handle: string;
    displayName: string;
    avatarUrl: string;
    bio: string;
    roleLabel: string;
    socials: SocialLink[];
    metadata: Record<string, unknown>;
    createdAt: number;
    updatedAt: number;
}

export interface BlogPostStatsView {
    postId: string;
    totalLikes: number;
    totalSaves: number;
    totalComments: number;
    totalViews: number;
}

export interface BlogActivityView {
    id: string;
    postId: string;
    hasLiked: boolean;
    isSaved: boolean;
    updatedAt: number;
}

export interface BlogEditorView {
    id: string;
    postId: string;
    editorId: string;
    role: BlogEditorRole;
    addedBy: string;
    addedAt: number;
}

export interface BlogPostView {
    id: string;
    idBigInt: bigint;
    slug: string;
    authorId: string;
    title: string;
    excerpt: string;
    coverImage: string;
    category: string;
    tags: string[];
    status: BlogStatus;
    content: BlogContentDocument;
    createdAt: number;
    updatedAt: number;
    publishedAt: number;
    readingTimeMinutes: number;
}

export interface BlogCommentView {
    id: string;
    idBigInt: bigint;
    postId: string;
    postIdBigInt: bigint;
    parentCommentId: string;
    parentCommentIdBigInt: bigint;
    authorId: string;
    bodyMd: string;
    referencedPostIds: string[];
    isEdited: boolean;
    createdAt: number;
    updatedAt: number;
}

export interface BlogCommentNode {
    comment: BlogCommentView;
    replies: BlogCommentNode[];
}

export const BLOG_PERMISSIONS = {
    SYSTEM_MANAGE_PERMISSIONS: 'system_manage_permissions',
    BLOG_WRITE_POST: 'blog_write_post',
    BLOG_EDIT_ANY_POST: 'blog_edit_any_post',
    BLOG_DELETE_ANY_POST: 'blog_delete_any_post',
    BLOG_MANAGE_EDITORS: 'blog_manage_editors',
    BLOG_DELETE_COMMENTS: 'blog_delete_comments',
} as const;

export type BlogPermissionKey = (typeof BLOG_PERMISSIONS)[keyof typeof BLOG_PERMISSIONS] | string;

export function parseBlogContent(rawJson: string): BlogContentDocument {
    try {
        const parsed = JSON.parse(rawJson) as { version?: unknown; blocks?: unknown };
        if (parsed && Array.isArray(parsed.blocks)) {
            const validBlocks = parsed.blocks.filter(
                (b): b is BlogParagraphBlock =>
                    Boolean(b && typeof b === 'object' && typeof (b as any).id === 'string' && typeof (b as any).type === 'string')
            );
            return { version: 1, blocks: validBlocks };
        }
    } catch {
        // Fallback a párrafo plano si el JSON viene malformado
    }
    return {
        version: 1,
        blocks: rawJson?.trim() ? [{ id: 'p-1', type: 'paragraph', md: rawJson }] : [],
    };
}

export function serializeBlogContent(doc: BlogContentDocument): string {
    return JSON.stringify({
        version: 1,
        blocks: doc.blocks,
    });
}

export function parseStringArrayJson(rawJson: string): string[] {
    try {
        const parsed = JSON.parse(rawJson);
        if (Array.isArray(parsed)) {
            return parsed.map((v) => String(v).trim()).filter(Boolean);
        }
    } catch {
        /* ignore */
    }
    return [];
}

export function parseSocialsJson(rawJson: string): SocialLink[] {
    try {
        const parsed = JSON.parse(rawJson);
        if (Array.isArray(parsed)) {
            return parsed
                .filter((item): item is { platform?: unknown; url?: unknown } => Boolean(item && typeof item === 'object' && item.url))
                .map((item) => ({
                    platform: String(item.platform || 'Web'),
                    url: String(item.url),
                }));
        }
    } catch {
        /* ignore */
    }
    return [];
}

export function parseMetadataJson(rawJson: string): Record<string, unknown> {
    try {
        const parsed = JSON.parse(rawJson);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            return parsed as Record<string, unknown>;
        }
    } catch {
        /* ignore */
    }
    return {};
}

export function estimateBlogReadingTime(doc: BlogContentDocument): number {
    let words = 0;
    for (const block of doc.blocks) {
        let text = '';
        if ('md' in block && typeof block.md === 'string') text = block.md;
        else if (block.type === 'list') text = block.items.join(' ');
        else if (block.type === 'code') text = block.code;
        else if (block.type === 'image') text = `${block.alt} ${block.caption ?? ''}`;
        if (text) {
            words += text.trim().split(/\s+/).filter(Boolean).length;
        }
    }
    return Math.max(1, Math.ceil(words / 200));
}

export function microsToMs(micros: bigint | number | undefined): number {
    if (!micros) return 0;
    if (typeof micros === 'bigint') return Number(micros / 1000n);
    return Math.floor(micros / 1000);
}

export function formatBlogDate(ms: number): string {
    if (!ms) return 'Sin fecha';
    try {
        return new Date(ms).toLocaleDateString('es-VE', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
        });
    } catch {
        return 'Sin fecha';
    }
}

export function slugifyBlogTitle(input: string): string {
    return input
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 120);
}

export function shortIdentity(hex: string): string {
    if (!hex) return 'Anónimo';
    if (hex.length <= 12) return hex;
    return `${hex.slice(0, 6)}…${hex.slice(-4)}`;
}
