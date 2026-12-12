import { h } from 'preact';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCalendarAlt, faClock, faPenNib, faRotate, faPenToSquare } from '@fortawesome/free-solid-svg-icons';
import type { DocArticle } from '../types';
import { getDocEditUrl } from '../constants';

interface DocMetaBarProps {
    article: DocArticle;
}

const formatDate = (date?: Date | null): string | null =>
    date
        ? date.toLocaleDateString('es-VE', { day: 'numeric', month: 'long', year: 'numeric' })
        : null;

const MetaItem = ({ icon, children }: { icon: any; children: any }) => (
    <span className="inline-flex items-center gap-2 text-xs text-vj-muted">
        <FontAwesomeIcon icon={icon} className="text-xs text-vj-muted" aria-hidden="true" />
        {children}
    </span>
);

const DocMetaBar = ({ article }: DocMetaBarProps) => {
    const published = formatDate(article.publishedDate);
    const updated = formatDate(article.updatedDate);
    const hasMeta = article.author || published || updated || article.readingTime;

    return (
        <div className="flex flex-col gap-4 pb-6 mb-8 border-b border-vj-border">
            {hasMeta && (
                <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
                    {article.author && (
                        <MetaItem icon={faPenNib}>
                            {article.authorUrl ? (
                                <a
                                    href={article.authorUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="font-semibold text-vj-text-soft hover:text-vj-cyan transition-colors"
                                >
                                    {article.author}
                                </a>
                            ) : (
                                <span className="font-semibold text-vj-text-soft">{article.author}</span>
                            )}
                        </MetaItem>
                    )}
                    {published && <MetaItem icon={faCalendarAlt}>{published}</MetaItem>}
                    {updated && updated !== published && (
                        <MetaItem icon={faRotate}>Actualizado el {updated}</MetaItem>
                    )}
                    {article.readingTime ? <MetaItem icon={faClock}>{article.readingTime} min</MetaItem> : null}

                    {/* Acceso rápido a sugerir cambio en GitHub */}
                    <a
                        href={getDocEditUrl(article.sourcePath, article.slug)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ml-auto vj-hit-44 min-h-[36px] inline-flex items-center gap-1.5 text-xs text-vj-muted hover:text-vj-cyan transition-colors rounded-vj-sm px-2"
                        title="Sugerir una edición a este documento en GitHub"
                    >
                        <FontAwesomeIcon icon={faPenToSquare} className="text-xs" aria-hidden="true" />
                        <span className="hidden sm:inline">Sugerir cambio</span>
                    </a>
                </div>
            )}

            {article.tags.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                    {article.tags.map((tag) => (
                        <a
                            key={tag}
                            href={`/docs?tag=${encodeURIComponent(tag)}`}
                            className="vj-hit-44 min-h-[32px] inline-flex items-center text-xs font-semibold px-2.5 py-1 rounded-vj-sm bg-vj-surface-2 border border-vj-border text-vj-text-soft hover:text-vj-cyan hover:border-vj-cyan/60 transition-colors"
                        >
                            #{tag}
                        </a>
                    ))}
                </div>
            )}
        </div>
    );
};

export default DocMetaBar;
