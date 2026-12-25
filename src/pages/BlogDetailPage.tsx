import { h } from 'preact';
import { useCallback, useEffect, useMemo, useState } from 'preact/hooks';
import { RoutableProps, route } from 'preact-router';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faHeart,
    faBookmark,
    faEye,
    faClock,
    faCalendarAlt,
    faPen,
    faTrash,
    faUsers,
    faShareNodes,
    faCheck,
    faChevronRight,
    faPenNib,
    faComment,
    faArrowRight,
    faNewspaper,
} from '@fortawesome/free-solid-svg-icons';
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
import { extractBlogToc } from '@/features/blog/components/BlogContentRenderer';
import { DocReadingProgress, DocTableOfContents } from '@/features/docs';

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
    } = useBlogFeed({ summaryOnly: true, fullPostSlug: blogSlug });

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
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        if (!post) return;
        document.title = `${post.title} | Blog — Venezuela Juega`;
    }, [post]);

    const toc = useMemo(() => (post ? extractBlogToc(post.content) : []), [post]);

    const relatedPosts = useMemo(() => {
        if (!post) return [];
        return posts
            .filter((p) => p.id !== post.id && p.status === 'published')
            .sort((a, b) => {
                const aSame = a.category === post.category ? 1 : 0;
                const bSame = b.category === post.category ? 1 : 0;
                if (aSame !== bSame) return bSame - aSame;
                return (b.publishedAt || b.createdAt) - (a.publishedAt || a.createdAt);
            })
            .slice(0, 4);
    }, [posts, post]);

    const isAuthor = Boolean(identity && post && identity === post.authorId);
    const isAssignedEditor = useMemo(
        () => Boolean(identity && editors.some((e) => e.editorId === identity)),
        [identity, editors]
    );
    const canEdit = isAuthor || isAssignedEditor || can(BLOG_PERMISSIONS.BLOG_EDIT_ANY_POST);
    const canDelete = isAuthor || can(BLOG_PERMISSIONS.BLOG_DELETE_ANY_POST);
    const canModerateComments = can(BLOG_PERMISSIONS.BLOG_DELETE_COMMENTS);

    const handleShare = useCallback(async () => {
        try {
            await navigator.clipboard.writeText(window.location.href);
            setCopied(true);
            setTimeout(() => setCopied(false), 2200);
        } catch {
            // Fallback silencioso si el navegador bloquea clipboard
        }
    }, []);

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
            <div className="min-h-screen bg-vj-bg">
                <div className="container mx-auto max-w-screen-xl px-4 sm:px-6 py-16 space-y-6 animate-pulse motion-reduce:animate-none">
                    <div className="h-12 w-2/3 rounded-vj bg-vj-surface" />
                    <div className="h-72 rounded-vj bg-vj-surface" />
                    <div className="grid grid-cols-1 lg:grid-cols-[240px_minmax(0,1fr)_280px] gap-8">
                        <div className="hidden lg:block h-64 rounded-vj bg-vj-surface" />
                        <div className="h-96 rounded-vj bg-vj-surface" />
                        <div className="hidden lg:block h-64 rounded-vj bg-vj-surface" />
                    </div>
                </div>
            </div>
        );
    }

    if (!post) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center bg-vj-bg text-center px-6 gap-4 pt-20">
                <FontAwesomeIcon icon={faNewspaper} className="text-4xl text-vj-muted" aria-hidden="true" />
                <h1 className="text-[length:var(--vj-text-h2)] font-semibold text-vj-text">Artículo no encontrado</h1>
                <p className="text-vj-text-soft text-sm max-w-md">
                    El artículo <code className="font-mono text-vj-text">{blogSlug}</code> no existe o fue eliminado.
                </p>
                <button
                    type="button"
                    onClick={() => route('/blog')}
                    className="inline-flex items-center justify-center min-h-[40px] px-5 rounded-vj-sm bg-vj-yellow text-vj-ink font-semibold text-sm hover:bg-[#f5c61d] transition-colors cursor-pointer"
                >
                    Volver al Blog
                </button>
            </div>
        );
    }

    const cat = getBlogCategoryMeta(post.category);
    const accent = cat.color || '#5CA9E6';
    const stats = statsByPostId[post.id];
    const myActivity = myActivityByPostId[post.id];
    const authorProfile = profilesById[post.authorId];
    const authorName = authorProfile?.displayName || shortIdentity(post.authorId);
    const showToc = toc.length > 0;

    return (
        <div className="relative min-h-screen bg-vj-bg text-vj-text">
            {/* Barra de progreso de lectura (igual a Docs) */}
            <DocReadingProgress accentColor={accent} />

            {/* ─── Hero editorial ─── */}
            <section className="relative overflow-hidden border-b border-vj-hairline bg-vj-surface">
                {post.coverImage && (
                    <>
                        <img
                            src={post.coverImage}
                            alt=""
                            aria-hidden="true"
                            className="absolute inset-0 w-full h-full object-cover opacity-20"
                        />
                        <div className="absolute inset-0 bg-gradient-to-b from-vj-bg/75 via-vj-bg/90 to-vj-bg" />
                    </>
                )}

                <div className="relative container mx-auto max-w-screen-xl px-4 sm:px-6 pt-8 pb-12 lg:pt-12 lg:pb-14">
                    {/* Breadcrumbs + Acciones de autor/editor */}
                    <div className="flex flex-wrap items-center justify-between gap-4">
                        <nav aria-label="Ruta de navegación" className="flex flex-wrap items-center gap-2 text-xs text-vj-muted">
                            <a
                                href="/"
                                onClick={(e) => {
                                    e.preventDefault();
                                    route('/');
                                }}
                                className="hover:text-vj-text transition-colors vj-hit-44 inline-flex items-center"
                            >
                                Inicio
                            </a>
                            <FontAwesomeIcon icon={faChevronRight} className="text-xs text-vj-muted" aria-hidden="true" />
                            <a
                                href="/blog"
                                onClick={(e) => {
                                    e.preventDefault();
                                    route('/blog');
                                }}
                                className="hover:text-vj-text transition-colors vj-hit-44 inline-flex items-center"
                            >
                                Blog
                            </a>
                            <FontAwesomeIcon icon={faChevronRight} className="text-xs text-vj-muted" aria-hidden="true" />
                            <span className="text-vj-text font-semibold truncate max-w-[260px] sm:max-w-md">
                                {post.title}
                            </span>
                        </nav>

                        {(canEdit || canDelete) && (
                            <div className="flex items-center gap-2">
                                {canEdit && (
                                    <button
                                        type="button"
                                        onClick={() => route(`/blog/edit/${post.slug}`)}
                                        className="inline-flex items-center gap-2 min-h-[40px] vj-hit-44 px-3.5 rounded-vj-sm border border-vj-cyan/45 bg-vj-cyan/15 text-vj-cyan text-xs font-bold hover:bg-vj-cyan/25 transition-colors cursor-pointer"
                                    >
                                        <FontAwesomeIcon icon={faPen} className="text-xs" aria-hidden="true" />
                                        <span>Editar artículo</span>
                                    </button>
                                )}
                                {canDelete && (
                                    <button
                                        type="button"
                                        onClick={handleDeletePost}
                                        disabled={deleting}
                                        className="inline-flex items-center gap-2 min-h-[40px] vj-hit-44 px-3.5 rounded-vj-sm border border-vj-red/55 bg-vj-red/15 text-vj-red text-xs font-bold hover:bg-vj-red/25 disabled:opacity-50 transition-colors cursor-pointer"
                                    >
                                        <FontAwesomeIcon icon={faTrash} className="text-xs" aria-hidden="true" />
                                        <span>{deleting ? 'Eliminando...' : 'Eliminar'}</span>
                                    </button>
                                )}
                            </div>
                        )}
                    </div>

                    <div className="mt-7 flex flex-col gap-5 animate-fade-in-up">
                        <div className="flex flex-wrap items-center gap-2.5">
                            <span
                                className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.01em] px-3 py-1.5 rounded-vj-sm border"
                                style={{ color: accent, background: `${accent}18`, borderColor: `${accent}45` }}
                            >
                                <FontAwesomeIcon icon={cat.faIcon} className="text-xs" aria-hidden="true" />
                                {cat.label}
                            </span>
                            {post.status !== 'published' && (
                                <span className="inline-flex items-center text-xs font-semibold tracking-[0.01em] px-3 py-1.5 rounded-vj-sm border border-vj-yellow/50 bg-vj-yellow/15 text-vj-yellow">
                                    {post.status === 'draft' ? 'Borrador' : 'Archivado'}
                                </span>
                            )}
                        </div>

                        <div className="flex items-start gap-4 sm:gap-6">
                            <div
                                className="hidden sm:flex w-16 h-16 lg:w-20 lg:h-20 rounded-vj items-center justify-center text-3xl lg:text-4xl flex-shrink-0 border"
                                style={{
                                    background: `${accent}18`,
                                    borderColor: `${accent}40`,
                                }}
                                aria-hidden="true"
                            >
                                <FontAwesomeIcon icon={cat.faIcon} style={{ color: accent }} />
                            </div>

                            <div className="flex flex-col gap-3 min-w-0">
                                <h1 className="text-[length:var(--vj-text-display)] font-semibold text-vj-text leading-[1.08] tracking-tight text-balance">
                                    {post.title}
                                </h1>
                                {post.excerpt && (
                                    <p className="text-base sm:text-lg text-vj-text-soft leading-relaxed max-w-4xl text-pretty">
                                        {post.excerpt}
                                    </p>
                                )}
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-vj-muted">
                            <span className="font-semibold text-vj-text">{authorName}</span>
                            <span className="flex items-center gap-2">
                                <FontAwesomeIcon icon={faCalendarAlt} className="text-xs" aria-hidden="true" />
                                {formatBlogDate(post.publishedAt || post.createdAt)}
                            </span>
                            <span className="flex items-center gap-2">
                                <FontAwesomeIcon icon={faClock} className="text-xs" aria-hidden="true" />
                                {post.readingTimeMinutes} min de lectura
                            </span>
                            <span className="flex items-center gap-2">
                                <FontAwesomeIcon icon={faEye} className="text-xs" aria-hidden="true" />
                                {stats?.totalViews ?? 0} vistas
                            </span>
                        </div>
                    </div>
                </div>
            </section>

            {/* ─── Cuerpo principal espacioso (3 columnas con TOC o 2 columnas sin TOC) ─── */}
            <div className="container mx-auto max-w-screen-xl px-4 sm:px-6 py-10 lg:py-14">
                {/* TOC colapsable en móvil */}
                {showToc && (
                    <div className="lg:hidden mb-6">
                        <DocTableOfContents items={toc} variant="mobile" accentColor={accent} />
                    </div>
                )}

                {actionError && (
                    <div role="alert" className="rounded-vj border border-vj-red/60 bg-vj-red/15 text-vj-red p-4 mb-6 text-sm font-bold">
                        <span>{actionError}</span>
                    </div>
                )}

                <div
                    className={
                        showToc
                            ? 'lg:grid lg:grid-cols-[240px_minmax(0,1fr)_280px] lg:gap-8 xl:gap-10 lg:items-start'
                            : 'lg:grid lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-10 lg:items-start'
                    }
                >
                    {/* Col 1: TOC sticky izquierdo (cuando el artículo tiene encabezados) */}
                    {showToc && (
                        <aside
                            className="hidden lg:block lg:sticky lg:top-24 lg:self-start"
                            aria-label="Índice del artículo"
                        >
                            <DocTableOfContents items={toc} variant="desktop" accentColor={accent} />
                        </aside>
                    )}

                    {/* Col 2: Lectura principal amplia */}
                    <div className="min-w-0 space-y-10">
                        {post.coverImage && (
                            <div className="rounded-vj overflow-hidden border border-vj-border shadow-2xl">
                                <img
                                    src={post.coverImage}
                                    alt={post.title}
                                    className="w-full max-h-[520px] object-cover"
                                />
                            </div>
                        )}

                        {post.hasFullContent === false && isLoading ? (
                            <div className="space-y-4 py-4 animate-pulse motion-reduce:animate-none" aria-label="Cargando contenido del artículo">
                                <div className="h-5 w-3/4 rounded-vj-sm bg-vj-surface" />
                                <div className="h-4 w-full rounded-vj-sm bg-vj-surface" />
                                <div className="h-4 w-11/12 rounded-vj-sm bg-vj-surface" />
                                <div className="h-4 w-4/5 rounded-vj-sm bg-vj-surface" />
                                <div className="h-36 w-full rounded-vj bg-vj-surface" />
                            </div>
                        ) : (
                            <BlogContentRenderer
                                document={post.content}
                                accentColor={accent}
                                postsById={postsById}
                                postsBySlug={postsBySlug}
                            />
                        )}

                        {/* Tags & Editores */}
                        {(post.tags.length > 0 || editors.length > 0) && (
                            <footer className="pt-6 border-t border-vj-border/70 flex flex-wrap items-center justify-between gap-4">
                                <div className="flex flex-wrap gap-2">
                                    {post.tags.map((tag) => (
                                        <span
                                            key={tag}
                                            className="text-xs font-semibold px-3 py-1 rounded-vj-sm bg-vj-surface border border-vj-border text-vj-text-soft"
                                        >
                                            #{tag}
                                        </span>
                                    ))}
                                </div>

                                {editors.length > 0 && (
                                    <div className="flex flex-wrap items-center gap-2 text-xs text-vj-muted">
                                        <FontAwesomeIcon icon={faUsers} className="text-vj-cyan" aria-hidden="true" />
                                        <span>Editores:</span>
                                        {editors.map((ed) => (
                                            <span
                                                key={ed.id}
                                                className="px-2.5 py-0.5 rounded-vj-sm border border-vj-border bg-vj-surface text-vj-text font-semibold"
                                            >
                                                {profilesById[ed.editorId]?.displayName || shortIdentity(ed.editorId)}
                                            </span>
                                        ))}
                                    </div>
                                )}
                            </footer>
                        )}

                        {/* Comentarios */}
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
                    </div>

                    {/* Col 3: Panel lateral derecho sticky (acciones, autor y relacionados) */}
                    <aside
                        className="mt-10 lg:mt-0 flex flex-col gap-6 lg:sticky lg:top-24 lg:self-start"
                        aria-label="Acciones, autor y artículos relacionados"
                    >
                        {/* Tarjeta de interacción */}
                        <div className="rounded-vj border border-vj-border bg-vj-surface p-4 xl:p-5 space-y-3 shadow-sm">
                            <span className="text-xs font-semibold tracking-[0.01em] text-vj-muted">
                                Interacción
                            </span>

                            <div className="grid grid-cols-2 gap-2.5">
                                <button
                                    type="button"
                                    onClick={() => toggleLike(post.idBigInt).catch(() => {})}
                                    aria-pressed={Boolean(myActivity?.hasLiked)}
                                    aria-label={myActivity?.hasLiked ? `Quitar me gusta (${stats?.totalLikes ?? 0})` : `Dar me gusta (${stats?.totalLikes ?? 0})`}
                                    className={`inline-flex items-center justify-center gap-2 min-h-[44px] px-3 rounded-vj-sm border text-sm font-bold transition-colors cursor-pointer ${
                                        myActivity?.hasLiked
                                            ? 'border-vj-red/60 bg-vj-red/15 text-vj-red'
                                            : 'border-vj-border bg-vj-surface-2 text-vj-text-soft hover:text-vj-text hover:border-vj-text-soft/45'
                                    }`}
                                >
                                    <FontAwesomeIcon icon={faHeart} aria-hidden="true" />
                                    <span>{stats?.totalLikes ?? 0}</span>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => toggleSave(post.idBigInt).catch(() => {})}
                                    aria-pressed={Boolean(myActivity?.isSaved)}
                                    aria-label={myActivity?.isSaved ? `Quitar de guardados (${stats?.totalSaves ?? 0})` : `Guardar artículo (${stats?.totalSaves ?? 0})`}
                                    className={`inline-flex items-center justify-center gap-2 min-h-[44px] px-3 rounded-vj-sm border text-sm font-bold transition-colors cursor-pointer ${
                                        myActivity?.isSaved
                                            ? 'border-vj-yellow/60 bg-vj-yellow/15 text-vj-yellow'
                                            : 'border-vj-border bg-vj-surface-2 text-vj-text-soft hover:text-vj-text hover:border-vj-text-soft/45'
                                    }`}
                                >
                                    <FontAwesomeIcon icon={faBookmark} aria-hidden="true" />
                                    <span>{stats?.totalSaves ?? 0}</span>
                                </button>
                            </div>

                            <button
                                type="button"
                                onClick={handleShare}
                                className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-3 rounded-vj-sm border border-vj-border bg-vj-surface-2 text-xs font-bold text-vj-text-soft hover:text-vj-text hover:border-vj-cyan/50 transition-colors cursor-pointer"
                            >
                                <FontAwesomeIcon icon={copied ? faCheck : faShareNodes} className={copied ? 'text-vj-cyan' : ''} aria-hidden="true" />
                                <span>{copied ? 'Enlace copiado' : 'Copiar enlace del artículo'}</span>
                            </button>

                            <div className="flex items-center justify-between pt-2 border-t border-vj-border/60 text-xs text-vj-muted">
                                <span className="inline-flex items-center gap-1.5">
                                    <FontAwesomeIcon icon={faEye} className="text-xs" aria-hidden="true" />
                                    {stats?.totalViews ?? 0} vistas
                                </span>
                                <span className="inline-flex items-center gap-1.5">
                                    <FontAwesomeIcon icon={faComment} className="text-xs" aria-hidden="true" />
                                    {stats?.totalComments ?? 0} comentarios
                                </span>
                            </div>
                        </div>

                        {/* Panel del autor (inspirado en DocAuthorPanel) */}
                        <section
                            aria-label="Información del autor"
                            className="rounded-vj border border-vj-border bg-vj-surface p-4 xl:p-5 flex flex-col gap-4 shadow-sm"
                        >
                            <div className="flex items-center justify-between border-b border-vj-border/60 pb-3">
                                <span className="text-xs font-semibold tracking-[0.01em] text-vj-cyan flex items-center gap-1.5">
                                    <FontAwesomeIcon icon={faPenNib} className="text-xs" aria-hidden="true" />
                                    Autor
                                </span>
                                {editors.length > 0 && (
                                    <span className="text-xs font-bold text-vj-muted">
                                        +{editors.length} colaborador{editors.length === 1 ? '' : 'es'}
                                    </span>
                                )}
                            </div>

                            <div className="flex items-start gap-3">
                                {authorProfile?.avatarUrl ? (
                                    <img
                                        src={authorProfile.avatarUrl}
                                        alt={`Avatar de ${authorName}`}
                                        className="w-12 h-12 rounded-vj-sm object-cover border border-vj-border flex-shrink-0"
                                    />
                                ) : (
                                    <div
                                        className="w-12 h-12 rounded-vj-sm flex items-center justify-center border text-base flex-shrink-0 font-semibold"
                                        style={{
                                            background: `${accent}18`,
                                            borderColor: `${accent}45`,
                                            color: accent,
                                        }}
                                        aria-hidden="true"
                                    >
                                        {authorName.slice(0, 2).toUpperCase()}
                                    </div>
                                )}
                                <div className="min-w-0">
                                    <h2 className="font-semibold text-sm text-vj-text leading-tight truncate">
                                        {authorName}
                                    </h2>
                                    <p className="text-xs text-vj-muted mt-0.5 truncate">
                                        {authorProfile?.roleLabel || 'Autor de la comunidad'}
                                    </p>
                                </div>
                            </div>

                            {authorProfile?.bio && (
                                <p className="text-xs text-vj-text-soft leading-relaxed text-pretty">
                                    {authorProfile.bio}
                                </p>
                            )}
                        </section>

                        {/* Artículos relacionados (inspirado en DocRelatedSidebar) */}
                        {relatedPosts.length > 0 && (
                            <section
                                aria-label="Otros artículos del blog"
                                className="rounded-vj border border-vj-border bg-vj-surface p-4 xl:p-5 flex flex-col gap-3 shadow-sm"
                            >
                                <span className="text-xs font-semibold tracking-[0.01em] text-vj-muted">
                                    Seguir leyendo
                                </span>
                                <div className="flex flex-col gap-2.5">
                                    {relatedPosts.map((rel) => {
                                        const relCat = getBlogCategoryMeta(rel.category);
                                        return (
                                            <a
                                                key={rel.id}
                                                href={`/blog/${rel.slug}`}
                                                onClick={(e) => {
                                                    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                                                        e.preventDefault();
                                                        route(`/blog/${rel.slug}`);
                                                    }
                                                }}
                                                className="group rounded-vj border border-vj-border bg-vj-surface-2/70 hover:border-vj-cyan/50 hover:bg-vj-surface-2 p-3 transition-colors"
                                            >
                                                <div className="flex items-center justify-between gap-2 text-xs font-bold tracking-[0.01em] mb-1">
                                                    <span style={{ color: relCat.color }}>{relCat.label}</span>
                                                    <span className="text-vj-muted">{rel.readingTimeMinutes} min</span>
                                                </div>
                                                <div className="text-xs font-bold text-vj-text group-hover:text-vj-cyan transition-colors line-clamp-2 leading-snug">
                                                    {rel.title}
                                                </div>
                                                <span className="inline-flex items-center gap-1 text-xs font-bold text-vj-muted group-hover:text-vj-cyan mt-1.5 transition-colors">
                                                    Leer <FontAwesomeIcon icon={faArrowRight} className="text-xs" aria-hidden="true" />
                                                </span>
                                            </a>
                                        );
                                    })}
                                </div>
                            </section>
                        )}
                    </aside>
                </div>
            </div>
        </div>
    );
};

export default BlogDetailPage;
