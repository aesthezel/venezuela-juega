import { h } from 'preact';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faGithub } from '@fortawesome/free-brands-svg-icons';
import {
    faCodePullRequest,
    faBug,
    faCodeCommit,
    faArrowUpRightFromSquare,
    faBookOpenReader,
    faPenToSquare,
} from '@fortawesome/free-solid-svg-icons';
import type { DocArticle } from '../types';
import {
    getDocEditUrl,
    getDocSourceUrl,
    getDocHistoryUrl,
    getDocIssueUrl,
    DOCS_REPO,
} from '../constants';

interface DocContributionsProps {
    article: DocArticle;
    className?: string;
}

/**
 * Sección de erratas, correcciones y aportes colaborativos a la documentación.
 *
 * Enlaza dinámicamente al repositorio oficial en GitHub permitiendo:
 * - Sugerir cambios directos mediante Pull Request en el archivo Markdown específico.
 * - Reportar erratas o datos desactualizados abriendo un Issue pre-configurado.
 * - Inspeccionar el código fuente (.md) y el historial de revisiones del documento.
 */
const DocContributions = ({ article, className = '' }: DocContributionsProps) => {
    const editUrl = getDocEditUrl(article.sourcePath, article.slug);
    const issueUrl = getDocIssueUrl(article);
    const sourceUrl = getDocSourceUrl(article.sourcePath, article.slug);
    const historyUrl = getDocHistoryUrl(article.sourcePath, article.slug);

    const relativePath =
        article.sourcePath || `${DOCS_REPO.contentDir}/${article.slug}.md`;

    return (
        <section
            aria-labelledby="contributions-heading"
            className={`mt-14 pt-8 border-t border-vj-border ${className}`}
        >
            <div className="rounded-vj border border-vj-hairline bg-vj-surface p-6 sm:p-8">
                <div className="flex flex-col gap-6">
                    {/* Encabezado */}
                    <div className="flex flex-col gap-2">
                        <div className="flex items-center gap-2">
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-md border border-vj-hairline bg-vj-bg-deep text-vj-text-soft">
                                <FontAwesomeIcon icon={faBookOpenReader} className="text-xs text-vj-muted" aria-hidden="true" />
                                <span>Erratas y colaboración abierta</span>
                            </span>
                        </div>

                        <h2
                            id="contributions-heading"
                            className="text-xl sm:text-2xl font-semibold text-vj-text leading-tight"
                        >
                            ¿Encontraste un error o deseas proponer una mejora?
                        </h2>

                        <p className="text-sm text-vj-text-soft leading-relaxed max-w-2xl">
                            Este recurso es abierto y construido para la comunidad de videojuegos en
                            Venezuela. Si detectas información desactualizada, erratas en normativas
                            o quieres ampliar un tema, puedes enviar un cambio o reportarlo directamente.
                        </p>
                    </div>

                    {/* Botones de Acción Primaria */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {/* Botón 1: Pull Request directo en GitHub */}
                        <a
                            href={editUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="group min-h-[44px] flex items-start gap-3 rounded-vj-sm border border-vj-border bg-vj-surface-2 hover:border-vj-yellow/50 p-4 transition-colors duration-150"
                        >
                            <div className="w-9 h-9 rounded-md bg-vj-bg-deep border border-vj-hairline flex items-center justify-center text-vj-text-soft flex-shrink-0" aria-hidden="true">
                                <FontAwesomeIcon icon={faCodePullRequest} aria-hidden="true" />
                            </div>
                            <div className="flex flex-col min-w-0">
                                <span className="font-medium text-sm text-vj-text group-hover:text-vj-yellow transition-colors flex items-center gap-1.5">
                                    <span>Sugerir cambio con Pull Request</span>
                                    <FontAwesomeIcon
                                        icon={faArrowUpRightFromSquare}
                                        aria-hidden="true"
                                        className="text-xs text-vj-muted"
                                    />
                                </span>
                                <span className="text-xs text-vj-text-soft leading-snug mt-0.5">
                                    Edita este archivo <code className="text-xs font-mono text-vj-text">.md</code> en GitHub y abre tu propuesta.
                                </span>
                            </div>
                        </a>

                        {/* Botón 2: Reportar Errata (Issue) */}
                        <a
                            href={issueUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="group min-h-[44px] flex items-start gap-3 rounded-vj-sm border border-vj-border bg-vj-surface-2 hover:border-vj-yellow/50 p-4 transition-colors duration-150"
                        >
                            <div className="w-9 h-9 rounded-md bg-vj-bg-deep border border-vj-hairline flex items-center justify-center text-vj-text-soft flex-shrink-0" aria-hidden="true">
                                <FontAwesomeIcon icon={faBug} aria-hidden="true" />
                            </div>
                            <div className="flex flex-col min-w-0">
                                <span className="font-medium text-sm text-vj-text group-hover:text-vj-yellow transition-colors flex items-center gap-1.5">
                                    <span>Reportar una errata o duda</span>
                                    <FontAwesomeIcon
                                        icon={faArrowUpRightFromSquare}
                                        aria-hidden="true"
                                        className="text-xs text-vj-muted"
                                    />
                                </span>
                                <span className="text-xs text-vj-text-soft leading-snug mt-0.5">
                                    Crea un Issue en GitHub con plantilla pre-llenada sobre este documento.
                                </span>
                            </div>
                        </a>
                    </div>

                    {/* Enlaces secundarios: Fuente, Historial, Repositorio */}
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-vj-border/60 text-xs text-vj-muted font-medium">
                        <div className="flex flex-wrap items-center gap-4">
                            <a
                                href={sourceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="vj-hit-44 min-h-[36px] inline-flex items-center gap-1.5 hover:text-vj-text transition-colors rounded-vj-sm px-1"
                                title="Ver archivo fuente en GitHub"
                            >
                                <FontAwesomeIcon icon={faGithub} className="text-sm" aria-hidden="true" />
                                <span>Ver fuente Markdown</span>
                            </a>

                            <span className="text-vj-border select-none" aria-hidden="true">•</span>

                            <a
                                href={historyUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="vj-hit-44 min-h-[36px] inline-flex items-center gap-1.5 hover:text-vj-text transition-colors rounded-vj-sm px-1"
                                title="Historial de revisiones del documento"
                            >
                                <FontAwesomeIcon icon={faCodeCommit} className="text-xs text-vj-cyan" aria-hidden="true" />
                                <span>Historial de cambios</span>
                            </a>
                        </div>

                        <span className="font-mono text-xs text-vj-muted truncate max-w-xs">
                            {relativePath}
                        </span>
                    </div>
                </div>
            </div>
        </section>
    );
};

export default DocContributions;

