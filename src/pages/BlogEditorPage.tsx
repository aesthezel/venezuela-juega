import { h } from 'preact';
import { useCallback, useMemo } from 'preact/hooks';
import { RoutableProps, route } from 'preact-router';
import { PageLayout } from '@/components';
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

    const { editors, addEditor, removeEditor } = useBlogPostDetails(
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

    if (isLoading && isEditing && !existingPost) {
        return (
            <PageLayout backButton>
                <div className="max-w-4xl mx-auto py-16 text-center text-base-content/60">
                    Cargando editor...
                </div>
            </PageLayout>
        );
    }

    if (isEditing && !existingPost) {
        return (
            <PageLayout backButton>
                <div className="max-w-xl mx-auto py-20 text-center space-y-4">
                    <h1 className="text-2xl font-black text-white">Artículo no encontrado</h1>
                    <button type="button" onClick={() => route('/blog')} className="btn btn-primary rounded-2xl">
                        Volver al Blog
                    </button>
                </div>
            </PageLayout>
        );
    }

    if ((!isEditing && !canCreate) || (isEditing && !canEditThis)) {
        return (
            <PageLayout backButton>
                <div className="max-w-xl mx-auto py-20 text-center space-y-4">
                    <h1 className="text-2xl font-black text-white">Permiso requerido</h1>
                    <p className="text-sm text-base-content/60">
                        {isEditing
                            ? 'Solo el autor, editores asignados o usuarios con blog_edit_any_post pueden editar este artículo.'
                            : 'Necesitas el permiso granular blog_write_post para crear nuevos artículos.'}
                    </p>
                    <button type="button" onClick={() => route('/blog')} className="btn btn-primary rounded-2xl">
                        Volver al Blog
                    </button>
                </div>
            </PageLayout>
        );
    }

    return (
        <PageLayout backButton>
            <div className="max-w-4xl mx-auto pb-16 space-y-6">
                <header>
                    <h1 className="text-3xl font-black text-white">
                        {existingPost ? 'Editar artículo' : 'Nuevo artículo'}
                    </h1>
                    <p className="text-sm text-base-content/60 mt-1">
                        Estructura tu contenido en bloques/párrafos JSON con Markdown enriquecido.
                    </p>
                </header>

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
        </PageLayout>
    );
};

export default BlogEditorPage;
