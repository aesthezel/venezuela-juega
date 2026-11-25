import { h } from 'preact';
import { useCallback, useEffect, useMemo, useState } from 'preact/hooks';
import { RoutableProps, route } from 'preact-router';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faHeart,
    faBookmark,
    faEye,
    faClock,
    faPen,
    faTrash,
    faUsers,
} from '@fortawesome/free-solid-svg-icons';
import { PageLayout } from '@/components';
import {
    BLOG_PERMISSIONS,
    BlogCommentsSection,
    BlogContentRenderer,
    formatBlogDate,
    getBlogCategoryMeta,
    shortIdentity,
    useBlogFeed,
    useBlogPostDetails,
} from '@/features/blog';

interface BlogDetailPageProps extends RoutableProps {
    blogSlug?: string;
}

const BlogDetailPage = ({ blogSlug }: BlogDetailPageProps) => {
    const {
        posts,
        postsById,
        postsBySlug,
        statsByPostId,
        profilesById,
        myActivityByPostId,
        identity,
        isLoading,
        can,
        toggleLike,
        toggleSave,
        deletePost,
    } = useBlogFeed();

    const post = useMemo(() => {
        if (!blogSlug) return undefined;
        return postsBySlug[blogSlug] ?? postsById[blogSlug];
    }, [blogSlug, postsBySlug, postsById]);

    const {
        commentTree,
        editors,
        isLoadingDetails,
        createComment,
        updateComment,
        deleteComment,
    } = useBlogPostDetails(post ? post.idBigInt : null);

    const [deleting, setDeleting] = useState(false);
    const [actionError, setActionError] = useState<string | null>(null);

    useEffect(() => {
        if (!post) return;
        document.title = `${post.title} | Blog — Venezuela Juega`;
    }, [post]);

    const isAuthor = Boolean(identity && post && identity === post.authorId);
    const isAssignedEditor = useMemo(
        () => Boolean(identity && editors.some((e) => e.editorId === identity)),
        [identity, editors]
    );
    const canEdit = isAuthor || isAssignedEditor || can(BLOG_PERMISSIONS.BLOG_EDIT_ANY_POST);
    const canDelete = isAuthor || can(BLOG_PERMISSIONS.BLOG_DELETE_ANY_POST);
    const canModerateComments = can(BLOG_PERMISSIONS.BLOG_DELETE_COMMENTS);

    const handleDeletePost = useCallback(async () => {
        if (!post || deleting) return;
        if (!window.confirm(`¿Eliminar "${post.title}"? También se borrarán en cascada todos sus comentarios.`)) {
            return;
        }
        setDeleting(true);
        setActionError(null);
        try {
            await deletePost(post.idBigInt);
            route('/blog');
        } catch (err) {
            setActionError(err instanceof Error ? err.message : String(err));
            setDeleting(false);
        }
    }, [post, deleting, deletePost]);

    if (isLoading && !post) {
        return (
            <PageLayout backButton>
                <div className="max-w-4xl mx-auto py-16 space-y-6 animate-pulse">
                    <div className="h-10 w-3/4 rounded-2xl bg-base-200/60" />
                    <div className="h-72 rounded-3xl bg-base-200/50" />
                    <div className="h-40 rounded-2xl bg-base-200/40" />
                </div>
            </PageLayout>
        );
    }

    if (!post) {
        return (
            <PageLayout backButton>
                <div className="max-w-xl mx-auto py-24 text-center space-y-5">
                    <span className="text-6xl" aria-hidden="true">📰</span>
                    <h1 className="text-3xl font-black text-white">Artículo no encontrado</h1>
                    <p className="text-base-content/60 text-sm">
                        El artículo <code className="text-accent-teal">{blogSlug}</code> no existe o fue eliminado.
                    </p>
                    <button type="button" onClick={() => route('/blog')} className="btn btn-primary rounded-2xl font-bold">
                        Volver al Blog
                    </button>
                </div>
            </PageLayout>
        );
    }

    const cat = getBlogCategoryMeta(post.category);
    const stats = statsByPostId[post.id];
    const myActivity = myActivityByPostId[post.id];
    const authorProfile = profilesById[post.authorId];
    const authorName = authorProfile?.displayName || shortIdentity(post.authorId);

    return (
        <PageLayout backButton>
            <article className="max-w-4xl mx-auto pb-12">
                {/* Cabecera */}
                <header className="space-y-6 mb-10">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2">
                            <span
                                className="text-xs font-black px-3 py-1 rounded-full border"
                                style={{
                                    color: cat.color,
                                    background: `${cat.color}1a`,
                                    borderColor: `${cat.color}55`,
                                }}
                            >
                                <span aria-hidden="true" className="mr-1">{cat.icon}</span>
                                {cat.label}
                            </span>
                            {post.status !== 'published' && (
                                <span className="badge badge-warning badge-sm font-bold uppercase">
                                    {post.status}
                                </span>
                            )}
                            <span className="text-xs text-base-content/50 flex items-center gap-1.5 ml-1">
                                <FontAwesomeIcon icon={faClock} className="text-[10px]" />
                                {post.readingTimeMinutes} min · {formatBlogDate(post.publishedAt || post.createdAt)}
                            </span>
                        </div>

                        {(canEdit || canDelete) && (
                            <div className="flex items-center gap-2">
                                {canEdit && (
                                    <button
                                        type="button"
                                        onClick={() => route(`/blog/edit/${post.slug}`)}
                                        className="btn btn-outline border-surface-700 btn-xs rounded-xl gap-1.5"
                                    >
                                        <FontAwesomeIcon icon={faPen} className="text-[10px]" />
                                        Editar
                                    </button>
                                )}
                                {canDelete && (
                                    <button
                                        type="button"
                                        onClick={handleDeletePost}
                                        disabled={deleting}
                                        className="btn btn-outline btn-error btn-xs rounded-xl gap-1.5"
                                    >
                                        <FontAwesomeIcon icon={faTrash} className="text-[10px]" />
                                        {deleting ? 'Eliminando...' : 'Eliminar'}
                                    </button>
                                )}
                            </div>
                        )}
                    </div>

                    <h1 className="text-3xl sm:text-5xl font-black text-white leading-[1.15]">
                        {post.title}
                    </h1>

                    {post.excerpt && (
                        <p className="text-lg text-base-content/70 leading-relaxed">{post.excerpt}</p>
                    )}

                    {/* Autor, editores y barra de acciones */}
                    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-surface-700 bg-base-200/50 p-4">
                        <div className="flex items-center gap-3 min-w-0">
                            {authorProfile?.avatarUrl ? (
                                <img
                                    src={authorProfile.avatarUrl}
                                    alt={authorName}
                                    className="w-10 h-10 rounded-full object-cover border border-surface-700"
                                />
                            ) : (
                                <span className="w-10 h-10 rounded-full bg-accent-teal/20 border border-accent-teal/40 text-accent-teal font-black flex items-center justify-center">
                                    {authorName.slice(0, 1).toUpperCase()}
                                </span>
                            )}
                            <div className="min-w-0">
                                <p className="font-bold text-white truncate">{authorName}</p>
                                <p className="text-xs text-base-content/50 truncate">
                                    {authorProfile?.roleLabel || 'Autor'}
                                    {editors.length > 0 ? ` · +${editors.length} editor${editors.length === 1 ? '' : 'es'}` : ''}
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => toggleLike(post.idBigInt).catch(() => {})}
                                aria-pressed={Boolean(myActivity?.hasLiked)}
                                className={`btn btn-sm rounded-xl gap-2 ${
                                    myActivity?.hasLiked
                                        ? 'bg-rose-500/20 border-rose-500/50 text-rose-400'
                                        : 'btn-neutral'
                                }`}
                            >
                                <FontAwesomeIcon icon={faHeart} />
                                <span>{stats?.totalLikes ?? 0}</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => toggleSave(post.idBigInt).catch(() => {})}
                                aria-pressed={Boolean(myActivity?.isSaved)}
                                className={`btn btn-sm rounded-xl gap-2 ${
                                    myActivity?.isSaved
                                        ? 'bg-amber-500/20 border-amber-500/50 text-amber-400'
                                        : 'btn-neutral'
                                }`}
                            >
                                <FontAwesomeIcon icon={faBookmark} />
                                <span>{stats?.totalSaves ?? 0}</span>
                            </button>

                            <span className="inline-flex items-center gap-1.5 text-xs text-base-content/50 px-2">
                                <FontAwesomeIcon icon={faEye} />
                                {stats?.totalViews ?? 0}
                            </span>
                        </div>
                    </div>

                    {post.coverImage && (
                        <div className="rounded-3xl overflow-hidden border border-surface-700 shadow-2xl">
                            <img
                                src={post.coverImage}
                                alt={post.title}
                                className="w-full max-h-[460px] object-cover"
                            />
                        </div>
                    )}
                </header>

                {actionError && (
                    <div className="alert alert-error rounded-2xl mb-6 text-sm">
                        <span>{actionError}</span>
                    </div>
                )}

                {/* Cuerpo en bloques JSON + Markdown enriquecido */}
                <BlogContentRenderer
                    document={post.content}
                    accentColor={cat.color}
                    postsById={postsById}
                    postsBySlug={postsBySlug}
                />

                {/* Tags & Editores */}
                {(post.tags.length > 0 || editors.length > 0) && (
                    <footer className="mt-10 pt-6 border-t border-surface-700/60 flex flex-wrap items-center justify-between gap-4">
                        <div className="flex flex-wrap gap-2">
                            {post.tags.map((tag) => (
                                <span
                                    key={tag}
                                    className="text-xs font-semibold px-3 py-1 rounded-full border border-surface-700 text-base-content/60"
                                >
                                    #{tag}
                                </span>
                            ))}
                        </div>

                        {editors.length > 0 && (
                            <div className="flex items-center gap-2 text-xs text-base-content/60">
                                <FontAwesomeIcon icon={faUsers} className="text-accent-teal" />
                                <span>Editores:</span>
                                {editors.map((ed) => (
                                    <span key={ed.id} className="badge badge-outline badge-xs">
                                        {profilesById[ed.editorId]?.displayName || shortIdentity(ed.editorId)}
                                    </span>
                                ))}
                            </div>
                        )}
                    </footer>
                )}

                {/* Comentarios escalables (suscripción scoped por post.id) */}
                <BlogCommentsSection
                    post={post}
                    commentTree={commentTree}
                    totalComments={stats?.totalComments ?? 0}
                    isLoading={isLoadingDetails}
                    identity={identity}
                    canModerateComments={canModerateComments}
                    profilesById={profilesById}
                    postsById={postsById}
                    postsBySlug={postsBySlug}
                    allPosts={posts}
                    onCreateComment={createComment}
                    onUpdateComment={updateComment}
                    onDeleteComment={deleteComment}
                />
            </article>
        </PageLayout>
    );
};

export default BlogDetailPage;
