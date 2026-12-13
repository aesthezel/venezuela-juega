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
            <div className="relative overflow-hidden rounded-vj border border-vj-border bg-vj-surface p-6 sm:p-8 shadow-sm">
                {/* Glow decorativo de fondo */}
                <div
                    className="absolute -top-16 -right-16 w-48 h-48 rounded-full pointer-events-none opacity-20 blur-3xl"
                    style={{ background: article.accentColor || '#22D3EE' }}
                    aria-hidden="true"
                />

                <div className="relative flex flex-col gap-6">
                    {/* Encabezado */}
                    <div className="flex flex-col gap-2">
                        <div className="flex items-center gap-2">
                            <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-widest px-2.5 py-1 rounded-vj-sm border border-vj-cyan/45 bg-vj-cyan/15 text-vj-cyan">
                                <FontAwesomeIcon icon={faBookOpenReader} className="text-xs" aria-hidden="true" />
                                <span>Erratas y Colaboración Abierta</span>
                            </span>
                        </div>

                        <h2
                            id="contributions-heading"
                            className="text-xl sm:text-2xl font-black text-vj-text leading-tight"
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
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        {/* Botón 1: Pull Request directo en GitHub */}
                        <a
                            href={editUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="group min-h-[44px] flex items-start gap-3.5 rounded-vj-sm border border-vj-cyan/45 bg-vj-cyan/10 hover:bg-vj-cyan/20 p-4 transition-all duration-200 hover:-translate-y-0.5"
                        >
                            <div className="w-10 h-10 rounded-vj-sm bg-vj-cyan/20 border border-vj-cyan/35 flex items-center justify-center text-vj-cyan text-base flex-shrink-0 group-hover:scale-105 transition-transform" aria-hidden="true">
                                <FontAwesomeIcon icon={faCodePullRequest} aria-hidden="true" />
                            </div>
                            <div className="flex flex-col min-w-0">
                                <span className="font-bold text-sm text-vj-text group-hover:text-vj-cyan transition-colors flex items-center gap-1.5">
                                    <span>Sugerir cambio con Pull Request</span>
                                    <FontAwesomeIcon
                                        icon={faArrowUpRightFromSquare}
                                        aria-hidden="true"
                                        className="text-xs text-vj-cyan"
                                    />
                                </span>
                                <span className="text-xs text-vj-text-soft leading-snug mt-0.5">
                                    Edita este archivo <code className="text-xs font-mono text-vj-cyan">.md</code> en GitHub y abre tu propuesta.
                                </span>
                            </div>
                        </a>

                        {/* Botón 2: Reportar Errata (Issue) */}
                        <a
                            href={issueUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="group min-h-[44px] flex items-start gap-3.5 rounded-vj-sm border border-vj-border bg-vj-surface-2 hover:border-vj-yellow p-4 transition-all duration-200 hover:-translate-y-0.5"
                        >
                            <div className="w-10 h-10 rounded-vj-sm bg-vj-surface border border-vj-border flex items-center justify-center text-vj-yellow text-base flex-shrink-0 group-hover:scale-105 transition-transform" aria-hidden="true">
                                <FontAwesomeIcon icon={faBug} aria-hidden="true" />
                            </div>
                            <div className="flex flex-col min-w-0">
                                <span className="font-bold text-sm text-vj-text group-hover:text-vj-yellow transition-colors flex items-center gap-1.5">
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

