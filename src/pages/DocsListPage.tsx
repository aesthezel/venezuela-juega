import { h } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { RoutableProps } from 'preact-router';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faMagnifyingGlass,
    faXmark,
    faLayerGroup,
    faBookOpen,
    faClock,
    faTags,
    faFilterCircleXmark,
} from '@fortawesome/free-solid-svg-icons';
import { PageLayout } from '@/components';
import { DocCard, getAllDocs, getDocCategories, getDocTags } from '@/features/docs';

interface DocsListPageProps extends RoutableProps {}

interface InitialFilters {
    q: string;
    category: string | null;
    tag: string | null;
}

function readFiltersFromUrl(): InitialFilters {
    if (typeof window === 'undefined') return { q: '', category: null, tag: null };
    const params = new URLSearchParams(window.location.search);
    return {
        q: params.get('q') ?? '',
        category: params.get('category'),
        tag: params.get('tag'),
    };
}

const DocsListPage = (_props: DocsListPageProps) => {
    const docs = useMemo(() => getAllDocs(), []);
    const categories = useMemo(() => getDocCategories(), []);
    const tags = useMemo(() => getDocTags(), []);

    const initial = useMemo(readFiltersFromUrl, []);
    const [searchTerm, setSearchTerm] = useState(initial.q);
    const [activeCategory, setActiveCategory] = useState<string | null>(initial.category);
    const [activeTag, setActiveTag] = useState<string | null>(initial.tag);

    // Mantiene la URL sincronizada con los filtros (compartible / recargable)
    useEffect(() => {
        const params = new URLSearchParams();
        if (searchTerm.trim()) params.set('q', searchTerm.trim());
        if (activeCategory) params.set('category', activeCategory);
        if (activeTag) params.set('tag', activeTag);
        const qs = params.toString();
        window.history.replaceState(null, '', qs ? `/docs?${qs}` : '/docs');
    }, [searchTerm, activeCategory, activeTag]);

    const filtered = useMemo(() => {
        let result = docs;

        if (activeCategory) {
            result = result.filter((doc) => doc.category === activeCategory);
        }

        if (activeTag) {
            const tag = activeTag.toLowerCase();
            result = result.filter((doc) => doc.tags.some((t) => t.toLowerCase() === tag));
        }

        const query = searchTerm.trim().toLowerCase();
        if (query.length >= 2) {
            result = result.filter(
                (doc) =>
                    doc.title.toLowerCase().includes(query) ||
                    doc.description.toLowerCase().includes(query) ||
                    doc.tags.some((tag) => tag.toLowerCase().includes(query))
            );
        }

        return result;
    }, [docs, activeCategory, activeTag, searchTerm]);

    const totalReadingTime = useMemo(
        () => docs.reduce((acc, doc) => acc + (doc.readingTime ?? 0), 0),
        [docs]
    );

    const hasActiveFilters = Boolean(searchTerm.trim() || activeCategory || activeTag);
    const clearFilters = () => {
        setSearchTerm('');
        setActiveCategory(null);
        setActiveTag(null);
    };

    return (
        <PageLayout backButton>
            {/* ─── Hero ─────────────────────────────────────────────────────── */}
            <section className="mb-12" aria-labelledby="docs-title">
                <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 mb-10">
                    <div className="max-w-3xl">
                        <h1
                            id="docs-title"
                            className="text-[length:var(--vj-text-display)] font-black text-vj-text leading-[1.08] mb-4 text-balance"
                        >
                            Recursos
                            <span className="text-vj-cyan">
                                {' '}para creadores
                            </span>
                        </h1>
                        <p className="text-vj-text-soft text-base md:text-lg leading-relaxed">
                            Documentos, guías y papers sobre la industria de videojuegos en Venezuela:
                            propiedad intelectual, negocio, técnica, financiamiento y más.
                        </p>
                    </div>

                    <div className="flex flex-wrap gap-3">
                        {[
                            { icon: faBookOpen, value: docs.length, label: 'Recursos', color: '#22D3EE' },
                            { icon: faLayerGroup, value: categories.length, label: 'Categorías', color: '#A3E635' },
                            { icon: faClock, value: totalReadingTime, label: 'Minutos', color: '#FFD02B' },
                        ].map(({ icon, value, label, color }) => (
                            <div
                                key={label}
                                className="flex items-center gap-3 bg-vj-surface border border-vj-border/70 rounded-vj px-5 py-3 shadow-lg"
                            >
                                <div
                                    className="w-8 h-8 rounded-vj-sm flex items-center justify-center flex-shrink-0"
                                    style={{ background: `${color}15`, border: `1px solid ${color}33` }}
                                    aria-hidden="true"
                                >
                                    <FontAwesomeIcon icon={icon} style={{ color }} className="text-xs" aria-hidden="true" />
                                </div>
                                <div>
                                    <p className="text-vj-text font-black text-xl leading-none mb-0.5">{value}</p>
                                    <p className="text-vj-muted text-xs font-bold uppercase tracking-widest">{label}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* ─── Filtros ────────────────────────────────────────────── */}
                <div className="flex flex-col gap-5 rounded-vj border border-vj-border bg-vj-surface p-5 md:p-6 shadow-2xl">
                    <div className="flex flex-col md:flex-row gap-3">
                        <label className="vj-search-shell flex items-center gap-3 flex-1 min-h-[44px] rounded-vj-sm border border-vj-border bg-vj-surface-2 px-4">
                            <FontAwesomeIcon icon={faMagnifyingGlass} className="text-vj-muted text-sm" aria-hidden="true" />
                            <input
                                type="search"
                                value={searchTerm}
                                onInput={(event) => setSearchTerm((event.target as HTMLInputElement).value)}
                                placeholder="Buscar por título, descripción o tag..."
                                aria-label="Buscar recursos"
                                className="flex-1 min-h-[44px] bg-transparent text-sm text-vj-text placeholder:text-vj-muted"
                            />
                            {searchTerm && (
                                <button
                                    type="button"
                                    onClick={() => setSearchTerm('')}
                                    aria-label="Limpiar búsqueda"
                                    className="w-10 h-10 vj-hit-44 rounded-vj-sm text-vj-muted hover:text-vj-text flex items-center justify-center transition-colors cursor-pointer"
                                >
                                    <FontAwesomeIcon icon={faXmark} aria-hidden="true" />
                                </button>
                            )}
                        </label>

                        {hasActiveFilters && (
                            <button
                                type="button"
                                onClick={clearFilters}
                                className="min-h-[44px] px-4 rounded-vj-sm border border-vj-border bg-vj-surface-2 text-vj-text hover:border-vj-yellow font-bold text-xs inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                            >
                                <FontAwesomeIcon icon={faFilterCircleXmark} className="text-xs" aria-hidden="true" />
                                <span>Limpiar filtros</span>
                            </button>
                        )}
                    </div>

                    {categories.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filtrar recursos por categoría">
                            <span className="text-xs font-black uppercase tracking-widest text-vj-muted mr-1">
                                Categorías
                            </span>
                            <button
                                type="button"
                                onClick={() => setActiveCategory(null)}
                                aria-pressed={!activeCategory}
                                className={`min-h-[36px] vj-hit-44 text-xs font-bold px-3 py-1.5 rounded-vj-sm border transition-colors cursor-pointer ${
                                    !activeCategory
                                        ? 'bg-vj-yellow border-vj-yellow text-vj-ink font-black'
                                        : 'border-vj-border bg-vj-surface-2 text-vj-text-soft hover:border-vj-cyan hover:text-vj-text'
                                }`}
                            >
                                Todas
                            </button>
                            {categories.map((category) => {
                                const active = activeCategory === category.value;
                                return (
                                    <button
                                        key={category.value}
                                        type="button"
                                        onClick={() => setActiveCategory(active ? null : category.value)}
                                        aria-pressed={active}
                                        className={`min-h-[36px] vj-hit-44 text-xs font-bold px-3 py-1.5 rounded-vj-sm border transition-colors cursor-pointer ${
                                            active
                                                ? 'bg-vj-yellow border-vj-yellow text-vj-ink font-black'
                                                : 'border-vj-border bg-vj-surface-2 text-vj-text-soft hover:border-vj-cyan hover:text-vj-text'
                                        }`}
                                    >
                                        <span aria-hidden="true" className="mr-1">{category.icon}</span>
                                        <span>{category.label}</span>
                                        <span className={`ml-1.5 ${active ? 'text-vj-ink' : 'text-vj-muted'}`}>{category.count}</span>
                                    </button>
                                );
                            })}
                        </div>
                    )}

                    {tags.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filtrar recursos por etiqueta">
                            <span className="text-xs font-black uppercase tracking-widest text-vj-muted mr-1 flex items-center gap-1.5">
                                <FontAwesomeIcon icon={faTags} className="text-xs" aria-hidden="true" />
                                <span>Tags</span>
                            </span>
                            {tags.slice(0, 16).map((tag) => {
                                const active = activeTag?.toLowerCase() === tag;
                                return (
                                    <button
                                        key={tag}
                                        type="button"
                                        onClick={() => setActiveTag(active ? null : tag)}
                                        aria-pressed={active}
                                        className={`min-h-[32px] vj-hit-44 text-xs font-semibold px-2.5 py-1 rounded-vj-sm border transition-colors cursor-pointer ${
                                            active
                                                ? 'border-vj-cyan bg-vj-cyan text-vj-ink font-black'
                                                : 'border-vj-border bg-vj-surface-2 text-vj-text-soft hover:border-vj-cyan hover:text-vj-text'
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

            {/* ─── Resultados ───────────────────────────────────────────────── */}
            {docs.length === 0 ? (
                <div className="flex flex-col items-center justify-center text-center gap-4 py-20 rounded-vj border border-dashed border-vj-border bg-vj-surface/60">
                    <span className="text-6xl" aria-hidden="true">📚</span>
                    <h2 className="text-2xl font-black text-vj-text">Todavía no hay recursos publicados</h2>
                    <p className="text-vj-text-soft max-w-md text-sm leading-relaxed">
                        Estamos preparando guías, documentos y papers para la comunidad.
                        Los borradores pueden previsualizarse entrando directo a su URL <code className="text-vj-cyan">/docs/&lt;slug&gt;</code>.
                    </p>
                </div>
            ) : filtered.length === 0 ? (
                <div className="flex flex-col items-center justify-center text-center gap-4 py-20 rounded-vj border border-dashed border-vj-border bg-vj-surface/60">
                    <span className="text-5xl" aria-hidden="true">🔍</span>
                    <h2 className="text-xl font-black text-vj-text">No encontramos recursos con esos filtros</h2>
                    <button
                        type="button"
                        onClick={clearFilters}
                        className="min-h-[44px] px-5 rounded-vj-sm bg-vj-yellow hover:bg-vj-yellow/90 text-vj-ink font-black text-xs uppercase tracking-wider transition-colors cursor-pointer"
                    >
                        Limpiar filtros
                    </button>
                </div>
            ) : (
                <>
                    <h2 className="text-xs text-vj-muted font-bold uppercase tracking-widest mb-5">
                        {filtered.length} {filtered.length === 1 ? 'recurso' : 'recursos'}
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                        {filtered.map((doc) => (
                            <DocCard key={doc.slug} article={doc} />
                        ))}
                    </div>
                </>
            )}
        </PageLayout>
    );
};

export default DocsListPage;
