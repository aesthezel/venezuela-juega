import { h } from 'preact';
import { memo } from 'preact/compat';
import { useCallback, useMemo, useState } from 'preact/hooks';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faCommentDots,
    faReply,
    faTrash,
    faPen,
    faLink,
    faPaperPlane,
    faXmark,
} from '@fortawesome/free-solid-svg-icons';
import { renderRichText } from '@/common/markdown';
import type { RenderRichTextOptions } from '@/common/markdown';
import {
    BlogCommentNode,
    BlogPostView,
    PublicProfileView,
    formatBlogDate,
    shortIdentity,
} from '../types';
import { resolveBlogPostLink } from './BlogPostLinkChip';
import { BLOG_SELECT_COMPACT_CLASS, BLOG_TEXTAREA_CLASS } from '../utils/formStyles';

interface BlogCommentsSectionProps {
    post: BlogPostView;
    commentTree: BlogCommentNode[];
    totalComments: number;
    isLoading: boolean;
    identity: string | null;
    canModerateComments: boolean;
    profilesById: Record<string, PublicProfileView>;
    postsById: Record<string, BlogPostView>;
    postsBySlug: Record<string, BlogPostView>;
    allPosts: BlogPostView[];
    onCreateComment: (bodyMd: string, parentCommentId?: bigint) => Promise<void>;
    onUpdateComment: (commentId: bigint, bodyMd: string) => Promise<void>;
    onDeleteComment: (commentId: bigint) => Promise<void>;
}

interface CommentItemProps {
    node: BlogCommentNode;
    depth: number;
    postAuthorId: string;
    identity: string | null;
    canModerateComments: boolean;
    profilesById: Record<string, PublicProfileView>;
    richOpts: RenderRichTextOptions;
    allPosts: BlogPostView[];
    onReply: (bodyMd: string, parentCommentId: bigint) => Promise<void>;
    onUpdate: (commentId: bigint, bodyMd: string) => Promise<void>;
    onDelete: (commentId: bigint) => Promise<void>;
}

const CommentItem = memo(
    ({
        node,
        depth,
        postAuthorId,
        identity,
        canModerateComments,
        profilesById,
        richOpts,
        allPosts,
        onReply,
        onUpdate,
        onDelete,
    }: CommentItemProps) => {
        const { comment, replies } = node;
        const [isReplying, setIsReplying] = useState(false);
        const [replyText, setReplyText] = useState('');
        const [isEditing, setIsEditing] = useState(false);
        const [editText, setEditText] = useState(comment.bodyMd);
        const [busy, setBusy] = useState(false);
        const [err, setErr] = useState<string | null>(null);

        const authorProfile = profilesById[comment.authorId];
        const authorName = authorProfile?.displayName || shortIdentity(comment.authorId);
        const isAuthor = Boolean(identity && identity === comment.authorId);
        const canDelete = isAuthor || Boolean(identity && identity === postAuthorId) || canModerateComments;

        const handleReplySubmit = async (e: Event) => {
            e.preventDefault();
            if (!replyText.trim() || busy) return;
            setBusy(true);
            setErr(null);
            try {
                await onReply(replyText.trim(), comment.idBigInt);
                setReplyText('');
                setIsReplying(false);
            } catch (error) {
                setErr(error instanceof Error ? error.message : String(error));
            } finally {
                setBusy(false);
            }
        };

        const handleEditSubmit = async (e: Event) => {
            e.preventDefault();
            if (!editText.trim() || busy) return;
            setBusy(true);
            setErr(null);
            try {
                await onUpdate(comment.idBigInt, editText.trim());
                setIsEditing(false);
            } catch (error) {
                setErr(error instanceof Error ? error.message : String(error));
            } finally {
                setBusy(false);
            }
        };

        const handleDelete = async () => {
            if (busy) return;
            setBusy(true);
            setErr(null);
            try {
                await onDelete(comment.idBigInt);
            } catch (error) {
                setErr(error instanceof Error ? error.message : String(error));
                setBusy(false);
            }
        };

        return (
            <div className={`${depth > 0 ? 'ml-4 sm:ml-8 pl-4 border-l-2 border-surface-700/70' : ''} space-y-3`}>
                <div className="rounded-2xl border border-surface-700/80 bg-base-200/40 p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                            {authorProfile?.avatarUrl ? (
                                <img
                                    src={authorProfile.avatarUrl}
                                    alt={authorName}
                                    className="w-6 h-6 rounded-full object-cover border border-surface-700"
                                />
                            ) : (
                                <span className="w-6 h-6 rounded-full bg-accent-indigo/20 border border-accent-indigo/40 text-accent-indigo text-[10px] font-black flex items-center justify-center">
                                    {authorName.slice(0, 1).toUpperCase()}
                                </span>
                            )}
                            <span className="font-bold text-white truncate">{authorName}</span>
                            {comment.authorId === postAuthorId && (
                                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-accent-teal/15 text-accent-teal border border-accent-teal/30">
                                    Autor
                                </span>
                            )}
                            <span className="text-base-content/40">
                                {formatBlogDate(comment.createdAt)}
                                {comment.isEdited ? ' · editado' : ''}
                            </span>
                        </div>

                        <div className="flex items-center gap-1.5 flex-shrink-0">
                            {identity && depth < 2 && (
                                <button
                                    type="button"
                                    onClick={() => setIsReplying((v) => !v)}
                                    className="btn btn-ghost btn-xs text-base-content/60 hover:text-white gap-1"
                                    title="Responder"
                                >
                                    <FontAwesomeIcon icon={faReply} className="text-[10px]" />
                                    <span className="hidden sm:inline">Responder</span>
                                </button>
                            )}
                            {isAuthor && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setEditText(comment.bodyMd);
                                        setIsEditing((v) => !v);
                                    }}
                                    className="btn btn-ghost btn-xs text-base-content/60 hover:text-white"
                                    title="Editar comentario"
                                >
                                    <FontAwesomeIcon icon={faPen} className="text-[10px]" />
                                </button>
                            )}
                            {canDelete && (
                                <button
                                    type="button"
                                    onClick={handleDelete}
                                    disabled={busy}
                                    className="btn btn-ghost btn-xs text-rose-400/70 hover:text-rose-400"
                                    title="Eliminar comentario"
                                >
                                    <FontAwesomeIcon icon={faTrash} className="text-[10px]" />
                                </button>
                            )}
                        </div>
                    </div>

                    {isEditing ? (
                        <form onSubmit={handleEditSubmit} className="space-y-2.5">
                            <textarea
                                value={editText}
                                onInput={(e) => setEditText((e.target as HTMLTextAreaElement).value)}
                                rows={3}
                                aria-label="Editar comentario"
                                className={BLOG_TEXTAREA_CLASS}
                            />
                            <div className="flex justify-end gap-2">
                                <button
                                    type="button"
                                    onClick={() => setIsEditing(false)}
                                    className="h-8 px-3 rounded-lg border border-surface-700 bg-base-300/40 text-xs font-bold text-base-content/75 hover:text-white transition-colors cursor-pointer"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    disabled={busy || !editText.trim()}
                                    className="h-8 px-3.5 rounded-lg bg-accent-teal text-surface-950 text-xs font-black hover:brightness-110 disabled:opacity-40 transition-all cursor-pointer"
                                >
                                    Guardar
                                </button>
                            </div>
                        </form>
                    ) : (
                        <div className="text-sm text-base-content/85 leading-relaxed whitespace-pre-line">
                            {renderRichText(comment.bodyMd, richOpts)}
                        </div>
                    )}

                    {err && <p role="alert" className="text-xs text-rose-400 font-medium">{err}</p>}

                    {isReplying && (
                        <form onSubmit={handleReplySubmit} className="pt-3 space-y-2.5 border-t border-surface-700/60">
                            <textarea
                                value={replyText}
                                onInput={(e) => setReplyText((e.target as HTMLTextAreaElement).value)}
                                rows={2}
                                aria-label="Responder al comentario"
                                placeholder="Escribe tu respuesta en Markdown... Puedes enlazar artículos con [[post:ID|Título]]"
                                className={BLOG_TEXTAREA_CLASS}
                            />
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                                <select
                                    aria-label="Citar otro artículo en la respuesta"
                                    className={`${BLOG_SELECT_COMPACT_CLASS} h-9 font-medium w-full sm:w-auto sm:max-w-[240px]`}
                                    value=""
                                    onChange={(e) => {
                                        const val = (e.target as HTMLSelectElement).value;
                                        if (!val) return;
                                        const found = allPosts.find((p) => p.id === val);
                                        if (found) {
                                            setReplyText((prev) => `${prev}${prev ? ' ' : ''}[[post:${found.id}|${found.title}]]`);
                                        }
                                        (e.target as HTMLSelectElement).value = '';
                                    }}
                                >
                                    <option value="">+ Citar otro artículo...</option>
                                    {allPosts.map((p) => (
                                        <option key={p.id} value={p.id}>
                                            {p.title}
                                        </option>
                                    ))}
                                </select>
                                <div className="flex items-center justify-end gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setIsReplying(false)}
                                        aria-label="Cancelar respuesta"
                                        className="h-9 w-9 inline-flex items-center justify-center rounded-xl border border-surface-700 bg-base-300/40 text-base-content/70 hover:text-white transition-colors cursor-pointer"
                                    >
                                        <FontAwesomeIcon icon={faXmark} aria-hidden="true" />
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={busy || !replyText.trim()}
                                        className="h-9 px-3.5 inline-flex items-center gap-1.5 rounded-xl bg-accent-teal text-surface-950 text-xs font-black hover:brightness-110 disabled:opacity-40 transition-all cursor-pointer"
                                    >
                                        <FontAwesomeIcon icon={faPaperPlane} className="text-[10px]" aria-hidden="true" />
                                        Responder
                                    </button>
                                </div>
                            </div>
                        </form>
                    )}
                </div>

                {replies.length > 0 && (
                    <div className="space-y-3">
                        {replies.map((child) => (
                            <CommentItem
                                key={child.comment.id}
                                node={child}
                                depth={depth + 1}
                                postAuthorId={postAuthorId}
                                identity={identity}
                                canModerateComments={canModerateComments}
                                profilesById={profilesById}
                                richOpts={richOpts}
                                allPosts={allPosts}
                                onReply={onReply}
                                onUpdate={onUpdate}
                                onDelete={onDelete}
                            />
                        ))}
                    </div>
                )}
            </div>
        );
    }
);

const BlogCommentsSection = ({
    post,
    commentTree,
    totalComments,
    isLoading,
    identity,
    canModerateComments,
    profilesById,
    postsById,
    postsBySlug,
    allPosts,
    onCreateComment,
    onUpdateComment,
    onDeleteComment,
}: BlogCommentsSectionProps) => {
    const [newBody, setNewBody] = useState('');
    const [showPreview, setShowPreview] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const richOpts = useMemo<RenderRichTextOptions>(
        () => ({
            resolvePostLink: (ref, label, key) =>
                resolveBlogPostLink(ref, label, key, postsById, postsBySlug),
        }),
        [postsById, postsBySlug]
    );

    const handleSubmit = useCallback(
        async (e: Event) => {
            e.preventDefault();
            if (!newBody.trim() || submitting) return;
            setSubmitting(true);
            setError(null);
            try {
                await onCreateComment(newBody.trim(), 0n);
                setNewBody('');
                setShowPreview(false);
            } catch (err) {
                setError(err instanceof Error ? err.message : String(err));
            } finally {
                setSubmitting(false);
            }
        },
        [newBody, submitting, onCreateComment]
    );

    return (
        <section className="mt-14 pt-10 border-t border-surface-700/70 space-y-6">
            <div className="flex items-center justify-between">
                <h2 className="text-2xl font-black text-white flex items-center gap-3">
                    <FontAwesomeIcon icon={faCommentDots} className="text-accent-teal" />
                    <span>Comentarios</span>
                    <span className="text-sm font-bold px-2.5 py-0.5 rounded-full bg-base-300 text-base-content/70">
                        {totalComments}
                    </span>
                </h2>
            </div>

            <form
                onSubmit={handleSubmit}
                className="rounded-2xl border border-surface-700 bg-base-200/70 p-4 sm:p-5 space-y-3.5 shadow-lg"
            >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-base-content/55">
                    <span>Markdown soportado: **negrita**, *cursiva*, `código`, y enlaces `[[post:ID]]`</span>
                    <div className="inline-flex items-center rounded-lg border border-surface-700 bg-base-100/70 p-0.5">
                        <button
                            type="button"
                            onClick={() => setShowPreview(false)}
                            className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                                !showPreview ? 'bg-accent-teal text-surface-950' : 'text-base-content/70 hover:text-white'
                            }`}
                        >
                            Editar
                        </button>
                        <button
                            type="button"
                            onClick={() => setShowPreview(true)}
                            className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                                showPreview ? 'bg-accent-teal text-surface-950' : 'text-base-content/70 hover:text-white'
                            }`}
                        >
                            Vista previa
                        </button>
                    </div>
                </div>

                {showPreview ? (
                    <div className="min-h-[96px] rounded-xl border border-surface-700 bg-base-100/70 p-3.5 text-sm text-base-content/85 whitespace-pre-line">
                        {newBody.trim() ? renderRichText(newBody, richOpts) : (
                            <span className="text-base-content/40 italic">Nada para previsualizar...</span>
                        )}
                    </div>
                ) : (
                    <textarea
                        value={newBody}
                        onInput={(e) => setNewBody((e.target as HTMLTextAreaElement).value)}
                        rows={3}
                        aria-label="Escribe un comentario"
                        placeholder={
                            identity
                                ? 'Comparte tu opinión o enlaza otro artículo con [[post:ID|Título]]...'
                                : 'Conectando con SpacetimeDB...'
                        }
                        disabled={!identity}
                        className={`${BLOG_TEXTAREA_CLASS} min-h-[96px]`}
                    />
                )}

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs text-base-content/60 min-w-0">
                        <FontAwesomeIcon icon={faLink} className="text-accent-indigo flex-shrink-0" aria-hidden="true" />
                        <select
                            aria-label="Insertar enlace a otro artículo"
                            className={`${BLOG_SELECT_COMPACT_CLASS} h-9 font-medium w-full sm:w-auto sm:max-w-[260px]`}
                            value=""
                            disabled={!identity}
                            onChange={(e) => {
                                const val = (e.target as HTMLSelectElement).value;
                                if (!val) return;
                                const found = allPosts.find((p) => p.id === val);
                                if (found) {
                                    setNewBody((prev) => `${prev}${prev ? ' ' : ''}[[post:${found.id}|${found.title}]]`);
                                }
                                (e.target as HTMLSelectElement).value = '';
                            }}
                        >
                            <option value="">Insertar enlace a otro artículo...</option>
                            {allPosts
                                .filter((p) => p.id !== post.id)
                                .map((p) => (
                                    <option key={p.id} value={p.id}>
                                        #{p.id} — {p.title}
                                    </option>
                                ))}
                        </select>
                    </div>

                    <button
                        type="submit"
                        disabled={!identity || submitting || !newBody.trim()}
                        className="btn btn-primary h-10 min-h-10 px-5 rounded-xl font-bold text-xs gap-2 w-full sm:w-auto"
                    >
                        <FontAwesomeIcon icon={faPaperPlane} className="text-xs" aria-hidden="true" />
                        {submitting ? 'Publicando...' : 'Comentar'}
                    </button>
                </div>

                {error && <p role="alert" className="text-xs text-rose-400 font-medium">{error}</p>}
            </form>

            {isLoading ? (
                <div className="py-8 text-center text-sm text-base-content/50">Cargando comentarios...</div>
            ) : commentTree.length === 0 ? (
                <div className="py-10 text-center rounded-2xl border border-dashed border-surface-700 text-sm text-base-content/50">
                    Aún no hay comentarios. ¡Sé el primero en iniciar la conversación!
                </div>
            ) : (
                <div className="space-y-4">
                    {commentTree.map((node) => (
                        <CommentItem
                            key={node.comment.id}
                            node={node}
                            depth={0}
                            postAuthorId={post.authorId}
                            identity={identity}
                            canModerateComments={canModerateComments}
                            profilesById={profilesById}
                            richOpts={richOpts}
                            allPosts={allPosts}
                            onReply={onCreateComment}
                            onUpdate={onUpdateComment}
                            onDelete={onDeleteComment}
                        />
                    ))}
                </div>
            )}
        </section>
    );
};

export default BlogCommentsSection;
