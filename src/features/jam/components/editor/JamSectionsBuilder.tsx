import { h } from 'preact';
import { useState } from 'preact/hooks';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faArrowDown,
    faArrowUp,
    faChevronDown,
    faChevronUp,
    faCopy,
    faEye,
    faEyeSlash,
    faPlus,
    faTrash,
} from '@fortawesome/free-solid-svg-icons';
import {
    JAM_SECTION_CATALOG,
    createDefaultSection,
    type JamSectionCategory,
} from '../../jamTemplates';
import type { JamSectionBlock } from '../../types';
import { JAM_CARD_CLASS, JAM_HINT_CLASS } from './jamFormStyles';
import JamSectionItemEditor from './JamSectionItemEditor';

interface JamSectionsBuilderProps {
    sections: JamSectionBlock[];
    onChange: (next: JamSectionBlock[]) => void;
}

const CATEGORY_LABELS: Record<JamSectionCategory, string> = {
    structure: 'Estructura',
    content: 'Contenido',
    logistics: 'Logística GGJ',
    community: 'Comunidad y juegos',
};

const TYPE_LABEL_MAP = new Map(JAM_SECTION_CATALOG.map((entry) => [entry.type, entry.label]));

function getSectionSummary(section: JamSectionBlock): string {
    if ('title' in section && section.title) return section.title;
    if (section.type === 'countdown' && section.label) return section.label;
    if (section.type === 'venue' && section.venueName) return section.venueName;
    if (section.type === 'hero') return 'Usa los metadatos de Identidad y fechas';
    return TYPE_LABEL_MAP.get(section.type) ?? section.type;
}

const JamSectionsBuilder = ({ sections, onChange }: JamSectionsBuilderProps) => {
    const [expandedIds, setExpandedIds] = useState<Set<string>>(() => {
        const firstEditable = sections.find((s) => s.type !== 'hero');
        return new Set(firstEditable ? [firstEditable.id] : []);
    });
    const [pickerOpen, setPickerOpen] = useState(false);

    const toggleExpand = (id: string) => {
        setExpandedIds((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    const handleMove = (index: number, dir: -1 | 1) => {
        const target = index + dir;
        if (target < 0 || target >= sections.length) return;
        const next = [...sections];
        const [moved] = next.splice(index, 1);
        next.splice(target, 0, moved);
        onChange(next);
    };

    const handleToggleEnabled = (index: number) => {
        const next = [...sections];
        const current = next[index];
        next[index] = { ...current, enabled: current.enabled === false };
        onChange(next);
    };

    const handleDuplicate = (index: number) => {
        const source = sections[index];
        const clone = JSON.parse(JSON.stringify(source)) as JamSectionBlock;
        const created = createDefaultSection(
            source.type,
            sections.map((s) => s.id)
        );
        clone.id = created.id;
        const next = [...sections];
        next.splice(index + 1, 0, clone);
        onChange(next);
        setExpandedIds((prev) => new Set(prev).add(clone.id));
    };

    const handleRemove = (index: number) => {
        const removed = sections[index];
        onChange(sections.filter((_, i) => i !== index));
        setExpandedIds((prev) => {
            const next = new Set(prev);
            next.delete(removed.id);
            return next;
        });
    };

    const handleAddSection = (type: JamSectionBlock['type']) => {
        const created = createDefaultSection(
            type,
            sections.map((s) => s.id)
        );
        onChange([...sections, created]);
        setExpandedIds((prev) => new Set(prev).add(created.id));
        setPickerOpen(false);
    };

    const handleUpdateSection = (index: number, updated: JamSectionBlock) => {
        const next = [...sections];
        next[index] = updated;
        onChange(next);
    };

    const categories: JamSectionCategory[] = ['structure', 'content', 'logistics', 'community'];

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h2 className="text-base font-semibold text-vj-text">
                        Segmentos de la página ({sections.length})
                    </h2>
                    <p className={JAM_HINT_CLASS}>
                        Reordena, oculta o edita cada bloque. La vista previa se actualiza al instante.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={() => setPickerOpen((prev) => !prev)}
                    className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-vj-sm bg-vj-yellow text-vj-ink text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer"
                >
                    <FontAwesomeIcon icon={faPlus} className="text-xs" aria-hidden="true" />
                    <span>{pickerOpen ? 'Cerrar catálogo' : 'Añadir segmento'}</span>
                </button>
            </div>

            {pickerOpen && (
                <section className={JAM_CARD_CLASS} aria-label="Catálogo de segmentos">
                    <div className="space-y-4">
                        {categories.map((cat) => {
                            const entries = JAM_SECTION_CATALOG.filter((e) => e.category === cat);
                            return (
                                <div key={cat} className="space-y-2">
                                    <h3 className="text-xs font-bold text-vj-cyan tracking-[0.01em]">
                                        {CATEGORY_LABELS[cat]}
                                    </h3>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                                        {entries.map((entry) => (
                                            <button
                                                key={entry.type}
                                                type="button"
                                                onClick={() => handleAddSection(entry.type)}
                                                className="text-left rounded-vj-sm border border-vj-border bg-vj-bg-deep hover:border-vj-yellow p-3 transition-colors cursor-pointer space-y-1"
                                            >
                                                <div className="text-xs font-semibold text-vj-text">
                                                    + {entry.label}
                                                </div>
                                                <div className="text-xs text-vj-muted leading-snug">
                                                    {entry.description}
                                                </div>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </section>
            )}

            {sections.length === 0 ? (
                <div className="rounded-vj border border-dashed border-vj-border bg-vj-surface p-10 text-center space-y-3">
                    <p className="text-sm text-vj-text-soft">
                        Esta página aún no tiene segmentos. Añade el primero desde el botón superior.
                    </p>
                </div>
            ) : (
                <div className="space-y-3">
                    {sections.map((section, index) => {
                        const isExpanded = expandedIds.has(section.id);
                        const isEnabled = section.enabled !== false;
                        const label = TYPE_LABEL_MAP.get(section.type) ?? section.type;
                        const summary = getSectionSummary(section);

                        return (
                            <div
                                key={section.id}
                                className={`rounded-vj border bg-vj-surface transition-colors ${
                                    isEnabled
                                        ? 'border-vj-border'
                                        : 'border-vj-hairline opacity-75'
                                }`}
                            >
                                <div className="flex flex-wrap items-center justify-between gap-2 p-3.5 sm:p-4">
                                    <button
                                        type="button"
                                        onClick={() => toggleExpand(section.id)}
                                        aria-expanded={isExpanded}
                                        className="flex-1 min-w-[200px] flex items-center gap-3 text-left cursor-pointer"
                                    >
                                        <span className="inline-flex items-center justify-center w-7 h-7 rounded-vj-sm bg-vj-bg-deep border border-vj-border text-xs font-mono text-vj-muted shrink-0">
                                            {index + 1}
                                        </span>
                                        <div className="min-w-0">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="text-sm font-semibold text-vj-text truncate">
                                                    {label}
                                                </span>
                                                <code className="text-xs font-mono text-vj-muted">
                                                    #{section.id}
                                                </code>
                                                {!isEnabled && (
                                                    <span className="px-2 py-0.5 rounded-vj-sm border border-vj-border bg-vj-surface-2 text-xs text-vj-muted font-semibold">
                                                        Oculto
                                                    </span>
                                                )}
                                            </div>
                                            {summary !== label && (
                                                <div className="text-xs text-vj-text-soft truncate">
                                                    {summary}
                                                </div>
                                            )}
                                        </div>
                                    </button>

                                    <div className="flex items-center gap-1 shrink-0">
                                        <button
                                            type="button"
                                            disabled={index === 0}
                                            onClick={() => handleMove(index, -1)}
                                            aria-label={`Mover segmento ${label} arriba`}
                                            className="min-h-[36px] min-w-[36px] vj-hit-44 rounded-vj-sm border border-vj-border bg-vj-surface-2 text-vj-text-soft hover:text-vj-text disabled:opacity-35 inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                                        >
                                            <FontAwesomeIcon icon={faArrowUp} className="text-xs" aria-hidden="true" />
                                        </button>
                                        <button
                                            type="button"
                                            disabled={index === sections.length - 1}
                                            onClick={() => handleMove(index, 1)}
                                            aria-label={`Mover segmento ${label} abajo`}
                                            className="min-h-[36px] min-w-[36px] vj-hit-44 rounded-vj-sm border border-vj-border bg-vj-surface-2 text-vj-text-soft hover:text-vj-text disabled:opacity-35 inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                                        >
                                            <FontAwesomeIcon icon={faArrowDown} className="text-xs" aria-hidden="true" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleToggleEnabled(index)}
                                            aria-label={
                                                isEnabled
                                                    ? `Ocultar segmento ${label}`
                                                    : `Mostrar segmento ${label}`
                                            }
                                            title={isEnabled ? 'Ocultar segmento' : 'Mostrar segmento'}
                                            className="min-h-[36px] min-w-[36px] vj-hit-44 rounded-vj-sm border border-vj-border bg-vj-surface-2 text-vj-text-soft hover:text-vj-yellow inline-flex items-center justify-center cursor-pointer"
                                        >
                                            <FontAwesomeIcon
                                                icon={isEnabled ? faEye : faEyeSlash}
                                                className="text-xs"
                                                aria-hidden="true"
                                            />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleDuplicate(index)}
                                            aria-label={`Duplicar segmento ${label}`}
                                            title="Duplicar segmento"
                                            className="min-h-[36px] min-w-[36px] vj-hit-44 rounded-vj-sm border border-vj-border bg-vj-surface-2 text-vj-text-soft hover:text-vj-cyan inline-flex items-center justify-center cursor-pointer"
                                        >
                                            <FontAwesomeIcon icon={faCopy} className="text-xs" aria-hidden="true" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleRemove(index)}
                                            aria-label={`Eliminar segmento ${label}`}
                                            title="Eliminar segmento"
                                            className="min-h-[36px] min-w-[36px] vj-hit-44 rounded-vj-sm border border-vj-red/40 bg-vj-red/10 text-vj-red hover:bg-vj-red/20 inline-flex items-center justify-center cursor-pointer"
                                        >
                                            <FontAwesomeIcon icon={faTrash} className="text-xs" aria-hidden="true" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => toggleExpand(section.id)}
                                            aria-label={isExpanded ? 'Contraer segmento' : 'Expandir segmento'}
                                            className="min-h-[36px] min-w-[36px] vj-hit-44 rounded-vj-sm border border-vj-border bg-vj-surface-2 text-vj-text-soft hover:text-vj-text inline-flex items-center justify-center cursor-pointer"
                                        >
                                            <FontAwesomeIcon
                                                icon={isExpanded ? faChevronUp : faChevronDown}
                                                className="text-xs"
                                                aria-hidden="true"
                                            />
                                        </button>
                                    </div>
                                </div>

                                {isExpanded && (
                                    <div className="px-4 pb-4 pt-3 border-t border-vj-hairline">
                                        <JamSectionItemEditor
                                            section={section}
                                            onUpdate={(updated) => handleUpdateSection(index, updated)}
                                        />
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

export default JamSectionsBuilder;
