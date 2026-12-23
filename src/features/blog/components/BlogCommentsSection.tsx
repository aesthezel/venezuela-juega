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
import { useToast, formatFormErrorMessage } from '@/common/components/ui/Toast';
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
        const toast = useToast();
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
                toast.success('Respuesta publicada.', { title: 'Comentario enviado' });
            } catch (error) {
                const cleanErr = formatFormErrorMessage(error, 'No se pudo publicar la respuesta.');
                setErr(cleanErr);
                toast.error(cleanErr, { title: 'Error al responder' });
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
                toast.success('Comentario actualizado.', { title: 'Cambios guardados' });
            } catch (error) {
                const cleanErr = formatFormErrorMessage(error, 'No se pudo editar el comentario.');
                setErr(cleanErr);
                toast.error(cleanErr, { title: 'Error al editar' });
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
                toast.info('Comentario eliminado.', { title: 'Eliminado' });
            } catch (error) {
                const cleanErr = formatFormErrorMessage(error, 'No se pudo eliminar el comentario.');
                setErr(cleanErr);
                toast.error(cleanErr, { title: 'Error al eliminar' });
                setBusy(false);
            }
        };

        return (
            <div className={`${depth > 0 ? 'ml-4 sm:ml-8 pl-4 border-l-2 border-vj-border' : ''} space-y-3`}>
                <div className="rounded-vj border border-vj-border bg-vj-surface p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                            {authorProfile?.avatarUrl ? (
                                <img
                                    src={authorProfile.avatarUrl}
                                    alt={authorName}
                                    className="w-6 h-6 rounded-full object-cover border border-vj-border"
                                />
                            ) : (
                                <span className="w-6 h-6 rounded-full bg-vj-cyan/15 border border-vj-cyan/40 text-vj-cyan text-xs font-semibold flex items-center justify-center">
                                    {authorName.slice(0, 1).toUpperCase()}
                                </span>
                            )}
                            <span className="font-bold text-vj-text truncate">{authorName}</span>
                            {comment.authorId === postAuthorId && (
                                <span className="text-xs font-semibold uppercase px-2 py-0.5 rounded-vj-sm bg-vj-cyan/15 text-vj-cyan border border-vj-cyan/40">
                                    Autor
                                </span>
                            )}
                            <span className="text-vj-muted">
                                {formatBlogDate(comment.createdAt)}
                                {comment.isEdited ? ' · editado' : ''}
                            </span>
                        </div>

                        <div className="flex items-center gap-1.5 flex-shrink-0">
                            {identity && depth < 2 && (
                                <button
                                    type="button"
                                    onClick={() => setIsReplying((v) => !v)}
                                    className="min-h-[32px] vj-hit-44 px-2.5 rounded-vj-sm inline-flex items-center gap-1.5 text-xs font-bold text-vj-muted hover:text-vj-text transition-colors cursor-pointer"
                                    title="Responder"
                                    aria-label="Responder al comentario"
                                >
                                    <FontAwesomeIcon icon={faReply} className="text-xs" aria-hidden="true" />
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
                                    className="min-h-[32px] min-w-[32px] vj-hit-44 rounded-vj-sm inline-flex items-center justify-center text-xs text-vj-muted hover:text-vj-text transition-colors cursor-pointer"
                                    title="Editar comentario"
                                    aria-label="Editar comentario"
                                >
                                    <FontAwesomeIcon icon={faPen} className="text-xs" aria-hidden="true" />
                                </button>
                            )}
                            {canDelete && (
                                <button
                                    type="button"
                                    onClick={handleDelete}
                                    disabled={busy}
                                    className="min-h-[32px] min-w-[32px] vj-hit-44 rounded-vj-sm inline-flex items-center justify-center text-xs text-vj-red hover:bg-vj-red/15 transition-colors cursor-pointer"
                                    title="Eliminar comentario"
                                    aria-label="Eliminar comentario"
                                >
                                    <FontAwesomeIcon icon={faTrash} className="text-xs" aria-hidden="true" />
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
                                    className="min-h-[36px] vj-hit-44 px-3 rounded-vj-sm border border-vj-border bg-vj-surface-2 text-xs font-bold text-vj-text-soft hover:text-vj-text transition-colors cursor-pointer"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    disabled={busy || !editText.trim()}
                                    className="min-h-[36px] vj-hit-44 px-3.5 rounded-vj-sm bg-vj-yellow text-vj-ink text-xs font-semibold hover:brightness-110 disabled:opacity-45 transition-colors cursor-pointer"
                                >
                                    Guardar
                                </button>
                            </div>
                        </form>
                    ) : (
                        <div className="vj-prose whitespace-pre-line">
                            {renderRichText(comment.bodyMd, richOpts)}
                        </div>
                    )}

                    {err && <p role="alert" className="text-xs text-vj-red font-medium">{err}</p>}

                    {isReplying && (
                        <form onSubmit={handleReplySubmit} className="pt-3 space-y-2.5 border-t border-vj-border/70">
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
                                    className={`${BLOG_SELECT_COMPACT_CLASS} font-medium w-full sm:w-auto sm:max-w-[240px]`}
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
                                        className="min-h-[40px] min-w-[40px] vj-hit-44 inline-flex items-center justify-center rounded-vj-sm border border-vj-border bg-vj-surface-2 text-vj-text-soft hover:text-vj-text transition-colors cursor-pointer"
                                    >
                                        <FontAwesomeIcon icon={faXmark} aria-hidden="true" />
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={busy || !replyText.trim()}
                                        className="min-h-[40px] vj-hit-44 px-3.5 inline-flex items-center gap-1.5 rounded-vj-sm bg-vj-yellow text-vj-ink text-xs font-semibold hover:brightness-110 disabled:opacity-45 transition-colors cursor-pointer"
                                    >
                                        <FontAwesomeIcon icon={faPaperPlane} className="text-xs" aria-hidden="true" />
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
    const toast = useToast();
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
                toast.success('Tu comentario fue publicado.', { title: 'Comentario enviado' });
            } catch (err) {
                const cleanErr = formatFormErrorMessage(err, 'No se pudo publicar tu comentario.');
                setError(cleanErr);
                toast.error(cleanErr, { title: 'Error al comentar' });
            } finally {
                setSubmitting(false);
            }
        },
        [newBody, submitting, onCreateComment, toast]
    );

    return (
        <section className="mt-14 pt-10 border-t border-vj-border space-y-6">
            <div className="flex items-center justify-between">
                <h2 className="text-[length:var(--vj-text-h2)] font-semibold text-vj-text flex items-center gap-3">
                    <FontAwesomeIcon icon={faCommentDots} className="text-vj-cyan" aria-hidden="true" />
                    <span>Comentarios</span>
                    <span className="text-sm font-bold px-2.5 py-0.5 rounded-vj-sm bg-vj-surface-2 border border-vj-border text-vj-text-soft">
                        {totalComments}
                    </span>
                </h2>
            </div>

            <form
                onSubmit={handleSubmit}
                className="rounded-vj border border-vj-border bg-vj-surface p-4 sm:p-5 space-y-3.5 shadow-lg"
            >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-vj-muted">
                    <span>Markdown soportado: **negrita**, *cursiva*, `código`, y enlaces `[[post:ID]]`</span>
                    <div className="inline-flex items-center gap-1 rounded-vj-sm border border-vj-border bg-vj-bg-deep p-1">
                        <button
                            type="button"
                            onClick={() => setShowPreview(false)}
                            aria-pressed={!showPreview}
                            className={`min-h-[36px] vj-hit-44 px-3 rounded-vj-sm text-xs font-bold transition-colors cursor-pointer ${
                                !showPreview ? 'bg-vj-yellow text-vj-ink' : 'text-vj-text-soft hover:text-vj-text'
                            }`}
                        >
                            Editar
                        </button>
                        <button
                            type="button"
                            onClick={() => setShowPreview(true)}
                            aria-pressed={showPreview}
                            className={`min-h-[36px] vj-hit-44 px-3 rounded-vj-sm text-xs font-bold transition-colors cursor-pointer ${
                                showPreview ? 'bg-vj-yellow text-vj-ink' : 'text-vj-text-soft hover:text-vj-text'
                            }`}
                        >
                            Vista previa
                        </button>
                    </div>
                </div>

                {showPreview ? (
                    <div className="vj-prose min-h-[96px] rounded-vj-sm border border-vj-border bg-vj-bg-deep p-3.5 whitespace-pre-line">
                        {newBody.trim() ? renderRichText(newBody, richOpts) : (
                            <span className="text-vj-muted italic">Nada para previsualizar...</span>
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
                    <div className="flex items-center gap-2 text-xs text-vj-muted min-w-0">
                        <FontAwesomeIcon icon={faLink} className="text-vj-cyan flex-shrink-0" aria-hidden="true" />
                        <select
                            aria-label="Insertar enlace a otro artículo"
                            className={`${BLOG_SELECT_COMPACT_CLASS} font-medium w-full sm:w-auto sm:max-w-[260px]`}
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
                        className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-vj-sm bg-vj-yellow text-vj-ink font-semibold text-xs gap-2 w-full sm:w-auto hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
                    >
                        <FontAwesomeIcon icon={faPaperPlane} className="text-xs" aria-hidden="true" />
                        {submitting ? 'Publicando...' : 'Comentar'}
                    </button>
                </div>

                {error && <p role="alert" className="text-xs text-vj-red font-medium">{error}</p>}
            </form>

            {isLoading ? (
                <div className="py-8 text-center text-sm text-vj-muted">Cargando comentarios...</div>
            ) : commentTree.length === 0 ? (
                <div className="py-10 text-center rounded-vj border border-dashed border-vj-border text-sm text-vj-muted">
                    Aún no hay comentarios. Sé el primero en iniciar la conversación.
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
