import { h } from 'preact';
import { useCallback, useMemo, useState } from 'preact/hooks';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faPlus,
    faArrowUp,
    faArrowDown,
    faTrash,
    faEye,
    faPen,
    faFloppyDisk,
    faUserPlus,
    faUserMinus,
} from '@fortawesome/free-solid-svg-icons';
import { BLOG_CATEGORIES } from '../categories';
import {
    BlogCalloutKind,
    BlogContentDocument,
    BlogEditorRole,
    BlogEditorView,
    BlogParagraphBlock,
    BlogPostView,
    BlogStatus,
    PublicProfileView,
    shortIdentity,
    slugifyBlogTitle,
} from '../types';
import type { UpsertPostInput } from '../hooks/useBlogFeed';
import BlogContentRenderer from './BlogContentRenderer';

interface BlogBlockEditorProps {
    initialPost?: BlogPostView | null;
    editors?: BlogEditorView[];
    canManageEditors?: boolean;
    postsById: Record<string, BlogPostView>;
    postsBySlug: Record<string, BlogPostView>;
    profilesById: Record<string, PublicProfileView>;
    onSubmit: (input: UpsertPostInput) => Promise<void>;
    onAddEditor?: (editorHex: string, role: BlogEditorRole) => Promise<void>;
    onRemoveEditor?: (editorHex: string) => Promise<void>;
    onCancel: () => void;
}

function makeBlockId(prefix: string): string {
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function createEmptyBlock(type: BlogParagraphBlock['type']): BlogParagraphBlock {
    const id = makeBlockId(type);
    switch (type) {
        case 'heading':
            return { id, type: 'heading', level: 2, md: '' };
        case 'quote':
            return { id, type: 'quote', md: '' };
        case 'list':
            return { id, type: 'list', ordered: false, items: [''] };
        case 'code':
            return { id, type: 'code', lang: 'ts', code: '' };
        case 'callout':
            return { id, type: 'callout', kind: 'info', title: 'Nota', md: '' };
        case 'image':
            return { id, type: 'image', url: '', alt: '', caption: '', align: 'center' };
        case 'embed':
            return { id, type: 'embed', url: '', title: '' };
        case 'paragraph':
        default:
            return { id, type: 'paragraph', md: '' };
    }
}

const BlogBlockEditor = ({
    initialPost,
    editors = [],
    canManageEditors = false,
    postsById,
    postsBySlug,
    profilesById,
    onSubmit,
    onAddEditor,
    onRemoveEditor,
    onCancel,
}: BlogBlockEditorProps) => {
    const [title, setTitle] = useState(initialPost?.title ?? '');
    const [slug, setSlug] = useState(initialPost?.slug ?? '');
    const [slugTouched, setSlugTouched] = useState(Boolean(initialPost?.slug));
    const [excerpt, setExcerpt] = useState(initialPost?.excerpt ?? '');
    const [coverImage, setCoverImage] = useState(initialPost?.coverImage ?? '');
    const [category, setCategory] = useState(initialPost?.category ?? 'noticias');
    const [tagsInput, setTagsInput] = useState((initialPost?.tags ?? []).join(', '));
    const [status, setStatus] = useState<BlogStatus>(initialPost?.status ?? 'draft');
    const [blocks, setBlocks] = useState<BlogParagraphBlock[]>(
        initialPost?.content.blocks.length
            ? initialPost.content.blocks
            : [{ id: makeBlockId('p'), type: 'paragraph', md: '' }]
    );

    const [previewMode, setPreviewMode] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const [newEditorHex, setNewEditorHex] = useState('');
    const [newEditorRole, setNewEditorRole] = useState<BlogEditorRole>('editor');
    const [editorMsg, setEditorMsg] = useState<string | null>(null);

    const previewDoc = useMemo<BlogContentDocument>(
        () => ({ version: 1, blocks }),
        [blocks]
    );

    const handleTitleChange = (val: string) => {
        setTitle(val);
        if (!slugTouched) {
            setSlug(slugifyBlogTitle(val));
        }
    };

    const updateBlock = useCallback((index: number, updater: (prev: BlogParagraphBlock) => BlogParagraphBlock) => {
        setBlocks((prev) => prev.map((b, i) => (i === index ? updater(b) : b)));
    }, []);

    const moveBlock = useCallback((index: number, dir: -1 | 1) => {
        setBlocks((prev) => {
            const target = index + dir;
            if (target < 0 || target >= prev.length) return prev;
            const next = [...prev];
            const [item] = next.splice(index, 1);
            next.splice(target, 0, item);
            return next;
        });
    }, []);

    const removeBlock = useCallback((index: number) => {
        setBlocks((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== index)));
    }, []);

    const addBlock = useCallback((type: BlogParagraphBlock['type']) => {
        setBlocks((prev) => [...prev, createEmptyBlock(type)]);
    }, []);

    const handleSave = async (e: Event) => {
        e.preventDefault();
        if (saving) return;
        setSaving(true);
        setError(null);

        const tags = tagsInput
            .split(',')
            .map((t) => t.trim().toLowerCase())
            .filter(Boolean);

        try {
            await onSubmit({
                slug: slug.trim() || slugifyBlogTitle(title),
                title: title.trim(),
                excerpt: excerpt.trim(),
                coverImage: coverImage.trim(),
                category,
                tags,
                status,
                content: { version: 1, blocks },
            });
        } catch (err) {
            setError(err instanceof Error ? err.message : String(err));
            setSaving(false);
        }
    };

    const handleAddEditorSubmit = async (e: Event) => {
        e.preventDefault();
        if (!onAddEditor || !newEditorHex.trim()) return;
        setEditorMsg(null);
        try {
            await onAddEditor(newEditorHex.trim(), newEditorRole);
            setNewEditorHex('');
            setEditorMsg('Editor agregado correctamente.');
        } catch (err) {
            setEditorMsg(err instanceof Error ? err.message : String(err));
        }
    };

    return (
        <form onSubmit={handleSave} className="space-y-8">
            {/* Barra superior de acciones */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-surface-700 bg-base-200/60 p-4">
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => setPreviewMode(false)}
                        className={`btn btn-sm rounded-xl gap-2 ${!previewMode ? 'btn-primary' : 'btn-ghost'}`}
                    >
                        <FontAwesomeIcon icon={faPen} className="text-xs" />
                        Editor
                    </button>
                    <button
                        type="button"
                        onClick={() => setPreviewMode(true)}
                        className={`btn btn-sm rounded-xl gap-2 ${previewMode ? 'btn-primary' : 'btn-ghost'}`}
                    >
                        <FontAwesomeIcon icon={faEye} className="text-xs" />
                        Vista previa
                    </button>
                </div>

                <div className="flex items-center gap-2">
                    <select
                        value={status}
                        onChange={(e) => setStatus((e.target as HTMLSelectElement).value as BlogStatus)}
                        className="select select-bordered select-sm bg-base-300/70 rounded-xl font-bold"
                        aria-label="Estado del artículo"
                    >
                        <option value="draft">Borrador (draft)</option>
                        <option value="published">Publicado (published)</option>
                        <option value="archived">Archivado (archived)</option>
                    </select>

                    <button type="button" onClick={onCancel} className="btn btn-ghost btn-sm rounded-xl">
                        Cancelar
                    </button>
                    <button
                        type="submit"
                        disabled={saving || !title.trim()}
                        className="btn btn-primary btn-sm rounded-xl font-bold gap-2"
                    >
                        <FontAwesomeIcon icon={faFloppyDisk} className="text-xs" />
                        {saving ? 'Guardando...' : initialPost ? 'Guardar cambios' : 'Crear artículo'}
                    </button>
                </div>
            </div>

            {error && (
                <div className="alert alert-error rounded-2xl text-sm">
                    <span>{error}</span>
                </div>
            )}

            {/* Metadatos del artículo */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 rounded-3xl border border-surface-700 bg-base-200/40 p-5">
                <label className="form-control md:col-span-2">
                    <span className="label-text text-xs font-bold uppercase tracking-wider text-base-content/60 mb-1">
                        Título *
                    </span>
                    <input
                        type="text"
                        required
                        value={title}
                        onInput={(e) => handleTitleChange((e.target as HTMLInputElement).value)}
                        placeholder="Ej: Cómo creamos nuestro primer juego indie en Venezuela"
                        className="input input-bordered bg-base-300/60 text-white font-bold"
                    />
                </label>

                <label className="form-control">
                    <span className="label-text text-xs font-bold uppercase tracking-wider text-base-content/60 mb-1">
                        Slug (URL) *
                    </span>
                    <input
                        type="text"
                        required
                        value={slug}
                        onInput={(e) => {
                            setSlugTouched(true);
                            setSlug((e.target as HTMLInputElement).value);
                        }}
                        placeholder="mi-primer-articulo"
                        className="input input-bordered bg-base-300/60 font-mono text-sm"
                    />
                </label>

                <label className="form-control">
                    <span className="label-text text-xs font-bold uppercase tracking-wider text-base-content/60 mb-1">
                        Categoría
                    </span>
                    <select
                        value={category}
                        onChange={(e) => setCategory((e.target as HTMLSelectElement).value)}
                        className="select select-bordered bg-base-300/60"
                    >
                        {BLOG_CATEGORIES.map((c) => (
                            <option key={c.value} value={c.value}>
                                {c.icon} {c.label}
                            </option>
                        ))}
                    </select>
                </label>

                <label className="form-control md:col-span-2">
                    <span className="label-text text-xs font-bold uppercase tracking-wider text-base-content/60 mb-1">
                        Extracto / Resumen
                    </span>
                    <textarea
                        rows={2}
                        value={excerpt}
                        onInput={(e) => setExcerpt((e.target as HTMLTextAreaElement).value)}
                        placeholder="Breve resumen que aparecerá en las tarjetas del blog..."
                        className="textarea textarea-bordered bg-base-300/60 text-sm"
                    />
                </label>

                <label className="form-control">
                    <span className="label-text text-xs font-bold uppercase tracking-wider text-base-content/60 mb-1">
                        URL de portada
                    </span>
                    <input
                        type="url"
                        value={coverImage}
                        onInput={(e) => setCoverImage((e.target as HTMLInputElement).value)}
                        placeholder="https://..."
                        className="input input-bordered bg-base-300/60 text-sm"
                    />
                </label>

                <label className="form-control">
                    <span className="label-text text-xs font-bold uppercase tracking-wider text-base-content/60 mb-1">
                        Tags (separados por coma)
                    </span>
                    <input
                        type="text"
                        value={tagsInput}
                        onInput={(e) => setTagsInput((e.target as HTMLInputElement).value)}
                        placeholder="indie, godot, gamejam"
                        className="input input-bordered bg-base-300/60 text-sm"
                    />
                </label>
            </div>

            {/* Cuerpo por bloques/párrafos o Vista previa */}
            {previewMode ? (
                <div className="rounded-3xl border border-surface-700 bg-base-200/40 p-6 sm:p-10 space-y-6">
                    <h1 className="text-3xl sm:text-4xl font-black text-white">{title || 'Sin título'}</h1>
                    {excerpt && <p className="text-base-content/65 text-lg">{excerpt}</p>}
                    <BlogContentRenderer
                        document={previewDoc}
                        postsById={postsById}
                        postsBySlug={postsBySlug}
                    />
                </div>
            ) : (
                <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="text-lg font-black text-white">
                            Bloques de contenido ({blocks.length})
                        </h2>
                        <div className="flex flex-wrap gap-1.5">
                            {(
                                [
                                    ['paragraph', 'Párrafo'],
                                    ['heading', 'Título'],
                                    ['quote', 'Cita'],
                                    ['list', 'Lista'],
                                    ['callout', 'Callout'],
                                    ['code', 'Código'],
                                    ['image', 'Imagen'],
                                    ['embed', 'Embed'],
                                ] as Array<[BlogParagraphBlock['type'], string]>
                            ).map(([type, label]) => (
                                <button
                                    key={type}
                                    type="button"
                                    onClick={() => addBlock(type)}
                                    className="btn btn-xs btn-outline border-surface-700 rounded-lg gap-1"
                                >
                                    <FontAwesomeIcon icon={faPlus} className="text-[9px]" />
                                    {label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {blocks.map((block, index) => (
                        <div
                            key={block.id}
                            className="rounded-2xl border border-surface-700 bg-base-200/40 p-4 space-y-3"
                        >
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-black uppercase tracking-widest text-accent-teal">
                                    #{index + 1} · {block.type}
                                </span>
                                <div className="flex items-center gap-1">
                                    <button
                                        type="button"
                                        onClick={() => moveBlock(index, -1)}
                                        disabled={index === 0}
                                        className="btn btn-ghost btn-xs"
                                        title="Subir bloque"
                                    >
                                        <FontAwesomeIcon icon={faArrowUp} className="text-[10px]" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => moveBlock(index, 1)}
                                        disabled={index === blocks.length - 1}
                                        className="btn btn-ghost btn-xs"
                                        title="Bajar bloque"
                                    >
                                        <FontAwesomeIcon icon={faArrowDown} className="text-[10px]" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => removeBlock(index)}
                                        disabled={blocks.length <= 1}
                                        className="btn btn-ghost btn-xs text-rose-400"
                                        title="Eliminar bloque"
                                    >
                                        <FontAwesomeIcon icon={faTrash} className="text-[10px]" />
                                    </button>
                                </div>
                            </div>

                            {block.type === 'paragraph' && (
                                <textarea
                                    rows={3}
                                    value={block.md}
                                    onInput={(e) =>
                                        updateBlock(index, () => ({
                                            ...block,
                                            md: (e.target as HTMLTextAreaElement).value,
                                        }))
                                    }
                                    placeholder="Párrafo en Markdown (**negrita**, *cursiva*, `código`, [[post:ID|Artículo]])..."
                                    className="textarea textarea-bordered w-full bg-base-300/60 text-sm"
                                />
                            )}

                            {block.type === 'heading' && (
                                <div className="flex gap-2">
                                    <select
                                        value={block.level}
                                        onChange={(e) =>
                                            updateBlock(index, () => ({
                                                ...block,
                                                level: Number((e.target as HTMLSelectElement).value) as 2 | 3 | 4,
                                            }))
                                        }
                                        className="select select-bordered select-sm bg-base-300/60"
                                    >
                                        <option value={2}>H2</option>
                                        <option value={3}>H3</option>
                                        <option value={4}>H4</option>
                                    </select>
                                    <input
                                        type="text"
                                        value={block.md}
                                        onInput={(e) =>
                                            updateBlock(index, () => ({
                                                ...block,
                                                md: (e.target as HTMLInputElement).value,
                                            }))
                                        }
                                        placeholder="Texto del subtítulo..."
                                        className="input input-bordered input-sm flex-1 bg-base-300/60 font-bold"
                                    />
                                </div>
                            )}

                            {block.type === 'quote' && (
                                <textarea
                                    rows={2}
                                    value={block.md}
                                    onInput={(e) =>
                                        updateBlock(index, () => ({
                                            ...block,
                                            md: (e.target as HTMLTextAreaElement).value,
                                        }))
                                    }
                                    placeholder="Texto de la cita..."
                                    className="textarea textarea-bordered w-full bg-base-300/60 text-sm italic"
                                />
                            )}

                            {block.type === 'list' && (
                                <div className="space-y-2">
                                    <label className="inline-flex items-center gap-2 text-xs text-base-content/70 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            className="checkbox checkbox-xs"
                                            checked={Boolean(block.ordered)}
                                            onChange={(e) =>
                                                updateBlock(index, () => ({
                                                    ...block,
                                                    ordered: (e.target as HTMLInputElement).checked,
                                                }))
                                            }
                                        />
                                        Lista numerada
                                    </label>
                                    <textarea
                                        rows={3}
                                        value={block.items.join('\n')}
                                        onInput={(e) =>
                                            updateBlock(index, () => ({
                                                ...block,
                                                items: (e.target as HTMLTextAreaElement).value.split('\n'),
                                            }))
                                        }
                                        placeholder="Un elemento por línea (soporta Markdown inline)..."
                                        className="textarea textarea-bordered w-full bg-base-300/60 text-sm"
                                    />
                                </div>
                            )}

                            {block.type === 'code' && (
                                <div className="space-y-2">
                                    <input
                                        type="text"
                                        value={block.lang ?? ''}
                                        onInput={(e) =>
                                            updateBlock(index, () => ({
                                                ...block,
                                                lang: (e.target as HTMLInputElement).value,
                                            }))
                                        }
                                        placeholder="Lenguaje (ej: ts, gdscript, csharp)"
                                        className="input input-bordered input-xs bg-base-300/60 font-mono"
                                    />
                                    <textarea
                                        rows={4}
                                        value={block.code}
                                        onInput={(e) =>
                                            updateBlock(index, () => ({
                                                ...block,
                                                code: (e.target as HTMLTextAreaElement).value,
                                            }))
                                        }
                                        placeholder="Código fuente..."
                                        className="textarea textarea-bordered w-full bg-surface-950/70 font-mono text-xs"
                                    />
                                </div>
                            )}

                            {block.type === 'callout' && (
                                <div className="space-y-2">
                                    <div className="flex gap-2">
                                        <select
                                            value={block.kind}
                                            onChange={(e) =>
                                                updateBlock(index, () => ({
                                                    ...block,
                                                    kind: (e.target as HTMLSelectElement).value as BlogCalloutKind,
                                                }))
                                            }
                                            className="select select-bordered select-sm bg-base-300/60"
                                        >
                                            <option value="info">Info</option>
                                            <option value="note">Nota</option>
                                            <option value="tip">Tip</option>
                                            <option value="warning">Aviso</option>
                                            <option value="danger">Peligro</option>
                                            <option value="success">Éxito</option>
                                        </select>
                                        <input
                                            type="text"
                                            value={block.title ?? ''}
                                            onInput={(e) =>
                                                updateBlock(index, () => ({
                                                    ...block,
                                                    title: (e.target as HTMLInputElement).value,
                                                }))
                                            }
                                            placeholder="Título del callout..."
                                            className="input input-bordered input-sm flex-1 bg-base-300/60"
                                        />
                                    </div>
                                    <textarea
                                        rows={2}
                                        value={block.md}
                                        onInput={(e) =>
                                            updateBlock(index, () => ({
                                                ...block,
                                                md: (e.target as HTMLTextAreaElement).value,
                                            }))
                                        }
                                        placeholder="Contenido en Markdown..."
                                        className="textarea textarea-bordered w-full bg-base-300/60 text-sm"
                                    />
                                </div>
                            )}

                            {block.type === 'image' && (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    <input
                                        type="url"
                                        value={block.url}
                                        onInput={(e) =>
                                            updateBlock(index, () => ({
                                                ...block,
                                                url: (e.target as HTMLInputElement).value,
                                            }))
                                        }
                                        placeholder="URL de imagen..."
                                        className="input input-bordered input-sm bg-base-300/60"
                                    />
                                    <input
                                        type="text"
                                        value={block.alt}
                                        onInput={(e) =>
                                            updateBlock(index, () => ({
                                                ...block,
                                                alt: (e.target as HTMLInputElement).value,
                                            }))
                                        }
                                        placeholder="Texto alternativo (alt)..."
                                        className="input input-bordered input-sm bg-base-300/60"
                                    />
                                    <input
                                        type="text"
                                        value={block.caption ?? ''}
                                        onInput={(e) =>
                                            updateBlock(index, () => ({
                                                ...block,
                                                caption: (e.target as HTMLInputElement).value,
                                            }))
                                        }
                                        placeholder="Pie de foto opcional..."
                                        className="input input-bordered input-sm sm:col-span-2 bg-base-300/60"
                                    />
                                </div>
                            )}

                            {block.type === 'embed' && (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    <input
                                        type="url"
                                        value={block.url}
                                        onInput={(e) =>
                                            updateBlock(index, () => ({
                                                ...block,
                                                url: (e.target as HTMLInputElement).value,
                                            }))
                                        }
                                        placeholder="URL embebida (YouTube, itch.io, etc.)..."
                                        className="input input-bordered input-sm bg-base-300/60"
                                    />
                                    <input
                                        type="text"
                                        value={block.title ?? ''}
                                        onInput={(e) =>
                                            updateBlock(index, () => ({
                                                ...block,
                                                title: (e.target as HTMLInputElement).value,
                                            }))
                                        }
                                        placeholder="Título accesible..."
                                        className="input input-bordered input-sm bg-base-300/60"
                                    />
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}

            {/* Gestión de editores (solo en modo edición de artículo existente) */}
            {initialPost && canManageEditors && onAddEditor && onRemoveEditor && (
                <section className="rounded-3xl border border-surface-700 bg-base-200/40 p-5 space-y-4">
                    <h3 className="text-base font-black text-white">Editores y Coautores del artículo</h3>

                    <div className="flex flex-wrap gap-2">
                        <input
                            type="text"
                            value={newEditorHex}
                            onInput={(e) => setNewEditorHex((e.target as HTMLInputElement).value)}
                            placeholder="Identity hex del editor (64 caracteres)..."
                            className="input input-bordered input-sm flex-1 min-w-[220px] bg-base-300/60 font-mono text-xs"
                        />
                        <select
                            value={newEditorRole}
                            onChange={(e) => setNewEditorRole((e.target as HTMLSelectElement).value as BlogEditorRole)}
                            className="select select-bordered select-sm bg-base-300/60"
                        >
                            <option value="editor">Editor</option>
                            <option value="coauthor">Coautor</option>
                        </select>
                        <button
                            type="button"
                            onClick={handleAddEditorSubmit}
                            disabled={!newEditorHex.trim()}
                            className="btn btn-sm btn-secondary rounded-xl gap-1.5"
                        >
                            <FontAwesomeIcon icon={faUserPlus} className="text-xs" />
                            Asignar
                        </button>
                    </div>

                    {editorMsg && <p className="text-xs text-accent-teal">{editorMsg}</p>}

                    {editors.length > 0 && (
                        <ul className="space-y-2">
                            {editors.map((ed) => {
                                const prof = profilesById[ed.editorId];
                                return (
                                    <li
                                        key={ed.id}
                                        className="flex items-center justify-between gap-2 rounded-xl border border-surface-700 bg-base-300/40 px-3 py-2 text-xs"
                                    >
                                        <div className="flex items-center gap-2 min-w-0">
                                            <span className="font-bold text-white truncate">
                                                {prof?.displayName || shortIdentity(ed.editorId)}
                                            </span>
                                            <span className="badge badge-outline badge-xs">{ed.role}</span>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => onRemoveEditor(ed.editorId)}
                                            className="btn btn-ghost btn-xs text-rose-400"
                                            title="Quitar editor"
                                        >
                                            <FontAwesomeIcon icon={faUserMinus} />
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </section>
            )}
        </form>
    );
};

export default BlogBlockEditor;
