import { h } from 'preact';
import { useCallback, useMemo, useState } from 'preact/hooks';
import { RoutableProps, route } from 'preact-router';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faMagnifyingGlass,
    faXmark,
    faPenNib,
    faBookmark,
    faUserShield,
    faNewspaper,
} from '@fortawesome/free-solid-svg-icons';
import { PageLayout } from '@/components';
import {
    BLOG_CATEGORIES,
    BLOG_PERMISSIONS,
    BlogCard,
    BlogProfileModal,
    useBlogFeed,
} from '@/features/blog';

interface BlogListPageProps extends RoutableProps {}

const BlogListPage = (_props: BlogListPageProps) => {
    const {
        posts,
        statsByPostId,
        profilesById,
        myActivityByPostId,
        enabledPermissions,
        myProfile,
        identity,
        isLoading,
        error,
        can,
        toggleLike,
        toggleSave,
        upsertProfile,
        claimInitialAdmin,
        setUserPermission,
    } = useBlogFeed();

    const [searchTerm, setSearchTerm] = useState('');
    const [activeCategory, setActiveCategory] = useState<string | null>(null);
    const [onlySaved, setOnlySaved] = useState(false);
    const [showProfileModal, setShowProfileModal] = useState(false);

    const canWritePost = can(BLOG_PERMISSIONS.BLOG_WRITE_POST);
    const canEditAny = can(BLOG_PERMISSIONS.BLOG_EDIT_ANY_POST);

    // Mostrar publicados a todos; borradores solo al autor o editores globales
    const visiblePosts = useMemo(() => {
        return posts.filter((post) => {
            if (post.status === 'published') return true;
            if (canEditAny) return true;
            return Boolean(identity && post.authorId === identity);
        });
    }, [posts, canEditAny, identity]);

    const filteredPosts = useMemo(() => {
        let list = visiblePosts;

        if (onlySaved) {
            list = list.filter((p) => Boolean(myActivityByPostId[p.id]?.isSaved));
        }

        if (activeCategory) {
            list = list.filter((p) => p.category === activeCategory);
        }

        const q = searchTerm.trim().toLowerCase();
        if (q.length >= 2) {
            list = list.filter(
                (p) =>
                    p.title.toLowerCase().includes(q) ||
                    p.excerpt.toLowerCase().includes(q) ||
                    p.tags.some((t) => t.toLowerCase().includes(q))
            );
        }

        return list;
    }, [visiblePosts, onlySaved, myActivityByPostId, activeCategory, searchTerm]);

    const handleLike = useCallback(
        (postId: bigint) => {
            toggleLike(postId).catch(() => {});
        },
        [toggleLike]
    );

    const handleSave = useCallback(
        (postId: bigint) => {
            toggleSave(postId).catch(() => {});
        },
        [toggleSave]
    );

    return (
        <PageLayout backButton>
            <header className="mb-10 space-y-8">
                <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                    <div className="max-w-3xl">
                        <h1 className="text-4xl md:text-5xl lg:text-6xl font-black text-white leading-[1.1] mb-4">
                            Blog de la
                            <span className="bg-gradient-to-r from-accent-teal to-accent-indigo bg-clip-text text-transparent">
                                {' '}Comunidad
                            </span>
                        </h1>
                        <p className="text-base-content/70 text-base md:text-lg leading-relaxed">
                            Noticias, devlogs, entrevistas y artículos en tiempo real construidos sobre SpacetimeDB.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                        <button
                            type="button"
                            onClick={() => setShowProfileModal(true)}
                            className="btn btn-outline border-surface-700 btn-sm h-11 rounded-2xl font-bold gap-2"
                        >
                            <FontAwesomeIcon icon={faUserShield} className="text-accent-indigo" />
                            <span>{myProfile ? `@${myProfile.handle}` : 'Perfil y Permisos'}</span>
                        </button>

                        {canWritePost && (
                            <button
                                type="button"
                                onClick={() => route('/blog/new')}
                                className="btn btn-primary btn-sm h-11 rounded-2xl font-bold gap-2 shadow-lg"
                            >
                                <FontAwesomeIcon icon={faPenNib} />
                                <span>Nuevo artículo</span>
                            </button>
                        )}
                    </div>
                </div>

                {/* Filtros */}
                <div className="flex flex-col gap-4 rounded-[1.5rem] border border-surface-700 bg-base-200/50 backdrop-blur-xl p-5 shadow-2xl">
                    <div className="flex flex-col md:flex-row gap-3">
                        <label className="flex items-center gap-3 flex-1 rounded-xl border border-surface-700 bg-base-300/50 px-4 py-3">
                            <FontAwesomeIcon icon={faMagnifyingGlass} className="text-base-content/40 text-sm" />
                            <input
                                type="search"
                                value={searchTerm}
                                onInput={(e) => setSearchTerm((e.target as HTMLInputElement).value)}
                                placeholder="Buscar artículos por título, resumen o tag..."
                                aria-label="Buscar artículos del blog"
                                className="flex-1 bg-transparent outline-none text-sm text-base-content placeholder:text-base-content/40"
                            />
                            {searchTerm && (
                                <button
                                    type="button"
                                    onClick={() => setSearchTerm('')}
                                    aria-label="Limpiar búsqueda"
                                    className="text-base-content/40 hover:text-white"
                                >
                                    <FontAwesomeIcon icon={faXmark} />
                                </button>
                            )}
                        </label>

                        <button
                            type="button"
                            onClick={() => setOnlySaved((v) => !v)}
                            className={`btn btn-sm h-auto rounded-xl font-bold gap-2 ${
                                onlySaved ? 'btn-warning' : 'btn-neutral'
                            }`}
                        >
                            <FontAwesomeIcon icon={faBookmark} className="text-xs" />
                            Guardados
                        </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            onClick={() => setActiveCategory(null)}
                            className={`text-xs font-bold px-3 py-1.5 rounded-full border transition-colors ${
                                !activeCategory
                                    ? 'bg-accent-teal/15 border-accent-teal/40 text-accent-teal'
                                    : 'border-surface-700 text-base-content/60 hover:text-white'
                            }`}
                        >
                            Todas
                        </button>
                        {BLOG_CATEGORIES.map((cat) => {
                            const active = activeCategory === cat.value;
                            return (
                                <button
                                    key={cat.value}
                                    type="button"
                                    onClick={() => setActiveCategory(active ? null : cat.value)}
                                    className="text-xs font-bold px-3 py-1.5 rounded-full border transition-colors"
                                    style={{
                                        color: active ? cat.color : undefined,
                                        background: active ? `${cat.color}1a` : undefined,
                                        borderColor: active ? `${cat.color}55` : undefined,
                                    }}
                                >
                                    <span aria-hidden="true" className="mr-1">{cat.icon}</span>
                                    <span className={active ? '' : 'text-base-content/60'}>{cat.label}</span>
                                </button>
                            );
                        })}
                    </div>
                </div>
            </header>

            {error && (
                <div className="alert alert-error rounded-2xl mb-6 text-sm">
                    <span>Error conectando con SpacetimeDB: {error}</span>
                </div>
            )}

            {isLoading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                    {[1, 2, 3].map((n) => (
                        <div key={n} className="h-80 rounded-3xl border border-surface-700 bg-base-200/40 animate-pulse" />
                    ))}
                </div>
            ) : filteredPosts.length === 0 ? (
                <div className="flex flex-col items-center justify-center text-center gap-4 py-20 rounded-3xl border border-dashed border-surface-700 bg-base-200/30">
                    <FontAwesomeIcon icon={faNewspaper} className="text-5xl text-base-content/30" />
                    <h2 className="text-2xl font-black text-white">
                        {visiblePosts.length === 0
                            ? 'Todavía no hay artículos publicados'
                            : 'No hay artículos que coincidan con tus filtros'}
                    </h2>
                    <p className="text-base-content/60 max-w-md text-sm leading-relaxed">
                        {canWritePost
                            ? 'Tienes el permiso blog_write_post activo. ¡Publica el primer artículo de la comunidad!'
                            : 'Los autores con permiso blog_write_post pueden publicar aquí en tiempo real.'}
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                    {filteredPosts.map((post) => (
                        <BlogCard
                            key={post.id}
                            post={post}
                            stats={statsByPostId[post.id]}
                            authorProfile={profilesById[post.authorId]}
                            myActivity={myActivityByPostId[post.id]}
                            onToggleLike={handleLike}
                            onToggleSave={handleSave}
                        />
                    ))}
                </div>
            )}

            {showProfileModal && (
                <BlogProfileModal
                    identity={identity}
                    myProfile={myProfile}
                    enabledPermissions={enabledPermissions}
                    onClose={() => setShowProfileModal(false)}
                    onSaveProfile={upsertProfile}
                    onClaimInitialAdmin={claimInitialAdmin}
                    onSetPermission={setUserPermission}
                />
            )}
        </PageLayout>
    );
};

export default BlogListPage;
