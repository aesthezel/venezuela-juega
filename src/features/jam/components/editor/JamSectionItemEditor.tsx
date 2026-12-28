import { h } from 'preact';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faArrowDown,
    faArrowUp,
    faPlus,
    faTrash,
} from '@fortawesome/free-solid-svg-icons';
import {
    isoToLocalDateTimeInput,
    localDateTimeInputToVeIso,
} from '../../jamTemplates';
import type { JamCustomSection, JamSectionBlock } from '../../types';
import {
    JAM_HINT_CLASS,
    JAM_INPUT_COMPACT_CLASS,
    JAM_LABEL_CLASS,
    JAM_SELECT_CLASS,
    JAM_TEXTAREA_CLASS,
} from './jamFormStyles';

interface JamSectionItemEditorProps {
    section: JamSectionBlock;
    onUpdate: (next: JamSectionBlock) => void;
}

function moveItem<T>(items: T[], index: number, dir: -1 | 1): T[] {
    const target = index + dir;
    if (target < 0 || target >= items.length) return items;
    const copy = [...items];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    return copy;
}

const isSafePreviewHttps = (url?: string): boolean =>
    Boolean(url && (/^https:\/\//i.test(url.trim()) || url.trim().startsWith('/')));

const ArrayItemControls = ({
    index,
    total,
    onMove,
    onRemove,
    itemLabel,
}: {
    index: number;
    total: number;
    onMove: (dir: -1 | 1) => void;
    onRemove: () => void;
    itemLabel: string;
}) => (
    <div className="flex items-center gap-1 shrink-0">
        <button
            type="button"
            disabled={index === 0}
            onClick={() => onMove(-1)}
            aria-label={`Subir ${itemLabel} ${index + 1}`}
            className="min-h-[32px] min-w-[32px] vj-hit-44 rounded-vj-sm border border-vj-border bg-vj-surface text-vj-text-soft hover:text-vj-text disabled:opacity-35 inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
        >
            <FontAwesomeIcon icon={faArrowUp} className="text-xs" aria-hidden="true" />
        </button>
        <button
            type="button"
            disabled={index === total - 1}
            onClick={() => onMove(1)}
            aria-label={`Bajar ${itemLabel} ${index + 1}`}
            className="min-h-[32px] min-w-[32px] vj-hit-44 rounded-vj-sm border border-vj-border bg-vj-surface text-vj-text-soft hover:text-vj-text disabled:opacity-35 inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
        >
            <FontAwesomeIcon icon={faArrowDown} className="text-xs" aria-hidden="true" />
        </button>
        <button
            type="button"
            onClick={onRemove}
            aria-label={`Eliminar ${itemLabel} ${index + 1}`}
            className="min-h-[32px] min-w-[32px] vj-hit-44 rounded-vj-sm border border-vj-red/40 bg-vj-red/10 text-vj-red hover:bg-vj-red/20 inline-flex items-center justify-center cursor-pointer"
        >
            <FontAwesomeIcon icon={faTrash} className="text-xs" aria-hidden="true" />
        </button>
    </div>
);

const ThemeSelect = ({
    value,
    onChange,
}: {
    value: JamCustomSection['theme'];
    onChange: (theme: JamCustomSection['theme']) => void;
}) => (
    <div className="space-y-1">
        <label className={JAM_LABEL_CLASS}>Fondo del segmento</label>
        <select
            value={value || 'base-100'}
            onChange={(e) =>
                onChange((e.currentTarget as HTMLSelectElement).value as JamCustomSection['theme'])
            }
            className={JAM_SELECT_CLASS}
        >
            <option value="base-100">Principal oscuro</option>
            <option value="base-200">Superficie suave</option>
            <option value="base-300">Contraste medio</option>
            <option value="neutral">Profundo (Deep)</option>
        </select>
    </div>
);

const JamSectionItemEditor = ({ section, onUpdate }: JamSectionItemEditorProps) => {
    switch (section.type) {
        case 'hero':
            return (
                <p className={JAM_HINT_CLASS}>
                    La portada toma automáticamente el logo, imagen/gradiente, título, fechas, estado y botones configurados en la pestaña <strong>Identidad y fechas</strong>.
                </p>
            );

        case 'countdown':
            return (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                        <label className={JAM_LABEL_CLASS}>Etiqueta</label>
                        <input
                            type="text"
                            value={section.label || ''}
                            onInput={(e) =>
                                onUpdate({
                                    ...section,
                                    label: (e.currentTarget as HTMLInputElement).value,
                                })
                            }
                            placeholder="para el inicio"
                            className={JAM_INPUT_COMPACT_CLASS}
                        />
                    </div>
                    <div className="space-y-1">
                        <label className={JAM_LABEL_CLASS}>
                            Fecha objetivo personalizada (opcional)
                        </label>
                        <input
                            type="datetime-local"
                            value={isoToLocalDateTimeInput(section.targetDate)}
                            onInput={(e) =>
                                onUpdate({
                                    ...section,
                                    targetDate: localDateTimeInputToVeIso(
                                        (e.currentTarget as HTMLInputElement).value
                                    ),
                                })
                            }
                            className={JAM_INPUT_COMPACT_CLASS}
                        />
                    </div>
                </div>
            );

        case 'games':
            return (
                <div className="space-y-3">
                    <p className={JAM_HINT_CLASS}>
                        Los videojuegos se resuelven automáticamente según el <strong>UID de sede</strong> y la <strong>edición</strong>. Puedes personalizar aquí el título y subtítulo del bloque.
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                            <label className={JAM_LABEL_CLASS}>Título</label>
                            <input
                                type="text"
                                value={section.title || ''}
                                onInput={(e) =>
                                    onUpdate({
                                        ...section,
                                        title: (e.currentTarget as HTMLInputElement).value,
                                    })
                                }
                                placeholder="Juegos de esta edición"
                                className={JAM_INPUT_COMPACT_CLASS}
                            />
                        </div>
                        <div className="space-y-1">
                            <label className={JAM_LABEL_CLASS}>Subtítulo</label>
                            <input
                                type="text"
                                value={section.subtitle || ''}
                                onInput={(e) =>
                                    onUpdate({
                                        ...section,
                                        subtitle: (e.currentTarget as HTMLInputElement).value,
                                    })
                                }
                                placeholder="Prototipos creados durante la jam"
                                className={JAM_INPUT_COMPACT_CLASS}
                            />
                        </div>
                    </div>
                </div>
            );

        case 'stats': {
            const items = section.items ?? [];
            return (
                <div className="space-y-3">
                    <div className="space-y-1">
                        <label className={JAM_LABEL_CLASS}>Título superior (opcional)</label>
                        <input
                            type="text"
                            value={section.title || ''}
                            onInput={(e) =>
                                onUpdate({
                                    ...section,
                                    title: (e.currentTarget as HTMLInputElement).value,
                                })
                            }
                            placeholder="EN NÚMEROS"
                            className={JAM_INPUT_COMPACT_CLASS}
                        />
                    </div>
                    <div className="space-y-2">
                        {items.map((item, idx) => (
                            <div
                                key={idx}
                                className="rounded-vj-sm border border-vj-border bg-vj-bg-deep p-3 flex flex-col sm:flex-row gap-2 sm:items-end"
                            >
                                <div className="flex-1 space-y-1">
                                    <label className={JAM_LABEL_CLASS}>Etiqueta</label>
                                    <input
                                        type="text"
                                        value={item.label}
                                        onInput={(e) => {
                                            const next = [...items];
                                            next[idx] = {
                                                ...item,
                                                label: (e.currentTarget as HTMLInputElement).value,
                                            };
                                            onUpdate({ ...section, items: next });
                                        }}
                                        className={JAM_INPUT_COMPACT_CLASS}
                                    />
                                </div>
                                <div className="w-full sm:w-28 space-y-1">
                                    <label className={JAM_LABEL_CLASS}>Valor</label>
                                    <input
                                        type="number"
                                        min="0"
                                        value={item.value}
                                        onInput={(e) => {
                                            const next = [...items];
                                            next[idx] = {
                                                ...item,
                                                value:
                                                    Number((e.currentTarget as HTMLInputElement).value) ||
                                                    0,
                                            };
                                            onUpdate({ ...section, items: next });
                                        }}
                                        className={JAM_INPUT_COMPACT_CLASS}
                                    />
                                </div>
                                <div className="w-full sm:w-20 space-y-1">
                                    <label className={JAM_LABEL_CLASS}>Sufijo</label>
                                    <input
                                        type="text"
                                        value={item.suffix ?? '+'}
                                        onInput={(e) => {
                                            const next = [...items];
                                            next[idx] = {
                                                ...item,
                                                suffix: (e.currentTarget as HTMLInputElement).value,
                                            };
                                            onUpdate({ ...section, items: next });
                                        }}
                                        className={JAM_INPUT_COMPACT_CLASS}
                                    />
                                </div>
                                <ArrayItemControls
                                    index={idx}
                                    total={items.length}
                                    itemLabel="métrica"
                                    onMove={(d) => onUpdate({ ...section, items: moveItem(items, idx, d) })}
                                    onRemove={() =>
                                        onUpdate({
                                            ...section,
                                            items: items.filter((_, i) => i !== idx),
                                        })
                                    }
                                />
                            </div>
                        ))}
                    </div>
                    <button
                        type="button"
                        onClick={() =>
                            onUpdate({
                                ...section,
                                items: [...items, { label: 'Nueva métrica', value: 10, suffix: '+' }],
                            })
                        }
                        className="inline-flex items-center gap-2 min-h-[38px] px-3 rounded-vj-sm border border-vj-cyan/45 bg-vj-cyan/10 text-vj-cyan text-xs font-semibold hover:bg-vj-cyan/20 cursor-pointer"
                    >
                        <FontAwesomeIcon icon={faPlus} className="text-xs" aria-hidden="true" />
                        <span>Añadir métrica</span>
                    </button>
                </div>
            );
        }

        case 'about': {
            const items = section.items ?? [];
            return (
                <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="space-y-1">
                            <label className={JAM_LABEL_CLASS}>Título</label>
                            <input
                                type="text"
                                value={section.title || ''}
                                onInput={(e) =>
                                    onUpdate({
                                        ...section,
                                        title: (e.currentTarget as HTMLInputElement).value,
                                    })
                                }
                                placeholder="Acerca de esta jam"
                                className={JAM_INPUT_COMPACT_CLASS}
                            />
                        </div>
                        <div className="space-y-1">
                            <label className={JAM_LABEL_CLASS}>Subtítulo</label>
                            <input
                                type="text"
                                value={section.subtitle || ''}
                                onInput={(e) =>
                                    onUpdate({
                                        ...section,
                                        subtitle: (e.currentTarget as HTMLInputElement).value,
                                    })
                                }
                                className={JAM_INPUT_COMPACT_CLASS}
                            />
                        </div>
                        <div className="space-y-1">
                            <label className={JAM_LABEL_CLASS}>Badge (opcional)</label>
                            <input
                                type="text"
                                value={section.badge || ''}
                                onInput={(e) =>
                                    onUpdate({
                                        ...section,
                                        badge: (e.currentTarget as HTMLInputElement).value,
                                    })
                                }
                                className={JAM_INPUT_COMPACT_CLASS}
                            />
                        </div>
                    </div>

                    <div className="space-y-2">
                        {items.map((item, idx) => (
                            <div
                                key={idx}
                                className="rounded-vj-sm border border-vj-border bg-vj-bg-deep p-3 space-y-2"
                            >
                                <div className="flex flex-wrap gap-2 items-end">
                                    <div className="w-20 space-y-1">
                                        <label className={JAM_LABEL_CLASS}>Emoji</label>
                                        <input
                                            type="text"
                                            value={item.icon || ''}
                                            onInput={(e) => {
                                                const next = [...items];
                                                next[idx] = {
                                                    ...item,
                                                    icon: (e.currentTarget as HTMLInputElement).value,
                                                };
                                                onUpdate({ ...section, items: next });
                                            }}
                                            className={JAM_INPUT_COMPACT_CLASS}
                                        />
                                    </div>
                                    <div className="flex-1 min-w-[180px] space-y-1">
                                        <label className={JAM_LABEL_CLASS}>Título de tarjeta</label>
                                        <input
                                            type="text"
                                            value={item.title}
                                            onInput={(e) => {
                                                const next = [...items];
                                                next[idx] = {
                                                    ...item,
                                                    title: (e.currentTarget as HTMLInputElement).value,
                                                };
                                                onUpdate({ ...section, items: next });
                                            }}
                                            className={JAM_INPUT_COMPACT_CLASS}
                                        />
                                    </div>
                                    <ArrayItemControls
                                        index={idx}
                                        total={items.length}
                                        itemLabel="objetivo"
                                        onMove={(d) => onUpdate({ ...section, items: moveItem(items, idx, d) })}
                                        onRemove={() =>
                                            onUpdate({
                                                ...section,
                                                items: items.filter((_, i) => i !== idx),
                                            })
                                        }
                                    />
                                </div>
                                <textarea
                                    rows={2}
                                    value={item.description}
                                    onInput={(e) => {
                                        const next = [...items];
                                        next[idx] = {
                                            ...item,
                                            description: (e.currentTarget as HTMLTextAreaElement).value,
                                        };
                                        onUpdate({ ...section, items: next });
                                    }}
                                    placeholder="Descripción (soporta Markdown básico como **negrita** y [enlaces](https://...))"
                                    className={JAM_TEXTAREA_CLASS}
                                />
                            </div>
                        ))}
                    </div>

                    <button
                        type="button"
                        onClick={() =>
                            onUpdate({
                                ...section,
                                items: [
                                    ...items,
                                    { icon: '✨', title: 'Nuevo punto', description: '' },
                                ],
                            })
                        }
                        className="inline-flex items-center gap-2 min-h-[38px] px-3 rounded-vj-sm border border-vj-cyan/45 bg-vj-cyan/10 text-vj-cyan text-xs font-semibold hover:bg-vj-cyan/20 cursor-pointer"
                    >
                        <FontAwesomeIcon icon={faPlus} className="text-xs" aria-hidden="true" />
                        <span>Añadir tarjeta</span>
                    </button>
                </div>
            );
        }

        case 'sponsors': {
            const items = section.items ?? [];
            return (
                <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                            <label className={JAM_LABEL_CLASS}>Título</label>
                            <input
                                type="text"
                                value={section.title || ''}
                                onInput={(e) =>
                                    onUpdate({
                                        ...section,
                                        title: (e.currentTarget as HTMLInputElement).value,
                                    })
                                }
                                placeholder="Sponsors y aliados"
                                className={JAM_INPUT_COMPACT_CLASS}
                            />
                        </div>
                        <div className="space-y-1">
                            <label className={JAM_LABEL_CLASS}>Subtítulo (opcional)</label>
                            <input
                                type="text"
                                value={section.subtitle || ''}
                                onInput={(e) =>
                                    onUpdate({
                                        ...section,
                                        subtitle: (e.currentTarget as HTMLInputElement).value,
                                    })
                                }
                                className={JAM_INPUT_COMPACT_CLASS}
                            />
                        </div>
                    </div>

                    <div className="space-y-2">
                        {items.map((item, idx) => (
                            <div
                                key={idx}
                                className="rounded-vj-sm border border-vj-border bg-vj-bg-deep p-3 space-y-2"
                            >
                                <div className="flex flex-wrap gap-2 items-end">
                                    <div className="flex-1 min-w-[160px] space-y-1">
                                        <label className={JAM_LABEL_CLASS}>Nombre</label>
                                        <input
                                            type="text"
                                            value={item.name}
                                            onInput={(e) => {
                                                const next = [...items];
                                                next[idx] = {
                                                    ...item,
                                                    name: (e.currentTarget as HTMLInputElement).value,
                                                };
                                                onUpdate({ ...section, items: next });
                                            }}
                                            className={JAM_INPUT_COMPACT_CLASS}
                                        />
                                    </div>
                                    <div className="w-24 space-y-1">
                                        <label className={JAM_LABEL_CLASS}>Alto (px)</label>
                                        <input
                                            type="number"
                                            min="16"
                                            max="400"
                                            value={item.height ?? 48}
                                            onInput={(e) => {
                                                const next = [...items];
                                                next[idx] = {
                                                    ...item,
                                                    height:
                                                        Number((e.currentTarget as HTMLInputElement).value) ||
                                                        undefined,
                                                };
                                                onUpdate({ ...section, items: next });
                                            }}
                                            className={JAM_INPUT_COMPACT_CLASS}
                                        />
                                    </div>
                                    <ArrayItemControls
                                        index={idx}
                                        total={items.length}
                                        itemLabel="sponsor"
                                        onMove={(d) => onUpdate({ ...section, items: moveItem(items, idx, d) })}
                                        onRemove={() =>
                                            onUpdate({
                                                ...section,
                                                items: items.filter((_, i) => i !== idx),
                                            })
                                        }
                                    />
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    <div className="space-y-1">
                                        <label className={JAM_LABEL_CLASS}>URL del logo *</label>
                                        <input
                                            type="url"
                                            value={item.logo}
                                            onInput={(e) => {
                                                const next = [...items];
                                                next[idx] = {
                                                    ...item,
                                                    logo: (e.currentTarget as HTMLInputElement).value,
                                                };
                                                onUpdate({ ...section, items: next });
                                            }}
                                            placeholder="https://..."
                                            className={JAM_INPUT_COMPACT_CLASS}
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <label className={JAM_LABEL_CLASS}>Sitio web (opcional)</label>
                                        <input
                                            type="url"
                                            value={item.url || ''}
                                            onInput={(e) => {
                                                const next = [...items];
                                                next[idx] = {
                                                    ...item,
                                                    url: (e.currentTarget as HTMLInputElement).value,
                                                };
                                                onUpdate({ ...section, items: next });
                                            }}
                                            placeholder="https://..."
                                            className={JAM_INPUT_COMPACT_CLASS}
                                        />
                                    </div>
                                </div>
                                {isSafePreviewHttps(item.logo) && (
                                    <div className="h-14 rounded-vj-sm border border-vj-hairline bg-vj-surface p-2 flex items-center">
                                        <img
                                            src={item.logo}
                                            alt={item.name || 'Sponsor'}
                                            className="max-h-full w-auto object-contain"
                                        />
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>

                    <button
                        type="button"
                        onClick={() =>
                            onUpdate({
                                ...section,
                                items: [...items, { name: '', logo: '', url: '' }],
                            })
                        }
                        className="inline-flex items-center gap-2 min-h-[38px] px-3 rounded-vj-sm border border-vj-cyan/45 bg-vj-cyan/10 text-vj-cyan text-xs font-semibold hover:bg-vj-cyan/20 cursor-pointer"
                    >
                        <FontAwesomeIcon icon={faPlus} className="text-xs" aria-hidden="true" />
                        <span>Añadir sponsor / aliado</span>
                    </button>
                </div>
            );
        }

        case 'prizes': {
            const items = section.items ?? [];
            return (
                <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                            <label className={JAM_LABEL_CLASS}>Título</label>
                            <input
                                type="text"
                                value={section.title || ''}
                                onInput={(e) =>
                                    onUpdate({
                                        ...section,
                                        title: (e.currentTarget as HTMLInputElement).value,
                                    })
                                }
                                placeholder="Categorías de premios"
                                className={JAM_INPUT_COMPACT_CLASS}
                            />
                        </div>
                        <div className="space-y-1">
                            <label className={JAM_LABEL_CLASS}>Subtítulo</label>
                            <input
                                type="text"
                                value={section.subtitle || ''}
                                onInput={(e) =>
                                    onUpdate({
                                        ...section,
                                        subtitle: (e.currentTarget as HTMLInputElement).value,
                                    })
                                }
                                className={JAM_INPUT_COMPACT_CLASS}
                            />
                        </div>
                    </div>

                    <div className="space-y-2">
                        {items.map((item, idx) => (
                            <div
                                key={idx}
                                className="rounded-vj-sm border border-vj-border bg-vj-bg-deep p-3 space-y-2"
                            >
                                <div className="flex flex-wrap gap-2 items-end">
                                    <div className="w-20 space-y-1">
                                        <label className={JAM_LABEL_CLASS}>Emoji</label>
                                        <input
                                            type="text"
                                            value={item.emoji}
                                            onInput={(e) => {
                                                const next = [...items];
                                                next[idx] = {
                                                    ...item,
                                                    emoji: (e.currentTarget as HTMLInputElement).value,
                                                };
                                                onUpdate({ ...section, items: next });
                                            }}
                                            className={JAM_INPUT_COMPACT_CLASS}
                                        />
                                    </div>
                                    <div className="flex-1 min-w-[160px] space-y-1">
                                        <label className={JAM_LABEL_CLASS}>Categoría</label>
                                        <input
                                            type="text"
                                            value={item.category}
                                            onInput={(e) => {
                                                const next = [...items];
                                                next[idx] = {
                                                    ...item,
                                                    category: (e.currentTarget as HTMLInputElement).value,
                                                };
                                                onUpdate({ ...section, items: next });
                                            }}
                                            className={JAM_INPUT_COMPACT_CLASS}
                                        />
                                    </div>
                                    <div className="w-32 space-y-1">
                                        <label className={JAM_LABEL_CLASS}>Tono</label>
                                        <select
                                            value={item.color || 'warning'}
                                            onChange={(e) => {
                                                const next = [...items];
                                                next[idx] = {
                                                    ...item,
                                                    color: (e.currentTarget as HTMLSelectElement).value,
                                                };
                                                onUpdate({ ...section, items: next });
                                            }}
                                            className={JAM_SELECT_CLASS}
                                        >
                                            <option value="warning">Amarillo</option>
                                            <option value="info">Cian</option>
                                            <option value="success">Verde</option>
                                            <option value="secondary">Rojo</option>
                                            <option value="accent">Acento</option>
                                        </select>
                                    </div>
                                    <ArrayItemControls
                                        index={idx}
                                        total={items.length}
                                        itemLabel="premio"
                                        onMove={(d) => onUpdate({ ...section, items: moveItem(items, idx, d) })}
                                        onRemove={() =>
                                            onUpdate({
                                                ...section,
                                                items: items.filter((_, i) => i !== idx),
                                            })
                                        }
                                    />
                                </div>
                                <textarea
                                    rows={2}
                                    value={item.description || ''}
                                    onInput={(e) => {
                                        const next = [...items];
                                        next[idx] = {
                                            ...item,
                                            description: (e.currentTarget as HTMLTextAreaElement).value,
                                        };
                                        onUpdate({ ...section, items: next });
                                    }}
                                    placeholder="Descripción del premio o reconocimiento"
                                    className={JAM_TEXTAREA_CLASS}
                                />
                            </div>
                        ))}
                    </div>

                    <button
                        type="button"
                        onClick={() =>
                            onUpdate({
                                ...section,
                                items: [
                                    ...items,
                                    { category: 'Nueva categoría', emoji: '🏆', color: 'warning', description: '' },
                                ],
                            })
                        }
                        className="inline-flex items-center gap-2 min-h-[38px] px-3 rounded-vj-sm border border-vj-cyan/45 bg-vj-cyan/10 text-vj-cyan text-xs font-semibold hover:bg-vj-cyan/20 cursor-pointer"
                    >
                        <FontAwesomeIcon icon={faPlus} className="text-xs" aria-hidden="true" />
                        <span>Añadir categoría</span>
                    </button>
                </div>
            );
        }

        case 'donation':
            return (
                <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                            <label className={JAM_LABEL_CLASS}>Título</label>
                            <input
                                type="text"
                                value={section.title || ''}
                                onInput={(e) =>
                                    onUpdate({
                                        ...section,
                                        title: (e.currentTarget as HTMLInputElement).value,
                                    })
                                }
                                placeholder="Evento benéfico"
                                className={JAM_INPUT_COMPACT_CLASS}
                            />
                        </div>
                        <div className="space-y-1">
                            <label className={JAM_LABEL_CLASS}>Texto del botón</label>
                            <input
                                type="text"
                                value={section.ctaLabel || ''}
                                onInput={(e) =>
                                    onUpdate({
                                        ...section,
                                        ctaLabel: (e.currentTarget as HTMLInputElement).value,
                                    })
                                }
                                placeholder="Dona ahora"
                                className={JAM_INPUT_COMPACT_CLASS}
                            />
                        </div>
                    </div>
                    <div className="space-y-1">
                        <label className={JAM_LABEL_CLASS}>Descripción de la causa</label>
                        <textarea
                            rows={3}
                            value={section.description || ''}
                            onInput={(e) =>
                                onUpdate({
                                    ...section,
                                    description: (e.currentTarget as HTMLTextAreaElement).value,
                                })
                            }
                            className={JAM_TEXTAREA_CLASS}
                        />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                            <label className={JAM_LABEL_CLASS}>URL de donación</label>
                            <input
                                type="url"
                                value={section.donationUrl || ''}
                                onInput={(e) =>
                                    onUpdate({
                                        ...section,
                                        donationUrl: (e.currentTarget as HTMLInputElement).value,
                                    })
                                }
                                placeholder="https://..."
                                className={JAM_INPUT_COMPACT_CLASS}
                            />
                        </div>
                        <div className="space-y-1">
                            <label className={JAM_LABEL_CLASS}>Meta (opcional)</label>
                            <input
                                type="text"
                                value={section.goal !== undefined ? String(section.goal) : ''}
                                onInput={(e) =>
                                    onUpdate({
                                        ...section,
                                        goal: (e.currentTarget as HTMLInputElement).value,
                                    })
                                }
                                placeholder="Ej: $2,000 USD"
                                className={JAM_INPUT_COMPACT_CLASS}
                            />
                        </div>
                    </div>
                    <div className="space-y-1">
                        <label className={JAM_LABEL_CLASS}>Imagen ilustrativa (opcional)</label>
                        <input
                            type="url"
                            value={section.imageUrl || ''}
                            onInput={(e) =>
                                onUpdate({
                                    ...section,
                                    imageUrl: (e.currentTarget as HTMLInputElement).value,
                                })
                            }
                            placeholder="https://..."
                            className={JAM_INPUT_COMPACT_CLASS}
                        />
                        {isSafePreviewHttps(section.imageUrl) && (
                            <div className="h-24 w-40 rounded-vj-sm border border-vj-border overflow-hidden mt-1">
                                <img
                                    src={section.imageUrl}
                                    alt="Vista previa de donación"
                                    className="w-full h-full object-cover"
                                />
                            </div>
                        )}
                    </div>
                </div>
            );

        case 'schedule': {
            const items = section.items ?? [];
            return (
                <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                            <label className={JAM_LABEL_CLASS}>Título</label>
                            <input
                                type="text"
                                value={section.title || ''}
                                onInput={(e) =>
                                    onUpdate({
                                        ...section,
                                        title: (e.currentTarget as HTMLInputElement).value,
                                    })
                                }
                                placeholder="Cronograma"
                                className={JAM_INPUT_COMPACT_CLASS}
                            />
                        </div>
                        <div className="space-y-1">
                            <label className={JAM_LABEL_CLASS}>Subtítulo (opcional)</label>
                            <input
                                type="text"
                                value={section.subtitle || ''}
                                onInput={(e) =>
                                    onUpdate({
                                        ...section,
                                        subtitle: (e.currentTarget as HTMLInputElement).value,
                                    })
                                }
                                className={JAM_INPUT_COMPACT_CLASS}
                            />
                        </div>
                    </div>

                    <div className="space-y-2">
                        {items.map((item, idx) => (
                            <div
                                key={idx}
                                className="rounded-vj-sm border border-vj-border bg-vj-bg-deep p-3 space-y-2"
                            >
                                <div className="flex flex-wrap gap-2 items-end">
                                    <div className="w-20 space-y-1">
                                        <label className={JAM_LABEL_CLASS}>Emoji</label>
                                        <input
                                            type="text"
                                            value={item.icon || ''}
                                            onInput={(e) => {
                                                const next = [...items];
                                                next[idx] = {
                                                    ...item,
                                                    icon: (e.currentTarget as HTMLInputElement).value,
                                                };
                                                onUpdate({ ...section, items: next });
                                            }}
                                            className={JAM_INPUT_COMPACT_CLASS}
                                        />
                                    </div>
                                    <div className="flex-1 min-w-[180px] space-y-1">
                                        <label className={JAM_LABEL_CLASS}>Nombre de la fase</label>
                                        <input
                                            type="text"
                                            value={item.label}
                                            onInput={(e) => {
                                                const next = [...items];
                                                next[idx] = {
                                                    ...item,
                                                    label: (e.currentTarget as HTMLInputElement).value,
                                                };
                                                onUpdate({ ...section, items: next });
                                            }}
                                            className={JAM_INPUT_COMPACT_CLASS}
                                        />
                                    </div>
                                    <ArrayItemControls
                                        index={idx}
                                        total={items.length}
                                        itemLabel="fase"
                                        onMove={(d) => onUpdate({ ...section, items: moveItem(items, idx, d) })}
                                        onRemove={() =>
                                            onUpdate({
                                                ...section,
                                                items: items.filter((_, i) => i !== idx),
                                            })
                                        }
                                    />
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    <div className="space-y-1">
                                        <label className={JAM_LABEL_CLASS}>Fecha inicio</label>
                                        <input
                                            type="datetime-local"
                                            value={isoToLocalDateTimeInput(
                                                typeof item.startDate === 'string'
                                                    ? item.startDate
                                                    : item.startDate?.toISOString()
                                            )}
                                            onInput={(e) => {
                                                const next = [...items];
                                                next[idx] = {
                                                    ...item,
                                                    startDate: localDateTimeInputToVeIso(
                                                        (e.currentTarget as HTMLInputElement).value
                                                    ),
                                                };
                                                onUpdate({ ...section, items: next });
                                            }}
                                            className={JAM_INPUT_COMPACT_CLASS}
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <label className={JAM_LABEL_CLASS}>Fecha cierre</label>
                                        <input
                                            type="datetime-local"
                                            value={isoToLocalDateTimeInput(
                                                typeof item.endDate === 'string'
                                                    ? item.endDate
                                                    : item.endDate?.toISOString()
                                            )}
                                            onInput={(e) => {
                                                const next = [...items];
                                                next[idx] = {
                                                    ...item,
                                                    endDate: localDateTimeInputToVeIso(
                                                        (e.currentTarget as HTMLInputElement).value
                                                    ),
                                                };
                                                onUpdate({ ...section, items: next });
                                            }}
                                            className={JAM_INPUT_COMPACT_CLASS}
                                        />
                                    </div>
                                </div>
                                <textarea
                                    rows={2}
                                    value={item.description || ''}
                                    onInput={(e) => {
                                        const next = [...items];
                                        next[idx] = {
                                            ...item,
                                            description: (e.currentTarget as HTMLTextAreaElement).value,
                                        };
                                        onUpdate({ ...section, items: next });
                                    }}
                                    placeholder="Descripción de esta etapa"
                                    className={JAM_TEXTAREA_CLASS}
                                />
                            </div>
                        ))}
                    </div>

                    <button
                        type="button"
                        onClick={() =>
                            onUpdate({
                                ...section,
                                items: [...items, { icon: '📅', label: 'Nueva fase', description: '' }],
                            })
                        }
                        className="inline-flex items-center gap-2 min-h-[38px] px-3 rounded-vj-sm border border-vj-cyan/45 bg-vj-cyan/10 text-vj-cyan text-xs font-semibold hover:bg-vj-cyan/20 cursor-pointer"
                    >
                        <FontAwesomeIcon icon={faPlus} className="text-xs" aria-hidden="true" />
                        <span>Añadir fase</span>
                    </button>
                </div>
            );
        }

        case 'venue':
            return (
                <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="space-y-1">
                            <label className={JAM_LABEL_CLASS}>Título</label>
                            <input
                                type="text"
                                value={section.title || ''}
                                onInput={(e) =>
                                    onUpdate({
                                        ...section,
                                        title: (e.currentTarget as HTMLInputElement).value,
                                    })
                                }
                                placeholder="Sede y ubicación"
                                className={JAM_INPUT_COMPACT_CLASS}
                            />
                        </div>
                        <div className="space-y-1">
                            <label className={JAM_LABEL_CLASS}>Subtítulo</label>
                            <input
                                type="text"
                                value={section.subtitle || ''}
                                onInput={(e) =>
                                    onUpdate({
                                        ...section,
                                        subtitle: (e.currentTarget as HTMLInputElement).value,
                                    })
                                }
                                className={JAM_INPUT_COMPACT_CLASS}
                            />
                        </div>
                        <div className="space-y-1">
                            <label className={JAM_LABEL_CLASS}>Badge</label>
                            <input
                                type="text"
                                value={section.badge || ''}
                                onInput={(e) =>
                                    onUpdate({
                                        ...section,
                                        badge: (e.currentTarget as HTMLInputElement).value,
                                    })
                                }
                                placeholder="HÍBRIDO"
                                className={JAM_INPUT_COMPACT_CLASS}
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                            <label className={JAM_LABEL_CLASS}>Nombre de la sede</label>
                            <input
                                type="text"
                                value={section.venueName || ''}
                                onInput={(e) =>
                                    onUpdate({
                                        ...section,
                                        venueName: (e.currentTarget as HTMLInputElement).value,
                                    })
                                }
                                className={JAM_INPUT_COMPACT_CLASS}
                            />
                        </div>
                        <div className="space-y-1">
                            <label className={JAM_LABEL_CLASS}>Horario / Nota de acceso</label>
                            <input
                                type="text"
                                value={section.scheduleNote || ''}
                                onInput={(e) =>
                                    onUpdate({
                                        ...section,
                                        scheduleNote: (e.currentTarget as HTMLInputElement).value,
                                    })
                                }
                                placeholder="Ej: Viernes 5pm a domingo 8pm"
                                className={JAM_INPUT_COMPACT_CLASS}
                            />
                        </div>
                        <div className="space-y-1 sm:col-span-2">
                            <label className={JAM_LABEL_CLASS}>Dirección</label>
                            <input
                                type="text"
                                value={section.address || ''}
                                onInput={(e) =>
                                    onUpdate({
                                        ...section,
                                        address: (e.currentTarget as HTMLInputElement).value,
                                    })
                                }
                                className={JAM_INPUT_COMPACT_CLASS}
                            />
                        </div>
                        <div className="space-y-1">
                            <label className={JAM_LABEL_CLASS}>Ciudad</label>
                            <input
                                type="text"
                                value={section.city || ''}
                                onInput={(e) =>
                                    onUpdate({
                                        ...section,
                                        city: (e.currentTarget as HTMLInputElement).value,
                                    })
                                }
                                className={JAM_INPUT_COMPACT_CLASS}
                            />
                        </div>
                        <div className="space-y-1">
                            <label className={JAM_LABEL_CLASS}>Estado</label>
                            <input
                                type="text"
                                value={section.state || ''}
                                onInput={(e) =>
                                    onUpdate({
                                        ...section,
                                        state: (e.currentTarget as HTMLInputElement).value,
                                    })
                                }
                                className={JAM_INPUT_COMPACT_CLASS}
                            />
                        </div>
                        <div className="space-y-1">
                            <label className={JAM_LABEL_CLASS}>Enlace Google Maps (HTTPS)</label>
                            <input
                                type="url"
                                value={section.mapUrl || ''}
                                onInput={(e) =>
                                    onUpdate({
                                        ...section,
                                        mapUrl: (e.currentTarget as HTMLInputElement).value,
                                    })
                                }
                                placeholder="https://maps.app.goo.gl/..."
                                className={JAM_INPUT_COMPACT_CLASS}
                            />
                        </div>
                        <div className="space-y-1">
                            <label className={JAM_LABEL_CLASS}>Enlace virtual / Discord (HTTPS)</label>
                            <input
                                type="url"
                                value={section.onlineUrl || ''}
                                onInput={(e) =>
                                    onUpdate({
                                        ...section,
                                        onlineUrl: (e.currentTarget as HTMLInputElement).value,
                                    })
                                }
                                placeholder="https://discord.gg/..."
                                className={JAM_INPUT_COMPACT_CLASS}
                            />
                        </div>
                        <div className="space-y-1 sm:col-span-2">
                            <label className={JAM_LABEL_CLASS}>
                                URL de mapa embebido iframe (HTTPS, opcional)
                            </label>
                            <input
                                type="url"
                                value={section.embedUrl || ''}
                                onInput={(e) =>
                                    onUpdate({
                                        ...section,
                                        embedUrl: (e.currentTarget as HTMLInputElement).value,
                                    })
                                }
                                placeholder="https://www.google.com/maps?q=...&output=embed"
                                className={JAM_INPUT_COMPACT_CLASS}
                            />
                        </div>
                    </div>

                    <div className="space-y-1">
                        <label className={JAM_LABEL_CLASS}>Notas adicionales en Markdown</label>
                        <textarea
                            rows={3}
                            value={section.descriptionMd || ''}
                            onInput={(e) =>
                                onUpdate({
                                    ...section,
                                    descriptionMd: (e.currentTarget as HTMLTextAreaElement).value,
                                })
                            }
                            placeholder="Estacionamiento, Wi-Fi, qué traer, acceso en transporte público..."
                            className={JAM_TEXTAREA_CLASS}
                        />
                    </div>
                    <ThemeSelect
                        value={section.theme}
                        onChange={(theme) => onUpdate({ ...section, theme })}
                    />
                </div>
            );

        case 'markdown': {
            const appendSnippet = (snippet: string) => {
                const current = section.contentMd || '';
                onUpdate({
                    ...section,
                    contentMd:
                        !current || current.endsWith('\n')
                            ? `${current}${snippet}`
                            : `${current}\n${snippet}`,
                });
            };
            return (
                <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="space-y-1">
                            <label className={JAM_LABEL_CLASS}>Título</label>
                            <input
                                type="text"
                                value={section.title || ''}
                                onInput={(e) =>
                                    onUpdate({
                                        ...section,
                                        title: (e.currentTarget as HTMLInputElement).value,
                                    })
                                }
                                className={JAM_INPUT_COMPACT_CLASS}
                            />
                        </div>
                        <div className="space-y-1">
                            <label className={JAM_LABEL_CLASS}>Subtítulo</label>
                            <input
                                type="text"
                                value={section.subtitle || ''}
                                onInput={(e) =>
                                    onUpdate({
                                        ...section,
                                        subtitle: (e.currentTarget as HTMLInputElement).value,
                                    })
                                }
                                className={JAM_INPUT_COMPACT_CLASS}
                            />
                        </div>
                        <div className="space-y-1">
                            <label className={JAM_LABEL_CLASS}>Badge (opcional)</label>
                            <input
                                type="text"
                                value={section.badge || ''}
                                onInput={(e) =>
                                    onUpdate({
                                        ...section,
                                        badge: (e.currentTarget as HTMLInputElement).value,
                                    })
                                }
                                placeholder="IMPORTANTE"
                                className={JAM_INPUT_COMPACT_CLASS}
                            />
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <label className={JAM_LABEL_CLASS}>Contenido en Markdown</label>
                            <div className="flex flex-wrap items-center gap-1">
                                {[
                                    ['H3', '### Subtítulo\n'],
                                    ['Negrita', '**texto destacado**'],
                                    ['Lista', '- Elemento de lista\n'],
                                    ['Enlace', '[Texto](https://venezuelajuega.com)'],
                                    ['Imagen', '![Descripción](https://...){width=480, align=center}\n'],
                                ].map(([label, snippet]) => (
                                    <button
                                        key={label}
                                        type="button"
                                        onClick={() => appendSnippet(snippet)}
                                        className="min-h-[30px] vj-hit-44 px-2.5 rounded-vj-sm border border-vj-border bg-vj-surface-2 hover:border-vj-cyan text-xs font-mono text-vj-text-soft hover:text-vj-text cursor-pointer"
                                    >
                                        {label}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <textarea
                            rows={6}
                            value={section.contentMd || ''}
                            onInput={(e) =>
                                onUpdate({
                                    ...section,
                                    contentMd: (e.currentTarget as HTMLTextAreaElement).value,
                                })
                            }
                            className={`${JAM_TEXTAREA_CLASS} font-mono text-xs`}
                        />
                    </div>
                    <ThemeSelect
                        value={section.theme}
                        onChange={(theme) => onUpdate({ ...section, theme })}
                    />
                </div>
            );
        }

        case 'embed': {
            const invalidUrl =
                Boolean(section.embedUrl?.trim()) &&
                !/^https:\/\//i.test(section.embedUrl!.trim());
            return (
                <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="space-y-1">
                            <label className={JAM_LABEL_CLASS}>Título</label>
                            <input
                                type="text"
                                value={section.title || ''}
                                onInput={(e) =>
                                    onUpdate({
                                        ...section,
                                        title: (e.currentTarget as HTMLInputElement).value,
                                    })
                                }
                                className={JAM_INPUT_COMPACT_CLASS}
                            />
                        </div>
                        <div className="space-y-1">
                            <label className={JAM_LABEL_CLASS}>Subtítulo</label>
                            <input
                                type="text"
                                value={section.subtitle || ''}
                                onInput={(e) =>
                                    onUpdate({
                                        ...section,
                                        subtitle: (e.currentTarget as HTMLInputElement).value,
                                    })
                                }
                                className={JAM_INPUT_COMPACT_CLASS}
                            />
                        </div>
                        <div className="space-y-1">
                            <label className={JAM_LABEL_CLASS}>Badge</label>
                            <input
                                type="text"
                                value={section.badge || ''}
                                onInput={(e) =>
                                    onUpdate({
                                        ...section,
                                        badge: (e.currentTarget as HTMLInputElement).value,
                                    })
                                }
                                className={JAM_INPUT_COMPACT_CLASS}
                            />
                        </div>
                    </div>
                    <div className="space-y-1">
                        <label className={JAM_LABEL_CLASS}>URL embebida (HTTPS obligatorio) *</label>
                        <input
                            type="url"
                            value={section.embedUrl || ''}
                            onInput={(e) =>
                                onUpdate({
                                    ...section,
                                    embedUrl: (e.currentTarget as HTMLInputElement).value,
                                })
                            }
                            placeholder="https://www.google.com/maps?q=...&output=embed"
                            className={JAM_INPUT_COMPACT_CLASS}
                        />
                        {invalidUrl && (
                            <p className="text-xs text-vj-red font-semibold">
                                La URL embebida debe comenzar con https://
                            </p>
                        )}
                    </div>
                    <ThemeSelect
                        value={section.theme}
                        onChange={(theme) => onUpdate({ ...section, theme })}
                    />
                </div>
            );
        }

        case 'faq': {
            const items = section.items ?? [];
            return (
                <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                            <label className={JAM_LABEL_CLASS}>Título</label>
                            <input
                                type="text"
                                value={section.title || ''}
                                onInput={(e) =>
                                    onUpdate({
                                        ...section,
                                        title: (e.currentTarget as HTMLInputElement).value,
                                    })
                                }
                                placeholder="Preguntas frecuentes"
                                className={JAM_INPUT_COMPACT_CLASS}
                            />
                        </div>
                        <div className="space-y-1">
                            <label className={JAM_LABEL_CLASS}>Subtítulo</label>
                            <input
                                type="text"
                                value={section.subtitle || ''}
                                onInput={(e) =>
                                    onUpdate({
                                        ...section,
                                        subtitle: (e.currentTarget as HTMLInputElement).value,
                                    })
                                }
                                className={JAM_INPUT_COMPACT_CLASS}
                            />
                        </div>
                    </div>

                    <div className="space-y-2">
                        {items.map((item, idx) => (
                            <div
                                key={idx}
                                className="rounded-vj-sm border border-vj-border bg-vj-bg-deep p-3 space-y-2"
                            >
                                <div className="flex flex-wrap gap-2 items-end">
                                    <div className="flex-1 min-w-[200px] space-y-1">
                                        <label className={JAM_LABEL_CLASS}>Pregunta</label>
                                        <input
                                            type="text"
                                            value={item.question}
                                            onInput={(e) => {
                                                const next = [...items];
                                                next[idx] = {
                                                    ...item,
                                                    question: (e.currentTarget as HTMLInputElement).value,
                                                };
                                                onUpdate({ ...section, items: next });
                                            }}
                                            className={JAM_INPUT_COMPACT_CLASS}
                                        />
                                    </div>
                                    <ArrayItemControls
                                        index={idx}
                                        total={items.length}
                                        itemLabel="pregunta"
                                        onMove={(d) => onUpdate({ ...section, items: moveItem(items, idx, d) })}
                                        onRemove={() =>
                                            onUpdate({
                                                ...section,
                                                items: items.filter((_, i) => i !== idx),
                                            })
                                        }
                                    />
                                </div>
                                <textarea
                                    rows={2}
                                    value={item.answer}
                                    onInput={(e) => {
                                        const next = [...items];
                                        next[idx] = {
                                            ...item,
                                            answer: (e.currentTarget as HTMLTextAreaElement).value,
                                        };
                                        onUpdate({ ...section, items: next });
                                    }}
                                    placeholder="Respuesta"
                                    className={JAM_TEXTAREA_CLASS}
                                />
                            </div>
                        ))}
                    </div>

                    <button
                        type="button"
                        onClick={() =>
                            onUpdate({
                                ...section,
                                items: [...items, { question: '¿Nueva pregunta?', answer: '' }],
                            })
                        }
                        className="inline-flex items-center gap-2 min-h-[38px] px-3 rounded-vj-sm border border-vj-cyan/45 bg-vj-cyan/10 text-vj-cyan text-xs font-semibold hover:bg-vj-cyan/20 cursor-pointer"
                    >
                        <FontAwesomeIcon icon={faPlus} className="text-xs" aria-hidden="true" />
                        <span>Añadir pregunta</span>
                    </button>
                </div>
            );
        }

        case 'cta':
            return (
                <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                            <label className={JAM_LABEL_CLASS}>Título de cierre</label>
                            <input
                                type="text"
                                value={section.title || ''}
                                onInput={(e) =>
                                    onUpdate({
                                        ...section,
                                        title: (e.currentTarget as HTMLInputElement).value,
                                    })
                                }
                                className={JAM_INPUT_COMPACT_CLASS}
                            />
                        </div>
                        <div className="space-y-1">
                            <label className={JAM_LABEL_CLASS}>Icono</label>
                            <select
                                value={section.icon || 'gamepad'}
                                onChange={(e) =>
                                    onUpdate({
                                        ...section,
                                        icon: (e.currentTarget as HTMLSelectElement).value,
                                    })
                                }
                                className={JAM_SELECT_CLASS}
                            >
                                <option value="gamepad">Control / Videojuegos</option>
                                <option value="heart">Corazón / Benéfico</option>
                            </select>
                        </div>
                    </div>
                    <div className="space-y-1">
                        <label className={JAM_LABEL_CLASS}>Descripción</label>
                        <textarea
                            rows={2}
                            value={section.description || ''}
                            onInput={(e) =>
                                onUpdate({
                                    ...section,
                                    description: (e.currentTarget as HTMLTextAreaElement).value,
                                })
                            }
                            className={JAM_TEXTAREA_CLASS}
                        />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                            <label className={JAM_LABEL_CLASS}>Botón primario (opcional)</label>
                            <input
                                type="text"
                                value={section.primaryLabel || ''}
                                onInput={(e) =>
                                    onUpdate({
                                        ...section,
                                        primaryLabel: (e.currentTarget as HTMLInputElement).value,
                                    })
                                }
                                placeholder="Participar ahora"
                                className={JAM_INPUT_COMPACT_CLASS}
                            />
                        </div>
                        <div className="space-y-1">
                            <label className={JAM_LABEL_CLASS}>URL primaria (opcional)</label>
                            <input
                                type="text"
                                value={section.primaryUrl || ''}
                                onInput={(e) =>
                                    onUpdate({
                                        ...section,
                                        primaryUrl: (e.currentTarget as HTMLInputElement).value,
                                    })
                                }
                                placeholder="https://..."
                                className={JAM_INPUT_COMPACT_CLASS}
                            />
                        </div>
                        <div className="space-y-1">
                            <label className={JAM_LABEL_CLASS}>Botón secundario (opcional)</label>
                            <input
                                type="text"
                                value={section.secondaryLabel || ''}
                                onInput={(e) =>
                                    onUpdate({
                                        ...section,
                                        secondaryLabel: (e.currentTarget as HTMLInputElement).value,
                                    })
                                }
                                placeholder="Ver catálogo de juegos"
                                className={JAM_INPUT_COMPACT_CLASS}
                            />
                        </div>
                        <div className="space-y-1">
                            <label className={JAM_LABEL_CLASS}>URL secundaria (opcional)</label>
                            <input
                                type="text"
                                value={section.secondaryUrl || ''}
                                onInput={(e) =>
                                    onUpdate({
                                        ...section,
                                        secondaryUrl: (e.currentTarget as HTMLInputElement).value,
                                    })
                                }
                                placeholder="/"
                                className={JAM_INPUT_COMPACT_CLASS}
                            />
                        </div>
                    </div>
                </div>
            );
    }
};

export default JamSectionItemEditor;
