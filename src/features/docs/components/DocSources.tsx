import { h } from 'preact';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowUpRightFromSquare, faBookmark } from '@fortawesome/free-solid-svg-icons';
import type { DocSource } from '../types';

interface DocSourcesProps {
    sources: DocSource[];
}

const DocSources = ({ sources }: DocSourcesProps) => {
    if (!sources.length) return null;

    return (
        <section className="mt-14 pt-8 border-t border-vj-border">
            <h2 className="text-xl font-semibold text-vj-text flex items-center gap-3 mb-5">
                <span className="w-9 h-9 rounded-vj-sm bg-vj-surface-2 border border-vj-border flex items-center justify-center text-vj-cyan text-sm" aria-hidden="true">
                    <FontAwesomeIcon icon={faBookmark} aria-hidden="true" />
                </span>
                <span>Fuentes y referencias</span>
            </h2>
            <ul className="flex flex-col gap-2">
                {sources.map((source) => (
                    <li key={source.url}>
                        <a
                            href={source.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="group min-h-[44px] flex items-center gap-3 rounded-vj-sm border border-vj-border bg-vj-surface px-4 py-3 text-sm text-vj-text-soft hover:text-vj-text hover:border-vj-cyan transition-colors"
                        >
                            <FontAwesomeIcon
                                icon={faArrowUpRightFromSquare}
                                aria-hidden="true"
                                className="text-xs text-vj-muted group-hover:text-vj-cyan transition-colors"
                            />
                            <span className="flex-1 min-w-0">{source.label}</span>
                            <span className="hidden sm:block text-xs font-mono text-vj-muted truncate max-w-[240px]">
                                {source.url}
                            </span>
                        </a>
                    </li>
                ))}
            </ul>
        </section>
    );
};

export default DocSources;
