import { h } from 'preact';
import { useCallback, useEffect, useMemo } from 'preact/hooks';
import { RoutableProps, route } from 'preact-router';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faChevronRight, faPenNib, faArrowLeft } from '@fortawesome/free-solid-svg-icons';
import {
    BLOG_PERMISSIONS,
    BlogBlockEditor,
    useBlogFeed,
    useBlogPostDetails,
} from '@/features/blog';
import type { UpsertPostInput } from '@/features/blog';
import { useToast } from '@/common/components/ui/Toast';

interface BlogEditorPageProps extends RoutableProps {
    blogSlug?: string;
}

const BlogEditorPage = ({ blogSlug }: BlogEditorPageProps) => {
    const toast = useToast();
    const {
        postsById,
        postsBySlug,
        profilesById,
        identity,
        isLoading,
        can,
        createPost,
        updatePost,
    } = useBlogFeed();

    const existingPost = useMemo(() => {
        if (!blogSlug) return null;
        return postsBySlug[blogSlug] ?? postsById[blogSlug] ?? null;
    }, [blogSlug, postsBySlug, postsById]);

    const { editors, isLoadingDetails, addEditor, removeEditor } = useBlogPostDetails(
        existingPost ? existingPost.idBigInt : null
    );

    const isEditing = Boolean(blogSlug);
    const isAuthor = Boolean(identity && existingPost && identity === existingPost.authorId);
    const isAssignedEditor = useMemo(
        () => Boolean(identity && editors.some((e) => e.editorId === identity)),
        [identity, editors]
    );

    const canCreate = can(BLOG_PERMISSIONS.BLOG_WRITE_POST);
    const canEditThis =
        isAuthor || isAssignedEditor || can(BLOG_PERMISSIONS.BLOG_EDIT_ANY_POST);
    const canManageEditors = isAuthor || can(BLOG_PERMISSIONS.BLOG_MANAGE_EDITORS);

    useEffect(() => {
        document.title = existingPost
            ? `Editando: ${existingPost.title} | Blog — Venezuela Juega`
            : 'Nuevo artículo | Blog — Venezuela Juega';
    }, [existingPost]);

    const handleSubmit = useCallback(
        async (input: UpsertPostInput) => {
            if (existingPost) {
                await updatePost(existingPost.idBigInt, input);
                toast.success(`"${input.title}" se actualizó correctamente.`, {
                    title: 'Artículo actualizado',
                });
            } else {
                await createPost(input);
                toast.success(`"${input.title}" se creó correctamente.`, {
                    title: 'Artículo guardado',
                });
            }
            route(`/blog/${input.slug}`);
        },
        [existingPost, updatePost, createPost, toast]
    );

    const handleCancel = useCallback(() => {
        route(existingPost ? `/blog/${existingPost.slug}` : '/blog');
    }, [existingPost]);

    if ((isLoading && isEditing && !existingPost) || (isEditing && existingPost && !canEditThis && isLoadingDetails)) {
        return (
            <div className="min-h-screen bg-vj-bg">
                <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-6 animate-pulse motion-reduce:animate-none">
                    <div className="h-10 w-1/3 rounded-vj bg-vj-surface" />
                    <div className="h-16 rounded-vj bg-vj-surface" />
                    <div className="h-96 rounded-vj bg-vj-surface" />
                </div>
            </div>
        );
    }

    if (isEditing && !existingPost) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center bg-vj-bg text-center px-6 gap-5">
                <h1 className="text-[length:var(--vj-text-h2)] font-black text-vj-text">Artículo no encontrado</h1>
                <button
                    type="button"
                    onClick={() => route('/blog')}
                    className="inline-flex items-center justify-center min-h-[44px] px-6 rounded-vj-sm bg-vj-yellow text-vj-ink font-black text-sm hover:brightness-110 transition-all cursor-pointer"
                >
                    Volver al Blog
                </button>
            </div>
        );
    }

    if ((!isEditing && !canCreate) || (isEditing && !canEditThis)) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center bg-vj-bg text-center px-6 gap-5">
                <h1 className="text-[length:var(--vj-text-h2)] font-black text-vj-text">Permiso requerido</h1>
                <p className="text-sm text-vj-text-soft max-w-md leading-relaxed">
                    {isEditing
                        ? 'Solo el autor, los editores asignados y los editores autorizados pueden editar este artículo.'
                        : 'Solo los autores autorizados pueden crear nuevos artículos.'}
                </p>
                <button
                    type="button"
                    onClick={() => route('/blog')}
                    className="inline-flex items-center justify-center min-h-[44px] px-6 rounded-vj-sm bg-vj-yellow text-vj-ink font-black text-sm hover:brightness-110 transition-all cursor-pointer"
                >
                    Volver al Blog
                </button>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-vj-bg text-vj-text">
            {/* Cabecera amplia inspirada en Docs */}
            <section aria-labelledby="blog-editor-title" className="relative overflow-hidden border-b border-vj-border">
                <div
                    className="absolute inset-0 pointer-events-none"
                    style={{
                        background:
                            'radial-gradient(ellipse 65% 60% at 15% 0%, rgba(34,211,238,0.12) 0%, transparent 65%), radial-gradient(ellipse 45% 50% at 85% 20%, rgba(255,208,43,0.10) 0%, transparent 70%)',
                    }}
                />
                <div className="relative max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-7 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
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
                            <span className="text-vj-text font-semibold">
                                {existingPost ? 'Editar artículo' : 'Nuevo artículo'}
                            </span>
                        </nav>

                        <button
                            type="button"
                            onClick={handleCancel}
                            className="inline-flex items-center gap-2 min-h-[40px] vj-hit-44 px-3.5 rounded-vj-sm border border-vj-border bg-vj-surface text-xs font-bold text-vj-text-soft hover:text-vj-text hover:border-vj-text-soft/45 transition-colors cursor-pointer"
                        >
                            <FontAwesomeIcon icon={faArrowLeft} className="text-xs" aria-hidden="true" />
                            <span>{existingPost ? 'Volver al artículo' : 'Volver al Blog'}</span>
                        </button>
                    </div>

                    <div className="flex items-center gap-4">
                        <div
                            className="hidden sm:flex w-12 h-12 rounded-vj items-center justify-center border border-vj-cyan/40 bg-vj-cyan/15 text-vj-cyan flex-shrink-0"
                            aria-hidden="true"
                        >
                            <FontAwesomeIcon icon={faPenNib} className="text-lg" />
                        </div>
                        <div className="min-w-0">
                            <h1 id="blog-editor-title" className="text-[length:var(--vj-text-h2)] font-black text-vj-text tracking-tight text-balance">
                                {existingPost ? `Editando: ${existingPost.title}` : 'Crear nuevo artículo'}
                            </h1>
                            <p className="text-sm text-vj-text-soft mt-0.5">
                                Edita por bloques estructurados con atajos de Markdown, panel lateral flotante y vista previa en vivo.
                            </p>
                        </div>
                    </div>
                </div>
            </section>

            <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8 py-7 pb-20">
                <BlogBlockEditor
                    key={existingPost ? existingPost.id : 'new'}
                    initialPost={existingPost}
                    editors={editors}
                    canManageEditors={canManageEditors}
                    postsById={postsById}
                    postsBySlug={postsBySlug}
                    profilesById={profilesById}
                    onSubmit={handleSubmit}
                    onAddEditor={addEditor}
                    onRemoveEditor={removeEditor}
                    onCancel={handleCancel}
                />
            </div>
        </div>
    );
};

export default BlogEditorPage;
