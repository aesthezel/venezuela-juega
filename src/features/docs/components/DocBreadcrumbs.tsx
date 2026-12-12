import { h } from 'preact';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faChevronRight } from '@fortawesome/free-solid-svg-icons';
import { getDocCategoryMeta } from '../categories';
import type { DocCategory } from '../types';

interface DocBreadcrumbsProps {
    category?: DocCategory;
    title?: string;
}

const linkClass = 'vj-hit-44 min-h-[36px] inline-flex items-center text-xs font-semibold uppercase tracking-wider text-vj-muted hover:text-vj-cyan transition-colors rounded-vj-sm';

const DocBreadcrumbs = ({ category, title }: DocBreadcrumbsProps) => {
    const meta = category ? getDocCategoryMeta(category) : null;

    return (
        <nav aria-label="Ruta de navegación" className="flex items-center gap-2 flex-wrap">
            <a href="/" className={linkClass}>Inicio</a>
            <FontAwesomeIcon icon={faChevronRight} className="text-xs text-vj-muted" aria-hidden="true" />
            <a href="/docs" className={linkClass}>Recursos</a>

            {meta && (
                <>
                    <FontAwesomeIcon icon={faChevronRight} className="text-xs text-vj-muted" aria-hidden="true" />
                    <a
                        href={`/docs?category=${encodeURIComponent(String(category))}`}
                        className="vj-hit-44 min-h-[36px] inline-flex items-center text-xs font-semibold uppercase tracking-wider transition-colors hover:brightness-125 rounded-vj-sm"
                        style={{ color: meta.color }}
                    >
                        {meta.label}
                    </a>
                </>
            )}

            {title && (
                <>
                    <FontAwesomeIcon icon={faChevronRight} className="text-xs text-vj-muted" aria-hidden="true" />
                    <span
                        aria-current="page"
                        className="text-xs font-semibold uppercase tracking-wider text-vj-text-soft max-w-[220px] sm:max-w-md truncate"
                    >
                        {title}
                    </span>
                </>
            )}
        </nav>
    );
};

export default DocBreadcrumbs;
