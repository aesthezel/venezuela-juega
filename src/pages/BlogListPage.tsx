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
            {/* ─── Hero ─── */}
            <section className="mb-12" aria-labelledby="blog-title">
                <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 mb-10">
                    <div className="max-w-3xl">
                        <h1
                            id="blog-title"
                            className="text-[length:var(--vj-text-display)] font-black text-vj-text leading-[1.08] text-balance mb-4"
                        >
                            Blog de la
                            <span className="text-vj-cyan">
                                {' '}Comunidad
                            </span>
                        </h1>
                        <p className="text-vj-text-soft text-base md:text-lg leading-relaxed text-pretty">
                            Noticias, devlogs, entrevistas y análisis de la industria de videojuegos en Venezuela.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                        {[
                            { icon: faNewspaper, value: visiblePosts.length, label: 'Artículos', color: '#22D3EE' },
                            { icon: faLayerGroup, value: activeCategoriesCount, label: 'Categorías', color: '#A3E635' },
                            { icon: faClock, value: totalReadingMinutes, label: 'Minutos', color: '#FFD02B' },
                        ].map(({ icon, value, label, color }) => (
                            <div
                                key={label}
                                className="flex items-center gap-3 bg-vj-surface border border-vj-border/70 rounded-vj px-4 py-2.5 shadow-lg"
                            >
                                <div
                                    className="w-8 h-8 rounded-vj-sm flex items-center justify-center flex-shrink-0"
                                    style={{ background: `${color}15`, border: `1px solid ${color}33` }}
                                    aria-hidden="true"
                                >
                                    <FontAwesomeIcon icon={icon} style={{ color }} className="text-xs" aria-hidden="true" />
                                </div>
                                <div>
                                    <p className="text-vj-text font-black text-lg leading-none mb-0.5">{value}</p>
                                    <p className="text-vj-muted text-xs font-bold uppercase tracking-widest">{label}</p>
                                </div>
                            </div>
                        ))}

                        {canWritePost && (
                            <button
                                type="button"
                                onClick={() => route('/blog/new')}
                                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-vj-sm bg-vj-yellow hover:bg-vj-yellow/90 text-vj-ink font-black text-xs uppercase tracking-wider shadow-lg transition-colors cursor-pointer"
                            >
                                <FontAwesomeIcon icon={faPenNib} aria-hidden="true" />
                                <span>Nuevo artículo</span>
                            </button>
                        )}
                    </div>
                </div>

                {/* ─── Filtros ─── */}
                <div className="flex flex-col gap-5 rounded-vj border border-vj-border bg-vj-surface p-5 md:p-6 shadow-2xl">
                    <div className="flex flex-col md:flex-row gap-3">
                        <label className="vj-search-shell flex items-center gap-3 flex-1 min-h-[44px] rounded-vj-sm border border-vj-border bg-vj-surface-2 px-4">
                            <FontAwesomeIcon icon={faMagnifyingGlass} className="text-vj-muted text-sm" aria-hidden="true" />
                            <input
                                type="search"
                                value={searchTerm}
                                onInput={(e) => setSearchTerm((e.target as HTMLInputElement).value)}
                                placeholder="Buscar artículos por título, resumen o tag..."
                                aria-label="Buscar artículos del blog"
                                className="flex-1 min-h-[44px] bg-transparent text-sm text-vj-text placeholder:text-vj-muted"
                            />
                            {searchTerm && (
                                <button
                                    type="button"
                                    onClick={() => setSearchTerm('')}
                                    aria-label="Limpiar búsqueda"
                                    className="w-10 h-10 vj-hit-44 inline-flex items-center justify-center rounded-vj-sm text-vj-muted hover:text-vj-text transition-colors cursor-pointer"
                                >
                                    <FontAwesomeIcon icon={faXmark} aria-hidden="true" />
                                </button>
                            )}
                        </label>

                        <button
                            type="button"
                            aria-pressed={onlySaved}
                            onClick={() => setOnlySaved((v) => !v)}
                            className={`inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-vj-sm border text-xs font-bold transition-colors cursor-pointer ${
                                onlySaved
                                    ? 'border-vj-yellow bg-vj-yellow text-vj-ink font-black'
                                    : 'border-vj-border bg-vj-surface-2 text-vj-text-soft hover:text-vj-text hover:border-vj-cyan'
                            }`}
                        >
                            <FontAwesomeIcon icon={faBookmark} className="text-xs" aria-hidden="true" />
                            <span>Guardados</span>
                        </button>

                        {hasActiveFilters && (
                            <button
                                type="button"
                                onClick={clearFilters}
                                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-vj-sm border border-vj-border bg-vj-surface-2 text-xs font-bold text-vj-text-soft hover:text-vj-text hover:border-vj-yellow transition-colors cursor-pointer"
                            >
                                <FontAwesomeIcon icon={faFilterCircleXmark} className="text-xs" aria-hidden="true" />
                                <span>Limpiar filtros</span>
                            </button>
                        )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filtrar artículos por categoría">
                        <span className="text-xs font-black uppercase tracking-widest text-vj-muted mr-1">
                            Categorías
                        </span>
                        <button
                            type="button"
                            aria-pressed={!activeCategory}
                            onClick={() => setActiveCategory(null)}
                            className={`min-h-[36px] vj-hit-44 text-xs font-bold px-3.5 py-1.5 rounded-vj-sm border transition-colors cursor-pointer ${
                                !activeCategory
                                    ? 'bg-vj-yellow border-vj-yellow text-vj-ink font-black'
                                    : 'border-vj-border bg-vj-surface-2 text-vj-text-soft hover:text-vj-text hover:border-vj-cyan'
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
                                    className={`min-h-[36px] vj-hit-44 text-xs font-bold px-3.5 py-1.5 rounded-vj-sm border transition-colors cursor-pointer ${
                                        active
                                            ? 'bg-vj-yellow border-vj-yellow text-vj-ink font-black'
                                            : 'border-vj-border bg-vj-surface-2 text-vj-text-soft hover:text-vj-text hover:border-vj-cyan'
                                    }`}
                                >
                                    <span aria-hidden="true" className="mr-1">{cat.icon}</span>
                                    <span>{cat.label}</span>
                                </button>
                            );
                        })}
                    </div>

                    {allTags.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filtrar artículos por etiqueta">
                            <span className="text-xs font-black uppercase tracking-widest text-vj-muted mr-1 flex items-center gap-1.5">
                                <FontAwesomeIcon icon={faTags} className="text-xs" aria-hidden="true" />
                                <span>Tags</span>
                            </span>
                            {allTags.map((tag) => {
                                const active = activeTag === tag;
                                return (
                                    <button
                                        key={tag}
                                        type="button"
                                        aria-pressed={active}
                                        onClick={() => setActiveTag(active ? null : tag)}
                                        className={`min-h-[32px] vj-hit-44 text-xs font-semibold px-2.5 py-1 rounded-vj-sm border transition-colors cursor-pointer ${
                                            active
                                                ? 'border-vj-cyan bg-vj-cyan text-vj-ink font-black'
                                                : 'border-vj-border bg-vj-surface-2 text-vj-text-soft hover:text-vj-text hover:border-vj-cyan'
                                        }`}
                                    >
                                        #{tag}
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </div>
            </section>

            {error && (
                <div role="alert" className="rounded-vj border border-vj-red/60 bg-vj-red/15 text-vj-red p-4 mb-6 text-sm font-bold">
                    <span>Error conectando con SpacetimeDB: {error}</span>
                </div>
            )}

            {isLoading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
                    {[1, 2, 3].map((n) => (
                        <div key={n} className="h-80 rounded-vj border border-vj-border bg-vj-surface-2/60 animate-pulse motion-reduce:animate-none" />
                    ))}
                </div>
            ) : filteredPosts.length === 0 ? (
                <div className="flex flex-col items-center justify-center text-center gap-4 py-20 rounded-vj border border-dashed border-vj-border bg-vj-surface/60">
                    <FontAwesomeIcon icon={faNewspaper} className="text-5xl text-vj-muted" aria-hidden="true" />
                    <h2 className="text-2xl font-black text-vj-text">
                        {visiblePosts.length === 0
                            ? 'Todavía no hay artículos publicados'
                            : 'No hay artículos que coincidan con tus filtros'}
                    </h2>
                    <p className="text-vj-text-soft max-w-md text-sm leading-relaxed">
                        {visiblePosts.length > 0
                            ? 'Prueba limpiando los filtros o usando otro término de búsqueda.'
                            : canWritePost
                            ? '¡Publica el primer artículo de la comunidad!'
                            : 'Los autores autorizados pueden publicar aquí en tiempo real.'}
                    </p>
                    {hasActiveFilters && (
                        <button
                            type="button"
                            onClick={clearFilters}
                            className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-vj-sm bg-vj-yellow hover:bg-vj-yellow/90 text-vj-ink font-black text-xs uppercase tracking-wider transition-colors cursor-pointer"
                        >
                            Limpiar filtros
                        </button>
                    )}
                </div>
            ) : (
                <>
                    <p className="text-xs text-vj-muted font-bold uppercase tracking-widest mb-5">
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
