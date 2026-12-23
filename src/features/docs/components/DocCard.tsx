import { h } from 'preact';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faClock, faArrowRight } from '@fortawesome/free-solid-svg-icons';
import type { DocArticle } from '../types';
import { getDocCategoryMeta } from '../categories';

interface DocCardProps {
    article: DocArticle;
}

const formatDate = (date: Date | null): string | null => {
    if (!date) return null;
    return date.toLocaleDateString('es-VE', { day: 'numeric', month: 'short', year: 'numeric' });
};

const DocCard = ({ article }: DocCardProps) => {
    const meta = getDocCategoryMeta(article.category);
    const accent = article.accentColor || meta.color;
    const date = formatDate(article.publishedDate);
    const isDraft = article.status === 'draft';

    return (
        <a
            href={`/docs/${article.slug}`}
            className="group relative flex flex-col gap-4 rounded-vj border border-vj-border bg-vj-surface p-6 transition-colors duration-300 hover:-translate-y-0.5 hover:border-vj-cyan/60 hover:shadow-[0_18px_40px_-18px_rgba(0,0,0,0.9)]"
            style={{ boxShadow: `inset 0 1px 0 0 ${accent}14` }}
        >
            <div className="flex items-start justify-between gap-3">
                <div
                    className="w-12 h-12 rounded-vj-sm flex items-center justify-center flex-shrink-0 border"
                    style={{ background: `${accent}1a`, borderColor: `${accent}40` }}
                    aria-hidden="true"
                >
                    <FontAwesomeIcon icon={meta.faIcon} className="text-lg" style={{ color: accent }} />
                </div>

                <div className="flex flex-col items-end gap-2">
                    <span
                        className="text-xs font-semibold tracking-[0.01em] px-2.5 py-1 rounded-vj-sm border"
                        style={{ color: accent, background: `${accent}14`, borderColor: `${accent}35` }}
                    >
                        {meta.label}
                    </span>
                    {isDraft && (
                        <span className="text-xs font-semibold tracking-[0.01em] px-2.5 py-1 rounded-vj-sm border border-vj-yellow/45 bg-vj-yellow/15 text-vj-yellow">
                            Borrador
                        </span>
                    )}
                </div>
            </div>

            <div className="flex flex-col gap-2 flex-1">
                <h3 className="text-lg font-semibold text-vj-text leading-snug transition-colors group-hover:text-vj-yellow">
                    {article.title}
                </h3>
                <p className="text-sm text-vj-text-soft leading-relaxed line-clamp-3">
                    {article.description}
                </p>
            </div>

            {article.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                    {article.tags.slice(0, 3).map((tag) => (
                        <span
                            key={tag}
                            className="text-xs font-semibold px-2 py-0.5 rounded-vj-sm bg-vj-surface-2 border border-vj-border text-vj-text-soft"
                        >
                            #{tag}
                        </span>
                    ))}
                </div>
            )}

            <div className="flex items-center justify-between pt-3 border-t border-vj-border/70 text-xs text-vj-muted">
                <span className="flex items-center gap-3">
                    {article.readingTime ? (
                        <span className="flex items-center gap-1.5">
                            <FontAwesomeIcon icon={faClock} className="text-xs" aria-hidden="true" />
                            <span>{article.readingTime} min</span>
                        </span>
                    ) : null}
                    {date && <span>{date}</span>}
                </span>
                <span
                    className="flex items-center gap-1.5 font-bold tracking-[0.01em] text-xs transition-colors group-hover:gap-2.5"
                    style={{ color: accent }}
                >
                    <span>Leer</span>
                    <FontAwesomeIcon icon={faArrowRight} className="text-xs" aria-hidden="true" />
                </span>
            </div>
        </a>
    );
};

export default DocCard;
