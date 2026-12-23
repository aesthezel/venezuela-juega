import { h } from 'preact';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faClock, faCalendarAlt } from '@fortawesome/free-solid-svg-icons';
import type { DocArticle } from '../types';
import { getDocCategoryMeta } from '../categories';
import DocBreadcrumbs from './DocBreadcrumbs';

interface DocHeroProps {
    article: DocArticle;
}

const formatDate = (date: Date | null): string | null =>
    date
        ? date.toLocaleDateString('es-VE', { day: 'numeric', month: 'long', year: 'numeric' })
        : null;

const DocHero = ({ article }: DocHeroProps) => {
    const meta = getDocCategoryMeta(article.category);
    const accent = article.accentColor || meta.color;
    const date = formatDate(article.publishedDate);
    const statusLabel = article.status === 'draft' ? 'Borrador' : article.status === 'archived' ? 'Archivado' : null;

    return (
        <section className="relative overflow-hidden border-b border-vj-hairline bg-vj-surface">
            {/* Fondo opcional de portada */}
            {article.coverImage && (
                <>
                    <img
                        src={article.coverImage}
                        alt=""
                        aria-hidden="true"
                        className="absolute inset-0 w-full h-full object-cover opacity-20"
                    />
                    <div className="absolute inset-0 bg-gradient-to-b from-vj-bg/70 via-vj-bg/85 to-vj-bg" />
                </>
            )}

            <div className="relative container mx-auto max-w-5xl px-4 sm:px-6 pt-10 pb-12 lg:pt-14 lg:pb-16">
                <DocBreadcrumbs category={article.category} title={article.title} />

                <div className="mt-8 flex flex-col gap-5">
                    <div className="flex flex-wrap items-center gap-3">
                        <span className="inline-flex items-center gap-2 text-xs font-medium px-2.5 py-1 rounded-md border border-vj-hairline bg-vj-bg-deep text-vj-text-soft">
                            <FontAwesomeIcon icon={meta.faIcon} className="text-xs text-vj-muted" aria-hidden="true" />
                            <span>{meta.label}</span>
                        </span>
                        {statusLabel && (
                            <span className="inline-flex items-center text-xs font-medium px-2.5 py-1 rounded-md border border-vj-yellow/40 bg-vj-bg-deep text-vj-yellow">
                                {statusLabel}
                            </span>
                        )}
                    </div>

                    <div className="flex items-start gap-4 sm:gap-6">
                        <div
                            className="hidden sm:flex w-14 h-14 lg:w-16 lg:h-16 rounded-vj items-center justify-center flex-shrink-0 border border-vj-hairline bg-vj-bg-deep text-vj-text-soft"
                            aria-hidden="true"
                        >
                            <FontAwesomeIcon icon={meta.faIcon} className="text-2xl" />
                        </div>

                        <div className="flex flex-col gap-3 min-w-0">
                            <h1 className="text-[length:var(--vj-text-display)] font-semibold text-vj-text leading-[1.08] tracking-tight text-balance">
                                {article.title}
                            </h1>
                            {article.subtitle && (
                                <p className="text-base sm:text-lg text-vj-text-soft leading-relaxed max-w-3xl">
                                    {article.subtitle}
                                </p>
                            )}
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-vj-muted">
                        {article.author && (
                            <span className="font-medium text-vj-text-soft">{article.author}</span>
                        )}
                        {date && (
                            <span className="flex items-center gap-2 font-mono text-xs">
                                <FontAwesomeIcon icon={faCalendarAlt} className="text-xs" aria-hidden="true" />
                                <span>{date}</span>
                            </span>
                        )}
                        {article.readingTime ? (
                            <span className="flex items-center gap-2 font-mono text-xs tabular-nums">
                                <FontAwesomeIcon icon={faClock} className="text-xs" aria-hidden="true" />
                                <span>{article.readingTime} min de lectura</span>
                            </span>
                        ) : null}
                    </div>
                </div>
            </div>
        </section>
    );
};

export default DocHero;
