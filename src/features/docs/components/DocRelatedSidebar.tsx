import { h } from 'preact';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import type { DocArticle } from '../types';
import { getDocCategoryMeta } from '../categories';

interface DocRelatedSidebarProps {
    articles: DocArticle[];
}

/**
 * Lista compacta de artículos relacionados para el panel lateral derecho.
 * Muestra máximo 4 artículos en formato de fila con ícono, título y badge de categoría.
 */
const DocRelatedSidebar = ({ articles }: DocRelatedSidebarProps) => {
    if (!articles.length) return null;

    const limited = articles.slice(0, 4);

    return (
        <nav aria-label="Documentos relacionados" className="rounded-vj border border-vj-border bg-vj-surface p-4">
            {/* Label de sección */}
            <p className="text-xs font-semibold tracking-[0.01em] text-vj-muted mb-3">
                Relacionados
            </p>

            <ul className="flex flex-col gap-2">
                {limited.map((article) => {
                    const meta = getDocCategoryMeta(article.category);
                    const accent = article.accentColor || meta.color;

                    return (
                        <li key={article.slug}>
                            <a
                                href={`/docs/${article.slug}`}
                                className="group min-h-[44px] flex items-center gap-2.5 py-2 px-2.5 rounded-vj-sm border border-transparent hover:border-vj-border hover:bg-vj-surface-2 transition-colors"
                            >
                                {/* Icono de categoría */}
                                <span
                                    className="flex-shrink-0 w-7 h-7 rounded-vj-sm flex items-center justify-center border"
                                    style={{ background: `${accent}1a`, borderColor: `${accent}40` }}
                                    aria-hidden="true"
                                >
                                    <FontAwesomeIcon icon={meta.faIcon} className="text-xs" style={{ color: accent }} />
                                </span>

                                {/* Título */}
                                <span className="flex-1 min-w-0">
                                    <span className="block text-xs font-semibold text-vj-text-soft group-hover:text-vj-text transition-colors leading-snug line-clamp-2">
                                        {article.title}
                                    </span>
                                </span>

                                {/* Badge de categoría */}
                                <span
                                    className="flex-shrink-0 text-xs font-bold tracking-[0.01em] px-2 py-0.5 rounded-vj-sm border hidden sm:inline"
                                    style={{ color: accent, background: `${accent}14`, borderColor: `${accent}35` }}
                                >
                                    {meta.label}
                                </span>
                            </a>
                        </li>
                    );
                })}
            </ul>

            <div className="mt-3 pt-3 border-t border-vj-border/60">
                <a
                    href="/docs"
                    className="vj-hit-44 min-h-[36px] inline-flex items-center text-xs font-semibold tracking-[0.01em] text-vj-muted hover:text-vj-cyan transition-colors rounded-vj-sm"
                >
                    Ver todos los recursos →
                </a>
            </div>
        </nav>
    );
};

export default DocRelatedSidebar;
