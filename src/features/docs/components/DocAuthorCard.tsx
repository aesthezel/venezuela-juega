import { h } from 'preact';
import { useMemo } from 'preact/hooks';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faArrowUpRightFromSquare,
    faPenNib,
    faBookOpen,
    faChevronRight,
} from '@fortawesome/free-solid-svg-icons';
import type { DocArticle, DocAuthorLink } from '../types';
import { getDocsByAuthor } from '../registry';
import { getPlatformIcon, getPlatformColor } from './authorSocials';

interface DocAuthorCardProps {
    article: DocArticle;
}

const SocialLink = ({ link }: { link: DocAuthorLink }) => {
    const icon = getPlatformIcon(link.platform);
    const color = getPlatformColor(link.platform);

    return (
        <a
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${link.platform} (abre en nueva pestaña)`}
            title={link.platform}
            className="group min-h-[36px] vj-hit-44 flex items-center gap-2 text-xs font-semibold px-3 py-1.5 rounded-vj-sm border border-vj-border bg-vj-surface-2 transition-colors hover:border-vj-cyan"
        >
            <FontAwesomeIcon
                icon={icon}
                aria-hidden="true"
                className="text-sm transition-transform group-hover:scale-110"
                style={{ color }}
            />
            <span className="text-vj-text-soft group-hover:text-vj-text transition-colors">
                {link.platform}
            </span>
        </a>
    );
};

/**
 * Tarjeta de perfil del autor (vista ampliada para mobile o cierre de artículo).
 */
const DocAuthorCard = ({ article }: DocAuthorCardProps) => {
    const {
        author,
        authorId,
        authorRole,
        authorBio,
        authorAvatar,
        authorUrl,
        authorLinks,
        accentColor = '#22D3EE',
    } = article;

    if (!author) return null;

    const hasLinks = Boolean(authorLinks && authorLinks.length > 0);

    const authorOtherDocs = useMemo(() => {
        const identifier = authorId || author;
        return getDocsByAuthor(identifier, article.slug);
    }, [author, authorId, article.slug]);

    return (
        <aside
            aria-label="Perfil del autor"
            className="flex flex-col gap-5 p-6 sm:p-7 rounded-vj border border-vj-border bg-vj-surface mb-10 shadow-sm"
        >
            <div className="flex flex-col sm:flex-row sm:items-start gap-4">
                {/* Avatar / Iniciales */}
                {authorAvatar ? (
                    <img
                        src={authorAvatar}
                        alt={`Foto de ${author}`}
                        className="w-14 h-14 rounded-vj-sm object-cover border border-vj-border flex-shrink-0"
                    />
                ) : (
                    <div
                        className="flex-shrink-0 w-14 h-14 rounded-vj-sm flex items-center justify-center border text-lg font-black shadow-inner"
                        style={{
                            background: `${accentColor}18`,
                            borderColor: `${accentColor}40`,
                            color: accentColor,
                        }}
                        aria-hidden="true"
                    >
                        {author
                            .split(' ')
                            .map((w) => w[0])
                            .slice(0, 2)
                            .join('')}
                    </div>
                )}

                {/* Info del autor */}
                <div className="flex flex-col gap-1 flex-1 min-w-0">
                    <span className="text-xs font-black uppercase tracking-widest text-vj-cyan flex items-center gap-1.5">
                        <FontAwesomeIcon icon={faPenNib} className="text-xs" aria-hidden="true" />
                        <span>Escrito por</span>
                    </span>

                    {authorUrl ? (
                        <a
                            href={authorUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-black text-vj-text text-lg hover:text-vj-yellow transition-colors leading-tight"
                        >
                            {author}
                        </a>
                    ) : (
                        <h3 className="font-black text-vj-text text-lg leading-tight">{author}</h3>
                    )}

                    {authorRole && (
                        <p className="text-xs font-semibold text-vj-muted">{authorRole}</p>
                    )}
                </div>
            </div>

            {/* Biografía */}
            {authorBio && (
                <div className="space-y-2 text-sm leading-relaxed text-vj-text-soft rounded-vj-sm border border-vj-border/60 bg-vj-surface-2 p-4">
                    {authorBio.split('\n\n').map((paragraph, i) => (
                        <p key={i}>{paragraph}</p>
                    ))}
                </div>
            )}

            {/* Redes sociales */}
            {hasLinks && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                    {authorLinks!.map((link) => (
                        <SocialLink key={link.url} link={link} />
                    ))}
                </div>
            )}

            {/* Más documentos del mismo autor */}
            {authorOtherDocs.length > 0 && (
                <div className="border-t border-vj-border/60 pt-4 flex flex-col gap-3">
                    <span className="text-xs font-black uppercase tracking-widest text-vj-muted flex items-center gap-2">
                        <FontAwesomeIcon icon={faBookOpen} className="text-vj-cyan" aria-hidden="true" />
                        <span>Otros documentos de {author} ({authorOtherDocs.length})</span>
                    </span>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {authorOtherDocs.slice(0, 4).map((doc) => (
                            <a
                                key={doc.slug}
                                href={`/docs/${doc.slug}`}
                                className="group min-h-[44px] flex items-start gap-2 text-xs font-semibold text-vj-text-soft hover:text-vj-yellow transition-colors rounded-vj-sm p-2.5 border border-vj-border/70 bg-vj-surface-2 hover:border-vj-cyan"
                            >
                                <FontAwesomeIcon
                                    icon={faChevronRight}
                                    aria-hidden="true"
                                    className="text-xs text-vj-muted group-hover:text-vj-cyan group-hover:translate-x-0.5 transition-all mt-0.5"
                                />
                                <span className="line-clamp-2 leading-snug">{doc.title}</span>
                            </a>
                        ))}
                    </div>
                </div>
            )}
        </aside>
    );
};

export default DocAuthorCard;
