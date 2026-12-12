import { h } from 'preact';
import { useMemo } from 'preact/hooks';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faPenNib,
    faArrowUpRightFromSquare,
    faBookOpen,
    faChevronRight,
    faQuoteLeft,
} from '@fortawesome/free-solid-svg-icons';
import type { DocArticle, DocAuthorLink } from '../types';
import { getDocsByAuthor } from '../registry';
import { getPlatformIcon, getPlatformColor } from './authorSocials';

const SocialIconBadge = ({ link }: { link: DocAuthorLink }) => {
    const icon = getPlatformIcon(link.platform);
    const color = getPlatformColor(link.platform);

    return (
        <a
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${link.platform} (abre en nueva pestaña)`}
            title={link.platform}
            className="group relative flex items-center justify-center w-10 h-10 vj-hit-44 rounded-vj-sm border border-vj-border bg-vj-surface-2 transition-colors hover:border-vj-cyan hover:bg-vj-surface"
        >
            <FontAwesomeIcon
                icon={icon}
                aria-hidden="true"
                className="text-base transition-transform group-hover:scale-110"
                style={{ color }}
            />
            {/* Tooltip flotante */}
            <span className="pointer-events-none absolute -bottom-7 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity bg-vj-bg-deep border border-vj-border text-xs font-bold text-vj-text px-2 py-0.5 rounded-vj-sm shadow-lg whitespace-nowrap z-30">
                {link.platform}
            </span>
        </a>
    );
};

interface DocAuthorPanelProps {
    article: DocArticle;
}

/**
 * Panel lateral del autor en el layout de 3 columnas (desktop).
 * Incluye perfil, rol, biografía resumida, iconos de redes y enlaces a otros
 * documentos publicados por el mismo autor.
 */
const DocAuthorPanel = ({ article }: DocAuthorPanelProps) => {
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

    // Obtener otros documentos del mismo autor (excluyendo el que se está leyendo)
    const authorOtherDocs = useMemo(() => {
        const identifier = authorId || author;
        return getDocsByAuthor(identifier, article.slug);
    }, [author, authorId, article.slug]);

    return (
        <section
            aria-label="Información del autor"
            className="rounded-vj border border-vj-border bg-vj-surface p-4 xl:p-5 flex flex-col gap-4 shadow-sm"
        >
            {/* Header / Etiqueta de Autor */}
            <div className="flex items-center justify-between border-b border-vj-border/60 pb-3">
                <span className="text-xs font-black uppercase tracking-widest text-vj-cyan flex items-center gap-1.5">
                    <FontAwesomeIcon icon={faPenNib} className="text-xs" aria-hidden="true" />
                    <span>Autor</span>
                </span>
                {authorUrl && (
                    <a
                        href={authorUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="vj-hit-44 text-xs font-semibold text-vj-muted hover:text-vj-cyan flex items-center gap-1 transition-colors rounded-vj-sm px-1"
                        title="Ver perfil del autor"
                    >
                        <span>Perfil</span>
                        <FontAwesomeIcon icon={faArrowUpRightFromSquare} className="text-xs" aria-hidden="true" />
                    </a>
                )}
            </div>

            {/* Cabecera del Autor: Avatar + Nombre + Rol */}
            <div className="flex items-start gap-3">
                {authorAvatar ? (
                    <img
                        src={authorAvatar}
                        alt={`Foto de ${author}`}
                        className="w-11 h-11 rounded-vj-sm object-cover border border-vj-border flex-shrink-0"
                    />
                ) : (
                    <div
                        className="w-11 h-11 rounded-vj-sm flex items-center justify-center border text-base flex-shrink-0 font-black shadow-inner"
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

                <div className="flex flex-col min-w-0">
                    {authorUrl ? (
                        <a
                            href={authorUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-black text-sm text-vj-text hover:text-vj-yellow transition-colors leading-tight line-clamp-1"
                        >
                            {author}
                        </a>
                    ) : (
                        <h3 className="font-black text-sm text-vj-text leading-tight line-clamp-1">{author}</h3>
                    )}

                    {authorRole && (
                        <p className="text-xs font-medium text-vj-muted mt-0.5 leading-snug line-clamp-2">
                            {authorRole}
                        </p>
                    )}
                </div>
            </div>

            {/* Biografía / Resumen del autor */}
            {authorBio && (
                <div className="relative rounded-vj-sm border border-vj-border/60 bg-vj-surface-2 p-3 text-xs leading-relaxed text-vj-text-soft">
                    <FontAwesomeIcon
                        icon={faQuoteLeft}
                        aria-hidden="true"
                        className="text-xs text-vj-cyan absolute top-2 right-2.5 pointer-events-none"
                    />
                    <div className="space-y-2 pr-4">
                        {authorBio.split('\n\n').map((paragraph, i) => (
                            <p key={i}>{paragraph}</p>
                        ))}
                    </div>
                </div>
            )}

            {/* Iconos de Redes Sociales */}
            {hasLinks && (
                <div className="flex flex-col gap-1.5 pt-1">
                    <div className="flex flex-wrap items-center gap-2">
                        {authorLinks!.map((link) => (
                            <SocialIconBadge key={link.url} link={link} />
                        ))}
                    </div>
                </div>
            )}

            {/* Otros documentos del mismo autor */}
            {authorOtherDocs.length > 0 && (
                <div className="border-t border-vj-border/60 pt-3 mt-1 flex flex-col gap-2">
                    <span className="text-xs font-black uppercase tracking-widest text-vj-muted flex items-center gap-1.5">
                        <FontAwesomeIcon icon={faBookOpen} className="text-xs text-vj-cyan" aria-hidden="true" />
                        <span>Más de este autor ({authorOtherDocs.length})</span>
                    </span>

                    <ul className="flex flex-col gap-2">
                        {authorOtherDocs.slice(0, 3).map((doc) => (
                            <li key={doc.slug}>
                                <a
                                    href={`/docs/${doc.slug}`}
                                    className="group min-h-[36px] vj-hit-44 flex items-start gap-2 text-xs font-semibold text-vj-text-soft hover:text-vj-yellow transition-colors rounded-vj-sm p-1.5 -mx-1.5 hover:bg-vj-surface-2"
                                >
                                    <FontAwesomeIcon
                                        icon={faChevronRight}
                                        aria-hidden="true"
                                        className="text-xs text-vj-muted group-hover:text-vj-cyan group-hover:translate-x-0.5 transition-all mt-0.5"
                                    />
                                    <span className="line-clamp-2 leading-snug">{doc.title}</span>
                                </a>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </section>
    );
};

export default DocAuthorPanel;
