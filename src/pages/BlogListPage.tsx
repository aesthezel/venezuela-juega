import { h } from 'preact';
import { useCallback, useMemo, useState } from 'preact/hooks';
import { RoutableProps, route } from 'preact-router';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faMagnifyingGlass,
    faXmark,
    faPenNib,
    faBookmark,
    faNewspaper,
    faLayerGroup,
    faClock,
    faTags,
    faFilterCircleXmark,
} from '@fortawesome/free-solid-svg-icons';
import { PageLayout } from '@/components';
import {
    BLOG_CATEGORIES,
    BLOG_PERMISSIONS,
    BlogCard,
    useBlogFeed,
} from '@/features/blog';

interface BlogListPageProps extends RoutableProps {}

const BlogListPage = (_props: BlogListPageProps) => {
    const {
        posts,
        statsByPostId,
        profilesById,
        myActivityByPostId,
        identity,
        isLoading,
        error,
        can,
        toggleLike,
        toggleSave,
    } = useBlogFeed();

    const [searchTerm, setSearchTerm] = useState('');
    const [activeCategory, setActiveCategory] = useState<string | null>(null);
    const [activeTag, setActiveTag] = useState<string | null>(null);
    const [onlySaved, setOnlySaved] = useState(false);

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

    const allTags = useMemo(() => {
        const counts = new Map<string, number>();
        for (const p of visiblePosts) {
            for (const tag of p.tags) {
                const clean = tag.toLowerCase();
                counts.set(clean, (counts.get(clean) ?? 0) + 1);
            }
        }
        return Array.from(counts.entries())
            .sort((a, b) => b[1] - a[1])
            .map(([t]) => t)
            .slice(0, 14);
    }, [visiblePosts]);

    const totalReadingMinutes = useMemo(
        () => visiblePosts.reduce((acc, p) => acc + (p.readingTimeMinutes || 1), 0),
        [visiblePosts]
    );

    const activeCategoriesCount = useMemo(() => {
        return new Set(visiblePosts.map((p) => p.category)).size;
    }, [visiblePosts]);

    const filteredPosts = useMemo(() => {
        let list = visiblePosts;

        if (onlySaved) {
            list = list.filter((p) => Boolean(myActivityByPostId[p.id]?.isSaved));
        }

        if (activeCategory) {
            list = list.filter((p) => p.category === activeCategory);
        }

        if (activeTag) {
            const t = activeTag.toLowerCase();
            list = list.filter((p) => p.tags.some((tag) => tag.toLowerCase() === t));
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
    }, [visiblePosts, onlySaved, myActivityByPostId, activeCategory, activeTag, searchTerm]);

    const hasActiveFilters = Boolean(searchTerm.trim() || activeCategory || activeTag || onlySaved);

    const clearFilters = () => {
        setSearchTerm('');
        setActiveCategory(null);
        setActiveTag(null);
        setOnlySaved(false);
    };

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
            {/* ─── Hero inspirado en DocsListPage ─── */}
            <header className="mb-12">
                <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 mb-10">
                    <div className="max-w-3xl">
                        <h1 className="text-4xl md:text-5xl lg:text-6xl font-black text-white leading-[1.1] text-balance mb-4">
                            Blog de la
                            <span className="bg-gradient-to-r from-accent-teal to-accent-indigo bg-clip-text text-transparent">
                                {' '}Comunidad
                            </span>
                        </h1>
                        <p className="text-base-content/70 text-base md:text-lg leading-relaxed text-pretty">
                            Noticias, devlogs, entrevistas y análisis de la industria de videojuegos en Venezuela.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                        {[
                            { icon: faNewspaper, value: visiblePosts.length, label: 'Artículos', color: '#00a185' },
                            { icon: faLayerGroup, value: activeCategoriesCount, label: 'Categorías', color: '#6366f1' },
                            { icon: faClock, value: totalReadingMinutes, label: 'Minutos', color: '#f2b63d' },
                        ].map(({ icon, value, label, color }) => (
                            <div
                                key={label}
                                className="flex items-center gap-3 bg-base-300/40 backdrop-blur-sm border border-surface-700 rounded-2xl px-4 py-2.5 shadow-lg"
                            >
                                <div
                                    className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0"
                                    style={{ background: `${color}15`, border: `1px solid ${color}33` }}
                                    aria-hidden="true"
                                >
                                    <FontAwesomeIcon icon={icon} style={{ color }} className="text-xs" />
                                </div>
                                <div>
                                    <p className="text-white font-black text-lg leading-none mb-0.5">{value}</p>
                                    <p className="text-base-content/70 text-[10px] font-bold uppercase tracking-widest">{label}</p>
                                </div>
                            </div>
                        ))}

                        {canWritePost && (
                            <button
                                type="button"
                                onClick={() => route('/blog/new')}
                                className="inline-flex items-center justify-center gap-2 min-h-12 px-5 rounded-2xl bg-accent-teal text-surface-950 font-black text-sm hover:brightness-110 shadow-lg transition-all cursor-pointer"
                            >
                                <FontAwesomeIcon icon={faPenNib} aria-hidden="true" />
                                <span>Nuevo artículo</span>
                            </button>
                        )}
                    </div>
                </div>

                {/* ─── Filtros (estética idéntica a DocsListPage) ─── */}
                <div className="flex flex-col gap-5 rounded-[1.5rem] border border-surface-700 bg-base-200/50 backdrop-blur-xl p-5 md:p-6 shadow-2xl">
                    <div className="flex flex-col md:flex-row gap-3">
                        <label className="flex items-center gap-3 flex-1 rounded-xl border border-surface-700 bg-base-300/50 px-4 py-3 focus-within:border-accent-teal/60 transition-colors">
                            <FontAwesomeIcon icon={faMagnifyingGlass} className="text-base-content/45 text-sm" aria-hidden="true" />
                            <input
                                type="search"
                                value={searchTerm}
                                onInput={(e) => setSearchTerm((e.target as HTMLInputElement).value)}
                                placeholder="Buscar artículos por título, resumen o tag..."
                                aria-label="Buscar artículos del blog"
                                className="flex-1 bg-transparent outline-none text-sm text-base-content placeholder:text-base-content/45"
                            />
                            {searchTerm && (
                                <button
                                    type="button"
                                    onClick={() => setSearchTerm('')}
                                    aria-label="Limpiar búsqueda"
                                    className="inline-flex items-center justify-center min-h-7 min-w-7 rounded-lg text-base-content/50 hover:text-white transition-colors cursor-pointer"
                                >
                                    <FontAwesomeIcon icon={faXmark} aria-hidden="true" />
                                </button>
                            )}
                        </label>

                        <button
                            type="button"
                            aria-pressed={onlySaved}
                            onClick={() => setOnlySaved((v) => !v)}
                            className={`inline-flex items-center justify-center gap-2 min-h-11 px-4 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                                onlySaved
                                    ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                                    : 'border-surface-700 bg-base-300/50 text-base-content/80 hover:text-white hover:border-surface-500'
                            }`}
                        >
                            <FontAwesomeIcon icon={faBookmark} className="text-xs" aria-hidden="true" />
                            <span>Guardados</span>
                        </button>

                        {hasActiveFilters && (
                            <button
                                type="button"
                                onClick={clearFilters}
                                className="inline-flex items-center justify-center gap-2 min-h-11 px-4 rounded-xl border border-surface-700 bg-base-300/50 text-xs font-bold text-base-content/80 hover:text-white hover:border-surface-500 transition-colors cursor-pointer"
                            >
                                <FontAwesomeIcon icon={faFilterCircleXmark} className="text-xs" aria-hidden="true" />
                                <span>Limpiar filtros</span>
                            </button>
                        )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[10px] font-black uppercase tracking-widest text-base-content/45 mr-1">
                            Categorías
                        </span>
                        <button
                            type="button"
                            aria-pressed={!activeCategory}
                            onClick={() => setActiveCategory(null)}
                            className={`min-h-8 text-xs font-bold px-3.5 py-1.5 rounded-full border transition-colors cursor-pointer ${
                                !activeCategory
                                    ? 'bg-accent-teal/15 border-accent-teal/45 text-accent-teal'
                                    : 'border-surface-700 text-base-content/65 hover:text-white hover:border-surface-500'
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
                                    aria-pressed={active}
                                    onClick={() => setActiveCategory(active ? null : cat.value)}
                                    className={`min-h-8 text-xs font-bold px-3.5 py-1.5 rounded-full border transition-colors cursor-pointer ${
                                        active ? '' : 'border-surface-700 hover:border-surface-500'
                                    }`}
                                    style={{
                                        color: active ? cat.color : undefined,
                                        background: active ? `${cat.color}1a` : undefined,
                                        borderColor: active ? `${cat.color}55` : undefined,
                                    }}
                                >
                                    <span aria-hidden="true" className="mr-1">{cat.icon}</span>
                                    <span className={active ? '' : 'text-base-content/65'}>{cat.label}</span>
                                </button>
                            );
                        })}
                    </div>

                    {allTags.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[10px] font-black uppercase tracking-widest text-base-content/45 mr-1 flex items-center gap-1.5">
                                <FontAwesomeIcon icon={faTags} className="text-[9px]" aria-hidden="true" />
                                Tags
                            </span>
                            {allTags.map((tag) => {
                                const active = activeTag === tag;
                                return (
                                    <button
                                        key={tag}
                                        type="button"
                                        aria-pressed={active}
                                        onClick={() => setActiveTag(active ? null : tag)}
                                        className={`min-h-7 text-[11px] font-semibold px-2.5 py-1 rounded-full border transition-colors cursor-pointer ${
                                            active
                                                ? 'border-accent-indigo/50 bg-accent-indigo/15 text-accent-indigo'
                                                : 'border-surface-700 text-base-content/55 hover:text-base-content/85'
                                        }`}
                                    >
                                        #{tag}
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </div>
            </header>

            {error && (
                <div role="alert" className="alert alert-error rounded-2xl mb-6 text-sm">
                    <span>Error conectando con SpacetimeDB: {error}</span>
                </div>
            )}

            {isLoading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
                    {[1, 2, 3].map((n) => (
                        <div key={n} className="h-80 rounded-3xl border border-surface-700 bg-base-200/40 animate-pulse" />
                    ))}
                </div>
            ) : filteredPosts.length === 0 ? (
                <div className="flex flex-col items-center justify-center text-center gap-4 py-20 rounded-3xl border border-dashed border-surface-700 bg-base-200/30">
                    <FontAwesomeIcon icon={faNewspaper} className="text-5xl text-base-content/30" aria-hidden="true" />
                    <h2 className="text-2xl font-black text-white">
                        {visiblePosts.length === 0
                            ? 'Todavía no hay artículos publicados'
                            : 'No hay artículos que coincidan con tus filtros'}
                    </h2>
                    <p className="text-base-content/60 max-w-md text-sm leading-relaxed">
                        {visiblePosts.length > 0
                            ? 'Prueba limpiando los filtros o usando otro término de búsqueda.'
                            : canWritePost
                            ? 'Tienes el permiso blog_write_post activo. ¡Publica el primer artículo de la comunidad!'
                            : 'Los autores con permiso blog_write_post pueden publicar aquí en tiempo real.'}
                    </p>
                    {hasActiveFilters && (
                        <button
                            type="button"
                            onClick={clearFilters}
                            className="inline-flex items-center justify-center min-h-10 px-5 rounded-xl bg-accent-teal text-surface-950 font-black text-xs hover:brightness-110 transition-all cursor-pointer"
                        >
                            Limpiar filtros
                        </button>
                    )}
                </div>
            ) : (
                <>
                    <p className="text-xs text-base-content/45 font-bold uppercase tracking-widest mb-5">
                        {filteredPosts.length} {filteredPosts.length === 1 ? 'artículo' : 'artículos'}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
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
                </>
            )}
        </PageLayout>
    );
};

export default BlogListPage;
