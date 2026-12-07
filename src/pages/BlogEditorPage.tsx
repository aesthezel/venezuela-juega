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

interface BlogEditorPageProps extends RoutableProps {
    blogSlug?: string;
}

const BlogEditorPage = ({ blogSlug }: BlogEditorPageProps) => {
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
            } else {
                await createPost(input);
            }
            route(`/blog/${input.slug}`);
        },
        [existingPost, updatePost, createPost]
    );

    const handleCancel = useCallback(() => {
        route(existingPost ? `/blog/${existingPost.slug}` : '/blog');
    }, [existingPost]);

    if ((isLoading && isEditing && !existingPost) || (isEditing && existingPost && !canEditThis && isLoadingDetails)) {
        return (
            <div className="min-h-screen bg-base-100">
                <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-6 animate-pulse">
                    <div className="h-10 w-1/3 rounded-2xl bg-base-200/60" />
                    <div className="h-16 rounded-2xl bg-base-200/50" />
                    <div className="h-96 rounded-3xl bg-base-200/40" />
                </div>
            </div>
        );
    }

    if (isEditing && !existingPost) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center bg-base-100 text-center px-6 gap-5">
                <h1 className="text-3xl font-black text-white">Artículo no encontrado</h1>
                <button
                    type="button"
                    onClick={() => route('/blog')}
                    className="inline-flex items-center justify-center min-h-11 px-6 rounded-2xl bg-accent-teal text-surface-950 font-black text-sm hover:brightness-110 transition-all cursor-pointer"
                >
                    Volver al Blog
                </button>
            </div>
        );
    }

    if ((!isEditing && !canCreate) || (isEditing && !canEditThis)) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center bg-base-100 text-center px-6 gap-5">
                <h1 className="text-3xl font-black text-white">Permiso requerido</h1>
                <p className="text-sm text-base-content/65 max-w-md leading-relaxed">
                    {isEditing
                        ? 'Solo el autor, los editores asignados y los editores autorizados pueden editar este artículo.'
                        : 'Solo los autores autorizados pueden crear nuevos artículos.'}
                </p>
                <button
                    type="button"
                    onClick={() => route('/blog')}
                    className="inline-flex items-center justify-center min-h-11 px-6 rounded-2xl bg-accent-teal text-surface-950 font-black text-sm hover:brightness-110 transition-all cursor-pointer"
                >
                    Volver al Blog
                </button>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-base-100 text-base-content">
            {/* Cabecera amplia inspirada en Docs */}
            <header className="relative overflow-hidden border-b border-surface-700">
                <div
                    className="absolute inset-0 pointer-events-none"
                    style={{
                        background:
                            'radial-gradient(ellipse 65% 60% at 15% 0%, rgba(0,161,133,0.16) 0%, transparent 65%), radial-gradient(ellipse 45% 50% at 85% 20%, rgba(99,102,241,0.12) 0%, transparent 70%)',
                    }}
                />
                <div className="relative max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-7 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <nav aria-label="Ruta de navegación" className="flex flex-wrap items-center gap-2 text-xs text-base-content/55">
                            <a
                                href="/"
                                onClick={(e) => {
                                    e.preventDefault();
                                    route('/');
                                }}
                                className="hover:text-white transition-colors"
                            >
                                Inicio
                            </a>
                            <FontAwesomeIcon icon={faChevronRight} className="text-[9px] opacity-50" aria-hidden="true" />
                            <a
                                href="/blog"
                                onClick={(e) => {
                                    e.preventDefault();
                                    route('/blog');
                                }}
                                className="hover:text-white transition-colors"
                            >
                                Blog
                            </a>
                            <FontAwesomeIcon icon={faChevronRight} className="text-[9px] opacity-50" aria-hidden="true" />
                            <span className="text-base-content/85 font-semibold">
                                {existingPost ? 'Editar artículo' : 'Nuevo artículo'}
                            </span>
                        </nav>

                        <button
                            type="button"
                            onClick={handleCancel}
                            className="inline-flex items-center gap-2 min-h-9 px-3.5 rounded-xl border border-surface-700 bg-base-200/70 text-xs font-bold text-base-content/80 hover:text-white hover:border-surface-500 transition-colors cursor-pointer"
                        >
                            <FontAwesomeIcon icon={faArrowLeft} className="text-[10px]" aria-hidden="true" />
                            <span>{existingPost ? 'Volver al artículo' : 'Volver al Blog'}</span>
                        </button>
                    </div>

                    <div className="flex items-center gap-4">
                        <div
                            className="hidden sm:flex w-12 h-12 rounded-2xl items-center justify-center border border-accent-teal/40 bg-accent-teal/15 text-accent-teal flex-shrink-0"
                            aria-hidden="true"
                        >
                            <FontAwesomeIcon icon={faPenNib} className="text-lg" />
                        </div>
                        <div className="min-w-0">
                            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight text-balance">
                                {existingPost ? `Editando: ${existingPost.title}` : 'Crear nuevo artículo'}
                            </h1>
                            <p className="text-sm text-base-content/60 mt-0.5">
                                Edita por bloques estructurados con atajos de Markdown, panel lateral flotante y vista previa en vivo.
                            </p>
                        </div>
                    </div>
                </div>
            </header>

            <main id="main-content" className="max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8 py-7 pb-20">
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
            </main>
        </div>
    );
};

export default BlogEditorPage;
