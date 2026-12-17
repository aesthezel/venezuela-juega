import { h } from 'preact';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'preact/hooks';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faPlus,
    faGripVertical,
    faLightbulb,
    faTrash,
    faEye,
    faPen,
    faFloppyDisk,
    faUserPlus,
    faUserMinus,
    faBold,
    faItalic,
    faCode,
    faLink,
    faImage,
    faNewspaper,
    faCopy,
    faTableColumns,
    faParagraph,
    faHeading,
    faQuoteLeft,
    faListUl,
    faCircleInfo,
    faFilm,
    faChevronDown,
    faSliders,
} from '@fortawesome/free-solid-svg-icons';
import { BLOG_CATEGORIES } from '../categories';
import { useToast, formatFormErrorMessage } from '@/common/components/ui/Toast';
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
import {
    applyInlineImageInsert,
    applyInlineWrap,
    applyLinkInsert,
    applyPostRefInsert,
    detectMarkdownShortcut,
    restoreSelection,
} from '../utils/markdownEditing';
import type {
    InlineImageOptions,
    MarkdownInlineAction,
    TextSelectionRange,
} from '../utils/markdownEditing';
import BlogContentRenderer from './BlogContentRenderer';
import MarkdownInsertModal from './MarkdownInsertModal';
import type { InsertModalMode } from './MarkdownInsertModal';
import {
    BLOG_HINT_CLASS,
    BLOG_INPUT_CLASS,
    BLOG_INPUT_COMPACT_CLASS,
    BLOG_LABEL_CLASS,
    BLOG_SELECT_CLASS,
    BLOG_SELECT_COMPACT_CLASS,
    BLOG_TEXTAREA_CLASS,
} from '../utils/formStyles';

type EditorViewMode = 'edit' | 'split' | 'preview';

interface PendingInsertModal {
    mode: InsertModalMode;
    blockId: string;
    range: TextSelectionRange;
    selectedText: string;
}

interface BlockDragState {
    blockId: string;
    fromIndex: number;
    targetIndex: number;
    clientX: number;
    clientY: number;
}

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

function isMarkdownCapableBlock(block: BlogParagraphBlock | undefined): boolean {
    if (!block) return false;
    return (
        block.type === 'paragraph' ||
        block.type === 'heading' ||
        block.type === 'quote' ||
        block.type === 'callout' ||
        block.type === 'list' ||
        block.type === 'image'
    );
}

function getBlockMarkdownText(block: BlogParagraphBlock): string {
    switch (block.type) {
        case 'paragraph':
        case 'heading':
        case 'quote':
        case 'callout':
            return block.md;
        case 'list':
            return block.items.join('\n');
        case 'image':
            return block.caption ?? '';
        default:
            return '';
    }
}

function withBlockMarkdownText(block: BlogParagraphBlock, nextText: string): BlogParagraphBlock {
    switch (block.type) {
        case 'paragraph':
        case 'heading':
        case 'quote':
        case 'callout':
            return { ...block, md: nextText };
        case 'list':
            return { ...block, items: nextText.split('\n') };
        case 'image':
            return { ...block, caption: nextText };
        default:
            return block;
    }
}

function autoResizeTextarea(el: HTMLTextAreaElement | null): void {
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(el.scrollHeight, 84)}px`;
}

const BLOCK_TYPE_ITEMS: Array<{
    type: BlogParagraphBlock['type'];
    label: string;
    icon: typeof faParagraph;
}> = [
    { type: 'paragraph', label: 'Párrafo', icon: faParagraph },
    { type: 'heading', label: 'Título', icon: faHeading },
    { type: 'quote', label: 'Cita', icon: faQuoteLeft },
    { type: 'list', label: 'Lista', icon: faListUl },
    { type: 'callout', label: 'Callout', icon: faCircleInfo },
    { type: 'code', label: 'Código', icon: faCode },
    { type: 'image', label: 'Imagen', icon: faImage },
    { type: 'embed', label: 'Embed', icon: faFilm },
];

const BLOCK_TYPE_LABELS: Record<BlogParagraphBlock['type'], string> = {
    paragraph: 'Párrafo',
    heading: 'Título',
    quote: 'Cita',
    list: 'Lista',
    callout: 'Callout',
    code: 'Código',
    image: 'Imagen',
    embed: 'Embed',
};

const FORMAT_BUTTONS: Array<{
    action: Exclude<MarkdownInlineAction, 'insert-paragraph-below'>;
    label: string;
    shortLabel: string;
    shortcut: string;
    icon: typeof faBold;
}> = [
    { action: 'bold', label: 'Negrita', shortLabel: 'Negrita', shortcut: 'Ctrl+B', icon: faBold },
    { action: 'italic', label: 'Cursiva', shortLabel: 'Cursiva', shortcut: 'Ctrl+I', icon: faItalic },
    { action: 'code', label: 'Código inline', shortLabel: 'Código', shortcut: 'Ctrl+E', icon: faCode },
    { action: 'url', label: 'Enlace URL', shortLabel: 'URL', shortcut: 'Ctrl+K', icon: faLink },
    { action: 'image', label: 'Imagen inline', shortLabel: 'ImgUrl', shortcut: 'Ctrl+Shift+I', icon: faImage },
    { action: 'post', label: 'Enlazar post', shortLabel: 'Post', shortcut: 'Ctrl+Shift+P', icon: faNewspaper },
];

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
    const formPrefix = useId();
    const toast = useToast();
    const initialBlocks = useMemo<BlogParagraphBlock[]>(
        () =>
            initialPost?.content.blocks.length
                ? initialPost.content.blocks
                : [{ id: makeBlockId('p'), type: 'paragraph', md: '' }],
        [initialPost]
    );

    const [title, setTitle] = useState(initialPost?.title ?? '');
    const [slug, setSlug] = useState(initialPost?.slug ?? '');
    const [slugTouched, setSlugTouched] = useState(Boolean(initialPost?.slug));
    const [excerpt, setExcerpt] = useState(initialPost?.excerpt ?? '');
    const [coverImage, setCoverImage] = useState(initialPost?.coverImage ?? '');
    const [category, setCategory] = useState(initialPost?.category ?? 'noticias');
    const [tagsInput, setTagsInput] = useState((initialPost?.tags ?? []).join(', '));
    const [status, setStatus] = useState<BlogStatus>(initialPost?.status ?? 'draft');
    const [blocks, setBlocks] = useState<BlogParagraphBlock[]>(initialBlocks);

    const [viewMode, setViewMode] = useState<EditorViewMode>('edit');
    const [metadataOpen, setMetadataOpen] = useState<boolean>(!initialPost);
    const [shortcutsOpen, setShortcutsOpen] = useState<boolean>(false);
    const [activeBlockId, setActiveBlockId] = useState<string | null>(initialBlocks[0]?.id ?? null);
    const [dragState, setDragState] = useState<BlockDragState | null>(null);
    const [insertModal, setInsertModal] = useState<PendingInsertModal | null>(null);
    const [statusAnnouncement, setStatusAnnouncement] = useState('');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const [newEditorHex, setNewEditorHex] = useState('');
    const [newEditorRole, setNewEditorRole] = useState<BlogEditorRole>('editor');
    const [editorMsg, setEditorMsg] = useState<string | null>(null);

    const fieldRefs = useRef<Record<string, HTMLTextAreaElement | HTMLInputElement | null>>({});
    const blockCardRefs = useRef<Record<string, HTMLDivElement | null>>({});
    const dragStateRef = useRef<BlockDragState | null>(null);
    dragStateRef.current = dragState;

    const announce = useCallback((message: string) => {
        setStatusAnnouncement('');
        requestAnimationFrame(() => setStatusAnnouncement(message));
    }, []);

    const previewDoc = useMemo<BlogContentDocument>(
        () => ({ version: 1, blocks }),
        [blocks]
    );

    const allPosts = useMemo<BlogPostView[]>(() => {
        const list = Object.values(postsById);
        list.sort((a, b) => (b.publishedAt || b.createdAt) - (a.publishedAt || a.createdAt));
        return list;
    }, [postsById]);

    const activeBlockIndex = useMemo(() => {
        if (!activeBlockId) return -1;
        return blocks.findIndex((b) => b.id === activeBlockId);
    }, [blocks, activeBlockId]);

    const activeBlock = activeBlockIndex >= 0 ? blocks[activeBlockIndex] : undefined;
    const activeBlockSupportsMarkdown = isMarkdownCapableBlock(activeBlock);

    const handleTitleChange = (val: string) => {
        setTitle(val);
        if (!slugTouched) {
            setSlug(slugifyBlogTitle(val));
        }
    };

    const updateBlock = useCallback((index: number, updater: (prev: BlogParagraphBlock) => BlogParagraphBlock) => {
        setBlocks((prev) => prev.map((b, i) => (i === index ? updater(b) : b)));
    }, []);

    const updateBlockById = useCallback((id: string, updater: (prev: BlogParagraphBlock) => BlogParagraphBlock) => {
        setBlocks((prev) => prev.map((b) => (b.id === id ? updater(b) : b)));
    }, []);

    const reorderBlock = useCallback(
        (fromIndex: number, toIndex: number) => {
            if (fromIndex === toIndex) return;
            setBlocks((prev) => {
                if (fromIndex < 0 || fromIndex >= prev.length || toIndex < 0 || toIndex >= prev.length) {
                    return prev;
                }
                const next = [...prev];
                const [item] = next.splice(fromIndex, 1);
                next.splice(toIndex, 0, item);
                return next;
            });
            announce(`Bloque movido a la posición ${toIndex + 1}`);
        },
        [announce]
    );

    const moveBlock = useCallback(
        (index: number, dir: -1 | 1) => {
            const target = index + dir;
            if (target < 0 || target >= blocks.length) return;
            reorderBlock(index, target);
        },
        [blocks.length, reorderBlock]
    );

    const computeDropTargetIndex = useCallback(
        (clientY: number) => {
            for (let i = 0; i < blocks.length; i++) {
                const el = blockCardRefs.current[blocks[i].id];
                if (!el) continue;
                const rect = el.getBoundingClientRect();
                if (clientY < rect.top + rect.height / 2) {
                    return i;
                }
            }
            return blocks.length;
        },
        [blocks]
    );

    const startBlockDrag = useCallback(
        (e: PointerEvent, blockId: string, index: number) => {
            if (blocks.length <= 1) return;
            if (e.button !== 0 && e.pointerType === 'mouse') return;
            e.preventDefault();
            e.stopPropagation();
            setActiveBlockId(blockId);
            setDragState({
                blockId,
                fromIndex: index,
                targetIndex: index,
                clientX: e.clientX,
                clientY: e.clientY,
            });
        },
        [blocks.length]
    );

    useEffect(() => {
        if (!dragState) return;
        const prevUserSelect = document.body.style.userSelect;
        document.body.style.userSelect = 'none';

        const handlePointerMove = (e: PointerEvent) => {
            const current = dragStateRef.current;
            if (!current) return;
            const targetIndex = computeDropTargetIndex(e.clientY);
            setDragState({
                ...current,
                targetIndex,
                clientX: e.clientX,
                clientY: e.clientY,
            });

            const edgeThreshold = 90;
            if (e.clientY < edgeThreshold) {
                window.scrollBy({ top: -14, behavior: 'auto' });
            } else if (e.clientY > window.innerHeight - edgeThreshold) {
                window.scrollBy({ top: 14, behavior: 'auto' });
            }
        };

        const finishDrag = () => {
            const current = dragStateRef.current;
            setDragState(null);
            if (!current) return;
            const dest =
                current.targetIndex > current.fromIndex
                    ? current.targetIndex - 1
                    : current.targetIndex;
            if (dest !== current.fromIndex) {
                reorderBlock(current.fromIndex, dest);
            }
        };

        const cancelDrag = () => setDragState(null);

        window.addEventListener('pointermove', handlePointerMove, { passive: true });
        window.addEventListener('pointerup', finishDrag);
        window.addEventListener('pointercancel', cancelDrag);
        return () => {
            document.body.style.userSelect = prevUserSelect;
            window.removeEventListener('pointermove', handlePointerMove);
            window.removeEventListener('pointerup', finishDrag);
            window.removeEventListener('pointercancel', cancelDrag);
        };
    }, [Boolean(dragState), computeDropTargetIndex, reorderBlock]);

    const duplicateBlock = useCallback(
        (index: number) => {
            setBlocks((prev) => {
                const source = prev[index];
                if (!source) return prev;
                const copy: BlogParagraphBlock =
                    source.type === 'list'
                        ? { ...source, id: makeBlockId(source.type), items: [...source.items] }
                        : { ...source, id: makeBlockId(source.type) };
                const next = [...prev];
                next.splice(index + 1, 0, copy);
                setActiveBlockId(copy.id);
                return next;
            });
            announce(`Bloque ${index + 1} duplicado`);
        },
        [announce]
    );

    const removeBlock = useCallback(
        (index: number) => {
            setBlocks((prev) => {
                if (prev.length <= 1) return prev;
                const removed = prev[index];
                const next = prev.filter((_, i) => i !== index);
                if (removed && removed.id === activeBlockId) {
                    const fallback = next[Math.max(0, index - 1)] ?? next[0];
                    setActiveBlockId(fallback?.id ?? null);
                }
                return next;
            });
            announce(`Bloque ${index + 1} eliminado`);
        },
        [activeBlockId, announce]
    );

    const insertBlockAt = useCallback(
        (type: BlogParagraphBlock['type'], afterIndex?: number) => {
            const created = createEmptyBlock(type);
            setBlocks((prev) => {
                if (afterIndex === undefined || afterIndex < 0 || afterIndex >= prev.length) {
                    return [...prev, created];
                }
                const next = [...prev];
                next.splice(afterIndex + 1, 0, created);
                return next;
            });
            setActiveBlockId(created.id);
            announce(`Bloque ${BLOCK_TYPE_LABELS[type]} insertado`);
            requestAnimationFrame(() => {
                fieldRefs.current[created.id]?.focus();
            });
        },
        [announce]
    );

    const runFormatAction = useCallback(
        (action: MarkdownInlineAction, explicitBlockId?: string) => {
            const targetId = explicitBlockId ?? activeBlockId;
            if (!targetId) return;

            const idx = blocks.findIndex((b) => b.id === targetId);
            const block = idx >= 0 ? blocks[idx] : undefined;
            if (!block) return;

            if (action === 'insert-paragraph-below') {
                insertBlockAt('paragraph', idx);
                return;
            }

            if (!isMarkdownCapableBlock(block)) return;

            const el = fieldRefs.current[targetId] ?? null;
            const currentText = getBlockMarkdownText(block);
            const start = el?.selectionStart ?? currentText.length;
            const end = el?.selectionEnd ?? currentText.length;
            const range: TextSelectionRange = { start, end };

            if (action === 'bold' || action === 'italic' || action === 'code') {
                const delimiter = action === 'bold' ? '**' : action === 'italic' ? '*' : '`';
                const placeholder = action === 'bold' ? 'negrita' : action === 'italic' ? 'cursiva' : 'código';
                const res = applyInlineWrap(currentText, range, delimiter, placeholder);
                updateBlockById(targetId, (prev) => withBlockMarkdownText(prev, res.value));
                restoreSelection(el, res.selectionStart, res.selectionEnd);
                return;
            }

            const selectedText = currentText.slice(start, end);
            setInsertModal({
                mode: action,
                blockId: targetId,
                range,
                selectedText,
            });
        },
        [activeBlockId, blocks, insertBlockAt, updateBlockById]
    );

    const handleFieldKeyDown = useCallback(
        (e: KeyboardEvent, blockId: string) => {
            const action = detectMarkdownShortcut(e);
            if (!action) return;
            e.preventDefault();
            runFormatAction(action, blockId);
        },
        [runFormatAction]
    );

    const handleInsertUrlConfirm = useCallback(
        (url: string, label: string) => {
            if (!insertModal) return;
            const { blockId, range } = insertModal;
            const block = blocks.find((b) => b.id === blockId);
            if (block && isMarkdownCapableBlock(block)) {
                const res = applyLinkInsert(getBlockMarkdownText(block), range, url, label);
                updateBlockById(blockId, (prev) => withBlockMarkdownText(prev, res.value));
                restoreSelection(fieldRefs.current[blockId] ?? null, res.selectionStart, res.selectionEnd);
                announce('Enlace insertado');
            }
            setInsertModal(null);
        },
        [announce, blocks, insertModal, updateBlockById]
    );

    const handleInsertImageConfirm = useCallback(
        (options: InlineImageOptions) => {
            if (!insertModal) return;
            const { blockId, range } = insertModal;
            const block = blocks.find((b) => b.id === blockId);
            if (block && isMarkdownCapableBlock(block)) {
                const res = applyInlineImageInsert(getBlockMarkdownText(block), range, options);
                updateBlockById(blockId, (prev) => withBlockMarkdownText(prev, res.value));
                restoreSelection(fieldRefs.current[blockId] ?? null, res.selectionStart, res.selectionEnd);
                announce('Imagen inline insertada');
            }
            setInsertModal(null);
        },
        [announce, blocks, insertModal, updateBlockById]
    );

    const handleInsertPostConfirm = useCallback(
        (refKey: string, label?: string) => {
            if (!insertModal) return;
            const { blockId, range } = insertModal;
            const block = blocks.find((b) => b.id === blockId);
            if (block && isMarkdownCapableBlock(block)) {
                const res = applyPostRefInsert(getBlockMarkdownText(block), range, refKey, label);
                updateBlockById(blockId, (prev) => withBlockMarkdownText(prev, res.value));
                restoreSelection(fieldRefs.current[blockId] ?? null, res.selectionStart, res.selectionEnd);
                announce('Referencia a artículo insertada');
            }
            setInsertModal(null);
        },
        [announce, blocks, insertModal, updateBlockById]
    );

    const handleSave = async (e: Event) => {
        e.preventDefault();
        if (saving) return;
        if (!title.trim()) {
            const msg = 'El título del artículo es obligatorio.';
            setError(msg);
            toast.warning(msg, { title: 'Falta el título' });
            return;
        }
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
            const cleanErr = formatFormErrorMessage(err, 'No se pudo guardar el artículo.');
            setError(cleanErr);
            toast.error(cleanErr, { title: 'Error al guardar artículo' });
            setSaving(false);
        }
    };

    const handleAddEditorSubmit = async (e: Event) => {
        e.preventDefault();
        if (!onAddEditor) return;
        if (!newEditorHex.trim()) {
            const msg = 'Ingresa el identificador del editor antes de agregarlo.';
            setEditorMsg(msg);
            toast.warning(msg, { title: 'Campo obligatorio' });
            return;
        }
        setEditorMsg(null);
        try {
            await onAddEditor(newEditorHex.trim(), newEditorRole);
            setNewEditorHex('');
            const msg = 'Editor agregado correctamente.';
            setEditorMsg(msg);
            toast.success(msg, { title: 'Editor agregado' });
        } catch (err) {
            const cleanErr = formatFormErrorMessage(err, 'No se pudo agregar al editor.');
            setEditorMsg(cleanErr);
            toast.error(cleanErr, { title: 'Error al agregar editor' });
        }
    };

    const registerFieldRef = (blockId: string) => (el: HTMLTextAreaElement | HTMLInputElement | null) => {
        fieldRefs.current[blockId] = el;
        if (el && el.tagName === 'TEXTAREA') {
            autoResizeTextarea(el as HTMLTextAreaElement);
        }
    };

    return (
        <form onSubmit={handleSave} className="space-y-6">
            {/* Región aria-live para feedback no intrusivo a lectores de pantalla */}
            <div role="status" aria-live="polite" className="sr-only">
                {statusAnnouncement}
            </div>

            {/* Barra superior sticky con controles accesibles y jerarquía clara */}
            <div className="sticky top-2 z-20 flex flex-wrap items-center justify-between gap-3 rounded-vj border border-vj-border bg-vj-surface/95 backdrop-blur-xl p-3.5 shadow-xl">
                <div
                    role="group"
                    aria-label="Modo de visualización del editor"
                    className="inline-flex items-center gap-1 rounded-vj-sm border border-vj-border bg-vj-bg-deep p-1"
                >
                    <button
                        type="button"
                        aria-pressed={viewMode === 'edit'}
                        onClick={() => setViewMode('edit')}
                        className={`inline-flex items-center gap-2 min-h-[36px] vj-hit-44 px-3.5 rounded-vj-sm text-xs font-bold transition-all cursor-pointer ${
                            viewMode === 'edit'
                                ? 'bg-vj-yellow text-vj-ink shadow-sm'
                                : 'text-vj-text-soft hover:text-vj-text'
                        }`}
                    >
                        <FontAwesomeIcon icon={faPen} className="text-xs" aria-hidden="true" />
                        <span>Editor</span>
                    </button>
                    <button
                        type="button"
                        aria-pressed={viewMode === 'split'}
                        onClick={() => setViewMode('split')}
                        className={`hidden xl:inline-flex items-center gap-2 min-h-[36px] vj-hit-44 px-3.5 rounded-vj-sm text-xs font-bold transition-all cursor-pointer ${
                            viewMode === 'split'
                                ? 'bg-vj-yellow text-vj-ink shadow-sm'
                                : 'text-vj-text-soft hover:text-vj-text'
                        }`}
                    >
                        <FontAwesomeIcon icon={faTableColumns} className="text-xs" aria-hidden="true" />
                        <span>Dividido</span>
                    </button>
                    <button
                        type="button"
                        aria-pressed={viewMode === 'preview'}
                        onClick={() => setViewMode('preview')}
                        className={`inline-flex items-center gap-2 min-h-[36px] vj-hit-44 px-3.5 rounded-vj-sm text-xs font-bold transition-all cursor-pointer ${
                            viewMode === 'preview'
                                ? 'bg-vj-yellow text-vj-ink shadow-sm'
                                : 'text-vj-text-soft hover:text-vj-text'
                        }`}
                    >
                        <FontAwesomeIcon icon={faEye} className="text-xs" aria-hidden="true" />
                        <span>Vista previa</span>
                    </button>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                    <label htmlFor={`${formPrefix}-status`} className="sr-only">
                        Estado del artículo
                    </label>
                    <select
                        id={`${formPrefix}-status`}
                        value={status}
                        onChange={(e) => setStatus((e.target as HTMLSelectElement).value as BlogStatus)}
                        className={BLOG_SELECT_COMPACT_CLASS}
                    >
                        <option value="draft">Borrador</option>
                        <option value="published">Publicado</option>
                        <option value="archived">Archivado</option>
                    </select>

                    <button
                        type="button"
                        onClick={onCancel}
                        className="inline-flex items-center justify-center min-h-[40px] vj-hit-44 px-4 rounded-vj-sm border border-vj-border bg-vj-surface-2 text-xs font-bold text-vj-text-soft hover:text-vj-text hover:border-vj-text-soft/45 transition-colors cursor-pointer"
                    >
                        Cancelar
                    </button>
                    <button
                        type="submit"
                        disabled={saving || !title.trim()}
                        className="inline-flex items-center justify-center gap-2 min-h-[40px] vj-hit-44 px-5 rounded-vj-sm bg-vj-yellow text-vj-ink text-xs font-black hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed shadow-md transition-all cursor-pointer"
                    >
                        <FontAwesomeIcon icon={faFloppyDisk} className="text-xs" aria-hidden="true" />
                        <span>{saving ? 'Guardando...' : initialPost ? 'Guardar cambios' : 'Crear artículo'}</span>
                    </button>
                </div>
            </div>

            {error && (
                <div role="alert" className="rounded-vj border border-vj-red/60 bg-vj-red/15 text-vj-red p-4 text-sm font-bold">
                    <span>{error}</span>
                </div>
            )}

            {/* Metadatos del artículo (colapsable al editar para priorizar el lienzo de escritura) */}
            <section className="rounded-vj border border-vj-border bg-vj-surface overflow-hidden">
                <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-vj-border/70">
                    <div className="flex items-center gap-3 min-w-0">
                        <span
                            className="w-8 h-8 rounded-vj-sm bg-vj-cyan/15 border border-vj-cyan/40 text-vj-cyan flex items-center justify-center flex-shrink-0"
                            aria-hidden="true"
                        >
                            <FontAwesomeIcon icon={faSliders} className="text-xs" />
                        </span>
                        <div className="min-w-0">
                            <h2 className="text-sm font-black text-vj-text">Metadatos del artículo</h2>
                            {!metadataOpen && (
                                <p className="text-xs text-vj-muted truncate">
                                    {title || 'Sin título'} · /{slug || 'sin-slug'} · {category}
                                </p>
                            )}
                        </div>
                    </div>
                    <button
                        type="button"
                        aria-expanded={metadataOpen}
                        aria-controls={`${formPrefix}-metadata-panel`}
                        onClick={() => setMetadataOpen((v) => !v)}
                        className="inline-flex items-center gap-2 min-h-[40px] vj-hit-44 px-3.5 rounded-vj-sm border border-vj-border bg-vj-surface-2 text-xs font-bold text-vj-text-soft hover:text-vj-text hover:border-vj-text-soft/45 transition-colors cursor-pointer"
                    >
                        <span>{metadataOpen ? 'Ocultar metadatos' : 'Editar metadatos'}</span>
                        <FontAwesomeIcon
                            icon={faChevronDown}
                            className={`text-xs transition-transform ${metadataOpen ? 'rotate-180' : ''}`}
                            aria-hidden="true"
                        />
                    </button>
                </div>

                {metadataOpen && (
                    <div
                        id={`${formPrefix}-metadata-panel`}
                        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 p-5 sm:p-6"
                    >
                        <div className="md:col-span-2 lg:col-span-2 flex flex-col gap-1.5">
                            <label htmlFor={`${formPrefix}-title`} className={BLOG_LABEL_CLASS}>
                                Título <span className="text-vj-yellow">*</span>
                            </label>
                            <input
                                id={`${formPrefix}-title`}
                                type="text"
                                required
                                value={title}
                                onInput={(e) => handleTitleChange((e.target as HTMLInputElement).value)}
                                placeholder="Ej: Cómo creamos nuestro primer juego indie en Venezuela"
                                className={`${BLOG_INPUT_CLASS} font-bold`}
                            />
                        </div>

                        <div className="flex flex-col gap-1.5">
                            <label htmlFor={`${formPrefix}-slug`} className={BLOG_LABEL_CLASS}>
                                Slug (URL) <span className="text-vj-yellow">*</span>
                            </label>
                            <div className="vj-search-shell flex items-center min-h-[44px] w-full rounded-vj-sm bg-vj-bg-deep border border-vj-border hover:border-vj-text-soft/45 transition-colors overflow-hidden">
                                <span
                                    className="h-full min-h-[44px] px-3 flex items-center bg-vj-surface-2 border-r border-vj-border text-xs font-mono font-bold text-vj-cyan select-none flex-shrink-0"
                                    aria-hidden="true"
                                >
                                    /blog/
                                </span>
                                <input
                                    id={`${formPrefix}-slug`}
                                    type="text"
                                    required
                                    value={slug}
                                    onInput={(e) => {
                                        setSlugTouched(true);
                                        setSlug((e.target as HTMLInputElement).value);
                                    }}
                                    placeholder="mi-primer-articulo"
                                    className="flex-1 min-w-0 min-h-[44px] bg-transparent px-3 font-mono text-sm text-vj-text placeholder:text-vj-muted"
                                />
                            </div>
                        </div>

                        <div className="flex flex-col gap-1.5">
                            <label htmlFor={`${formPrefix}-category`} className={BLOG_LABEL_CLASS}>
                                Categoría
                            </label>
                            <select
                                id={`${formPrefix}-category`}
                                value={category}
                                onChange={(e) => setCategory((e.target as HTMLSelectElement).value)}
                                className={BLOG_SELECT_CLASS}
                            >
                                {BLOG_CATEGORIES.map((c) => (
                                    <option key={c.value} value={c.value}>
                                        {c.label}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="md:col-span-2 lg:col-span-2 flex flex-col gap-1.5">
                            <label htmlFor={`${formPrefix}-excerpt`} className={BLOG_LABEL_CLASS}>
                                Extracto / Resumen
                            </label>
                            <textarea
                                id={`${formPrefix}-excerpt`}
                                rows={2}
                                value={excerpt}
                                onInput={(e) => setExcerpt((e.target as HTMLTextAreaElement).value)}
                                placeholder="Breve resumen que aparecerá en las tarjetas del blog..."
                                className={`${BLOG_TEXTAREA_CLASS} min-h-[82px]`}
                            />
                        </div>

                        <div className="flex flex-col gap-1.5">
                            <label htmlFor={`${formPrefix}-cover`} className={BLOG_LABEL_CLASS}>
                                URL de portada
                            </label>
                            <div className="flex items-center gap-2.5">
                                <input
                                    id={`${formPrefix}-cover`}
                                    type="url"
                                    value={coverImage}
                                    onInput={(e) => setCoverImage((e.target as HTMLInputElement).value)}
                                    placeholder="https://.../portada.jpg"
                                    className={BLOG_INPUT_CLASS}
                                />
                                {coverImage.trim() && (
                                    <div
                                        className="w-14 h-11 rounded-vj-sm border border-vj-border bg-vj-bg-deep overflow-hidden flex-shrink-0"
                                        aria-hidden="true"
                                    >
                                        <img
                                            src={coverImage.trim()}
                                            alt=""
                                            className="w-full h-full object-cover"
                                        />
                                    </div>
                                )}
                            </div>
                            <p className={BLOG_HINT_CLASS}>Imagen horizontal (16:9) recomendada.</p>
                        </div>

                        <div className="flex flex-col gap-1.5">
                            <label htmlFor={`${formPrefix}-tags`} className={BLOG_LABEL_CLASS}>
                                Tags
                            </label>
                            <input
                                id={`${formPrefix}-tags`}
                                type="text"
                                value={tagsInput}
                                onInput={(e) => setTagsInput((e.target as HTMLInputElement).value)}
                                placeholder="indie, godot, gamejam"
                                className={BLOG_INPUT_CLASS}
                            />
                            {tagsInput.trim() ? (
                                <div className="flex flex-wrap gap-1 pt-0.5">
                                    {tagsInput
                                        .split(',')
                                        .map((t) => t.trim())
                                        .filter(Boolean)
                                        .slice(0, 6)
                                        .map((tag) => (
                                            <span
                                                key={tag}
                                                className="px-2 py-0.5 rounded-vj-sm bg-vj-cyan/15 border border-vj-cyan/40 text-vj-cyan text-xs font-bold"
                                            >
                                                #{tag}
                                            </span>
                                        ))}
                                </div>
                            ) : (
                                <p className={BLOG_HINT_CLASS}>Separados por coma.</p>
                            )}
                        </div>
                    </div>
                )}
            </section>

            {/* Cuerpo por bloques/párrafos o Vista previa */}
            {viewMode === 'preview' ? (
                <div className="rounded-vj border border-vj-border bg-vj-surface p-6 sm:p-10 lg:p-12 space-y-6">
                    <h2 className="text-[length:var(--vj-text-display)] font-black text-vj-text text-balance">
                        {title || 'Sin título'}
                    </h2>
                    {excerpt && <p className="text-vj-text-soft text-lg text-pretty max-w-4xl">{excerpt}</p>}
                    <BlogContentRenderer
                        document={previewDoc}
                        postsById={postsById}
                        postsBySlug={postsBySlug}
                    />
                </div>
            ) : (
                <div
                    className={`grid gap-6 items-start ${
                        viewMode === 'split'
                            ? 'grid-cols-1 lg:grid-cols-[240px_minmax(0,1fr)] xl:grid-cols-[232px_minmax(0,1.05fr)_minmax(0,0.95fr)]'
                            : 'grid-cols-1 lg:grid-cols-[248px_minmax(0,1fr)]'
                    }`}
                >
                    {/* Panel flotante izquierdo (sticky en desktop) */}
                    <aside
                        aria-label="Herramientas de formato e inserción de bloques"
                        className="hidden lg:flex flex-col gap-5 sticky top-20 rounded-vj border border-vj-border bg-vj-surface p-4 shadow-xl"
                    >
                        <div className="space-y-1 border-b border-vj-border/70 pb-3">
                            <span className="text-xs font-black uppercase tracking-widest text-vj-muted">
                                Formato de selección
                            </span>
                            <div className="text-xs font-bold text-vj-cyan truncate">
                                {activeBlock
                                    ? `Bloque #${activeBlockIndex + 1} · ${BLOCK_TYPE_LABELS[activeBlock.type]}`
                                    : 'Selecciona un bloque'}
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                            {FORMAT_BUTTONS.map((btn) => (
                                <button
                                    key={btn.action}
                                    type="button"
                                    aria-disabled={!activeBlockSupportsMarkdown}
                                    onMouseDown={(e) => e.preventDefault()}
                                    onClick={() => {
                                        if (!activeBlockSupportsMarkdown) return;
                                        runFormatAction(btn.action);
                                    }}
                                    title={`${btn.label} (${btn.shortcut})`}
                                    className={`inline-flex items-center gap-2 min-h-[36px] vj-hit-44 px-2.5 rounded-vj-sm border text-xs font-bold transition-all ${
                                        activeBlockSupportsMarkdown
                                            ? 'border-vj-border bg-vj-surface-2 text-vj-text hover:bg-vj-cyan/15 hover:border-vj-cyan/50 cursor-pointer'
                                            : 'border-vj-border/50 bg-vj-bg-deep text-vj-muted cursor-not-allowed'
                                    }`}
                                >
                                    <FontAwesomeIcon
                                        icon={btn.icon}
                                        className={`text-xs ${activeBlockSupportsMarkdown ? 'text-vj-cyan' : 'opacity-40'}`}
                                        aria-hidden="true"
                                    />
                                    <span className="truncate">{btn.shortLabel}</span>
                                </button>
                            ))}
                        </div>

                        {!activeBlockSupportsMarkdown && activeBlock && (
                            <p className="text-xs leading-snug text-vj-muted">
                                El bloque <span className="font-bold">{BLOCK_TYPE_LABELS[activeBlock.type]}</span> no usa Markdown inline.
                            </p>
                        )}

                        <div className="border-t border-vj-border/70 pt-4 space-y-2.5">
                            <span className="text-xs font-black uppercase tracking-widest text-vj-muted">
                                Insertar debajo
                            </span>
                            <div className="grid grid-cols-2 gap-2">
                                {BLOCK_TYPE_ITEMS.map((item) => (
                                    <button
                                        key={item.type}
                                        type="button"
                                        onClick={() =>
                                            insertBlockAt(
                                                item.type,
                                                activeBlockIndex >= 0 ? activeBlockIndex : blocks.length - 1
                                            )
                                        }
                                        className="inline-flex items-center gap-2 min-h-[36px] vj-hit-44 px-2.5 rounded-vj-sm border border-vj-border bg-vj-surface-2 text-xs font-semibold text-vj-text-soft hover:border-vj-cyan/50 hover:text-vj-text transition-colors cursor-pointer"
                                    >
                                        <FontAwesomeIcon icon={item.icon} className="text-xs text-vj-muted" aria-hidden="true" />
                                        <span className="truncate">{item.label}</span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="border-t border-vj-border/70 pt-3">
                            <div className="rounded-vj-sm border border-vj-border bg-vj-bg-deep p-3 space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-vj-text">
                                        <FontAwesomeIcon icon={faLightbulb} className="text-xs text-vj-yellow" aria-hidden="true" />
                                        <span>Sugerencia</span>
                                    </span>
                                    <button
                                        type="button"
                                        aria-expanded={shortcutsOpen}
                                        onClick={() => setShortcutsOpen((v) => !v)}
                                        className="text-xs font-bold text-vj-cyan hover:underline cursor-pointer vj-hit-44"
                                    >
                                        {shortcutsOpen ? 'Ocultar atajos' : 'Ver atajos'}
                                    </button>
                                </div>
                                <p className="text-xs leading-relaxed text-vj-muted">
                                    Arrastra el ícono <span className="font-mono text-vj-text-soft">⋮⋮</span> de cualquier bloque para reordenarlo o agiliza el formato con atajos.
                                </p>
                                {shortcutsOpen && (
                                    <ul className="pt-1.5 border-t border-vj-border/60 space-y-1.5 text-xs text-vj-text-soft">
                                        <li className="flex items-center justify-between gap-2">
                                            <span>Negrita</span>
                                            <kbd className="px-1.5 py-0.5 rounded-vj-sm bg-vj-surface border border-vj-border font-mono text-xs text-vj-text">Ctrl+B</kbd>
                                        </li>
                                        <li className="flex items-center justify-between gap-2">
                                            <span>Cursiva</span>
                                            <kbd className="px-1.5 py-0.5 rounded-vj-sm bg-vj-surface border border-vj-border font-mono text-xs text-vj-text">Ctrl+I</kbd>
                                        </li>
                                        <li className="flex items-center justify-between gap-2">
                                            <span>Insertar URL</span>
                                            <kbd className="px-1.5 py-0.5 rounded-vj-sm bg-vj-surface border border-vj-border font-mono text-xs text-vj-text">Ctrl+K</kbd>
                                        </li>
                                        <li className="flex items-center justify-between gap-2">
                                            <span>Nuevo bloque</span>
                                            <kbd className="px-1.5 py-0.5 rounded-vj-sm bg-vj-surface border border-vj-border font-mono text-xs text-vj-text">Ctrl+Enter</kbd>
                                        </li>
                                        <li className="flex items-center justify-between gap-2">
                                            <span>Reordenar (foco en ⋮⋮)</span>
                                            <kbd className="px-1.5 py-0.5 rounded-vj-sm bg-vj-surface border border-vj-border font-mono text-xs text-vj-text">↑ / ↓</kbd>
                                        </li>
                                    </ul>
                                )}
                            </div>
                        </div>
                    </aside>

                    {/* Columna principal amplia de bloques */}
                    <div className="space-y-4 min-w-0">
                        {/* Barra móvil / tablet compacta */}
                        <div className="lg:hidden sticky top-20 z-10 rounded-vj border border-vj-border bg-vj-surface/95 backdrop-blur-xl p-2.5 flex flex-wrap items-center gap-1.5 shadow-lg">
                            <span className="text-xs font-black uppercase tracking-wider text-vj-cyan px-1.5">
                                {activeBlock ? `#${activeBlockIndex + 1}` : 'Formato'}
                            </span>
                            {FORMAT_BUTTONS.map((btn) => (
                                <button
                                    key={btn.action}
                                    type="button"
                                    aria-disabled={!activeBlockSupportsMarkdown}
                                    onMouseDown={(e) => e.preventDefault()}
                                    onClick={() => {
                                        if (!activeBlockSupportsMarkdown) return;
                                        runFormatAction(btn.action);
                                    }}
                                    className="inline-flex items-center gap-1.5 min-h-[36px] vj-hit-44 px-2.5 rounded-vj-sm border border-vj-border bg-vj-surface-2 text-xs font-bold text-vj-text cursor-pointer"
                                >
                                    <FontAwesomeIcon icon={btn.icon} className="text-xs text-vj-cyan" aria-hidden="true" />
                                    <span>{btn.shortLabel}</span>
                                </button>
                            ))}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <h2 className="text-lg font-black text-vj-text">
                                Contenido del artículo <span className="text-vj-muted font-bold text-sm">({blocks.length} bloques)</span>
                            </h2>
                            <div className="flex flex-wrap gap-1.5 lg:hidden">
                                {BLOCK_TYPE_ITEMS.map(({ type, label }) => (
                                    <button
                                        key={type}
                                        type="button"
                                        onClick={() => insertBlockAt(type)}
                                        className="inline-flex items-center gap-1.5 min-h-[36px] vj-hit-44 px-3 rounded-vj-sm border border-vj-border bg-vj-surface text-xs font-bold text-vj-text-soft hover:text-vj-text cursor-pointer"
                                    >
                                        <FontAwesomeIcon icon={faPlus} className="text-xs" aria-hidden="true" />
                                        <span>{label}</span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="space-y-3">
                            {blocks.map((block, index) => {
                                const isActive = block.id === activeBlockId;
                                const isDragging = dragState?.blockId === block.id;
                                const showDropBefore =
                                    Boolean(dragState) &&
                                    dragState!.targetIndex === index &&
                                    dragState!.fromIndex !== index &&
                                    dragState!.fromIndex !== index - 1;
                                const showDropAfterLast =
                                    Boolean(dragState) &&
                                    index === blocks.length - 1 &&
                                    dragState!.targetIndex === blocks.length &&
                                    dragState!.fromIndex !== blocks.length - 1;
                                const supportsMd = isMarkdownCapableBlock(block);
                                const fieldId = `${formPrefix}-block-${block.id}`;

                                return (
                                    <div key={block.id} className="space-y-2">
                                        {showDropBefore && (
                                            <div
                                                aria-hidden="true"
                                                className="h-1 rounded-full bg-vj-cyan shadow-[0_0_12px_rgba(34,211,238,0.75)] transition-all"
                                            />
                                        )}
                                        <div
                                            ref={(el) => {
                                                blockCardRefs.current[block.id] = el;
                                            }}
                                            onClick={() => setActiveBlockId(block.id)}
                                            className={`group rounded-vj border p-4 sm:p-5 space-y-3.5 transition-all ${
                                                isDragging
                                                    ? 'opacity-45 scale-[0.99] border-dashed border-vj-cyan bg-vj-surface/60'
                                                    : isActive
                                                        ? 'border-vj-cyan/70 bg-vj-surface ring-1 ring-vj-cyan/25 shadow-lg'
                                                        : 'border-vj-border bg-vj-surface/75 hover:border-vj-text-soft/45'
                                            }`}
                                        >
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <div className="flex items-center gap-2 min-w-0">
                                                    <button
                                                        type="button"
                                                        disabled={blocks.length <= 1}
                                                        onPointerDown={(e) => startBlockDrag(e, block.id, index)}
                                                        onKeyDown={(e) => {
                                                            if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
                                                                e.preventDefault();
                                                                moveBlock(index, -1);
                                                            } else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
                                                                e.preventDefault();
                                                                moveBlock(index, 1);
                                                            }
                                                        }}
                                                        className="inline-flex items-center justify-center min-h-[32px] min-w-[32px] vj-hit-44 rounded-vj-sm text-vj-muted hover:text-vj-cyan hover:bg-vj-cyan/10 disabled:opacity-25 disabled:cursor-not-allowed touch-none cursor-grab active:cursor-grabbing transition-colors flex-shrink-0"
                                                        title="Arrastra para reordenar · Usa ↑/↓ con teclado"
                                                        aria-label={`Reordenar bloque ${index + 1} (${BLOCK_TYPE_LABELS[block.type]}). Arrastra o usa flechas arriba y abajo`}
                                                    >
                                                        <FontAwesomeIcon icon={faGripVertical} className="text-xs" aria-hidden="true" />
                                                    </button>
                                                    <span
                                                        onPointerDown={(e) => startBlockDrag(e, block.id, index)}
                                                        className={`text-xs font-black uppercase tracking-widest text-vj-cyan select-none ${
                                                            blocks.length > 1 ? 'touch-none cursor-grab active:cursor-grabbing' : ''
                                                        }`}
                                                    >
                                                        #{index + 1} · {BLOCK_TYPE_LABELS[block.type]}
                                                    </span>
                                                    {block.type === 'image' && (
                                                        <span className="text-xs text-vj-muted truncate">
                                                            (formato aplica al pie de foto)
                                                        </span>
                                                    )}
                                                </div>

                                                <div className="flex items-center gap-1.5 flex-wrap">
                                                    {/* Mini-barra contextual inline por bloque */}
                                                    {supportsMd && (
                                                        <div
                                                            role="group"
                                                            aria-label={`Formato para bloque ${index + 1}`}
                                                            className={`flex items-center gap-1 mr-1 pr-2 border-r border-vj-border/80 transition-opacity ${
                                                                isActive ? 'opacity-100' : 'opacity-80 group-hover:opacity-100'
                                                            }`}
                                                        >
                                                            {FORMAT_BUTTONS.map((btn) => (
                                                                <button
                                                                    key={btn.action}
                                                                    type="button"
                                                                    onMouseDown={(e) => e.preventDefault()}
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        setActiveBlockId(block.id);
                                                                        runFormatAction(btn.action, block.id);
                                                                    }}
                                                                    className="inline-flex items-center justify-center min-h-[32px] min-w-[32px] vj-hit-44 rounded-vj-sm border border-transparent hover:border-vj-cyan/45 hover:bg-vj-cyan/15 text-vj-text-soft hover:text-vj-cyan transition-colors cursor-pointer"
                                                                    title={`${btn.label} (${btn.shortcut})`}
                                                                    aria-label={`${btn.label} en bloque ${index + 1}`}
                                                                >
                                                                    <FontAwesomeIcon icon={btn.icon} className="text-xs" aria-hidden="true" />
                                                                </button>
                                                            ))}
                                                        </div>
                                                    )}

                                                    <button
                                                        type="button"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            duplicateBlock(index);
                                                        }}
                                                        className="inline-flex items-center justify-center min-h-[32px] min-w-[32px] vj-hit-44 rounded-vj-sm border border-vj-border bg-vj-surface-2 text-vj-text-soft hover:text-vj-text hover:border-vj-text-soft/45 transition-colors cursor-pointer"
                                                        title="Duplicar bloque"
                                                        aria-label={`Duplicar bloque ${index + 1}`}
                                                    >
                                                        <FontAwesomeIcon icon={faCopy} className="text-xs" aria-hidden="true" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            removeBlock(index);
                                                        }}
                                                        disabled={blocks.length <= 1}
                                                        className="inline-flex items-center justify-center min-h-[32px] min-w-[32px] vj-hit-44 rounded-vj-sm border border-vj-red/45 bg-vj-red/15 text-vj-red hover:bg-vj-red/25 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
                                                        title="Eliminar bloque"
                                                        aria-label={`Eliminar bloque ${index + 1}`}
                                                    >
                                                        <FontAwesomeIcon icon={faTrash} className="text-xs" aria-hidden="true" />
                                                    </button>
                                                </div>
                                            </div>

                                            {block.type === 'paragraph' && (
                                                <div>
                                                    <label htmlFor={fieldId} className="sr-only">
                                                        Contenido del bloque {index + 1}: Párrafo
                                                    </label>
                                                    <textarea
                                                        id={fieldId}
                                                        ref={registerFieldRef(block.id)}
                                                        rows={3}
                                                        value={block.md}
                                                        onFocus={() => setActiveBlockId(block.id)}
                                                        onKeyDown={(e) => handleFieldKeyDown(e, block.id)}
                                                        onInput={(e) => {
                                                            const target = e.target as HTMLTextAreaElement;
                                                            autoResizeTextarea(target);
                                                            updateBlock(index, () => ({
                                                                ...block,
                                                                md: target.value,
                                                            }));
                                                        }}
                                                        placeholder="Escribe en Markdown (**negrita**, *cursiva*, `código`, [enlace](url), [[post:slug]])..."
                                                        className={`${BLOG_TEXTAREA_CLASS} text-base`}
                                                    />
                                                </div>
                                            )}

                                            {block.type === 'heading' && (
                                                <div className="flex flex-col sm:flex-row gap-2.5">
                                                    <label htmlFor={`${fieldId}-level`} className="sr-only">
                                                        Nivel de encabezado del bloque {index + 1}
                                                    </label>
                                                    <select
                                                        id={`${fieldId}-level`}
                                                        value={block.level}
                                                        onChange={(e) =>
                                                            updateBlock(index, () => ({
                                                                ...block,
                                                                level: Number((e.target as HTMLSelectElement).value) as 2 | 3 | 4,
                                                            }))
                                                        }
                                                        className={`${BLOG_SELECT_CLASS} sm:w-44 font-bold flex-shrink-0`}
                                                    >
                                                        <option value={2}>H2 · Sección</option>
                                                        <option value={3}>H3 · Subsección</option>
                                                        <option value={4}>H4 · Detalle</option>
                                                    </select>
                                                    <label htmlFor={fieldId} className="sr-only">
                                                        Texto del título del bloque {index + 1}
                                                    </label>
                                                    <input
                                                        id={fieldId}
                                                        ref={registerFieldRef(block.id)}
                                                        type="text"
                                                        value={block.md}
                                                        onFocus={() => setActiveBlockId(block.id)}
                                                        onKeyDown={(e) => handleFieldKeyDown(e, block.id)}
                                                        onInput={(e) =>
                                                            updateBlock(index, () => ({
                                                                ...block,
                                                                md: (e.target as HTMLInputElement).value,
                                                            }))
                                                        }
                                                        placeholder="Texto del subtítulo..."
                                                        className={`${BLOG_INPUT_CLASS} flex-1 font-bold text-base`}
                                                    />
                                                </div>
                                            )}

                                            {block.type === 'quote' && (
                                                <div>
                                                    <label htmlFor={fieldId} className="sr-only">
                                                        Texto de la cita del bloque {index + 1}
                                                    </label>
                                                    <textarea
                                                        id={fieldId}
                                                        ref={registerFieldRef(block.id)}
                                                        rows={2}
                                                        value={block.md}
                                                        onFocus={() => setActiveBlockId(block.id)}
                                                        onKeyDown={(e) => handleFieldKeyDown(e, block.id)}
                                                        onInput={(e) => {
                                                            const target = e.target as HTMLTextAreaElement;
                                                            autoResizeTextarea(target);
                                                            updateBlock(index, () => ({
                                                                ...block,
                                                                md: target.value,
                                                            }));
                                                        }}
                                                        placeholder="Texto de la cita..."
                                                        className={`${BLOG_TEXTAREA_CLASS} text-base italic border-l-4 border-l-vj-cyan`}
                                                    />
                                                </div>
                                            )}

                                            {block.type === 'list' && (
                                                <div className="space-y-2.5">
                                                    <label className="inline-flex items-center gap-2.5 min-h-[36px] text-xs font-semibold text-vj-text-soft cursor-pointer">
                                                        <input
                                                            type="checkbox"
                                                            className="w-4 h-4 rounded-vj-sm border-vj-border bg-vj-bg-deep accent-[#22D3EE]"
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
                                                    <label htmlFor={fieldId} className="sr-only">
                                                        Elementos de la lista del bloque {index + 1}
                                                    </label>
                                                    <textarea
                                                        id={fieldId}
                                                        ref={registerFieldRef(block.id)}
                                                        rows={3}
                                                        value={block.items.join('\n')}
                                                        onFocus={() => setActiveBlockId(block.id)}
                                                        onKeyDown={(e) => handleFieldKeyDown(e, block.id)}
                                                        onInput={(e) => {
                                                            const target = e.target as HTMLTextAreaElement;
                                                            autoResizeTextarea(target);
                                                            updateBlock(index, () => ({
                                                                ...block,
                                                                items: target.value.split('\n'),
                                                            }));
                                                        }}
                                                        placeholder="Un elemento por línea (soporta Markdown inline)..."
                                                        className={BLOG_TEXTAREA_CLASS}
                                                    />
                                                </div>
                                            )}

                                            {block.type === 'code' && (
                                                <div className="space-y-2.5">
                                                    <div className="sm:max-w-xs">
                                                        <label htmlFor={`${fieldId}-lang`} className="sr-only">
                                                            Lenguaje de código del bloque {index + 1}
                                                        </label>
                                                        <input
                                                            id={`${fieldId}-lang`}
                                                            type="text"
                                                            value={block.lang ?? ''}
                                                            onFocus={() => setActiveBlockId(block.id)}
                                                            onInput={(e) =>
                                                                updateBlock(index, () => ({
                                                                    ...block,
                                                                    lang: (e.target as HTMLInputElement).value,
                                                                }))
                                                            }
                                                            placeholder="Lenguaje (ej: ts, gdscript, csharp)"
                                                            className={`${BLOG_INPUT_COMPACT_CLASS} font-mono`}
                                                        />
                                                    </div>
                                                    <div>
                                                        <label htmlFor={fieldId} className="sr-only">
                                                            Código fuente del bloque {index + 1}
                                                        </label>
                                                        <textarea
                                                            id={fieldId}
                                                            ref={registerFieldRef(block.id)}
                                                            rows={4}
                                                            value={block.code}
                                                            onFocus={() => setActiveBlockId(block.id)}
                                                            onInput={(e) => {
                                                                const target = e.target as HTMLTextAreaElement;
                                                                autoResizeTextarea(target);
                                                                updateBlock(index, () => ({
                                                                    ...block,
                                                                    code: target.value,
                                                                }));
                                                            }}
                                                            placeholder="Código fuente..."
                                                            className={`${BLOG_TEXTAREA_CLASS} bg-vj-bg-deep font-mono`}
                                                        />
                                                    </div>
                                                </div>
                                            )}

                                            {block.type === 'callout' && (
                                                <div className="space-y-2.5">
                                                    <div className="flex flex-col sm:flex-row gap-2.5">
                                                        <label htmlFor={`${fieldId}-kind`} className="sr-only">
                                                            Tipo de callout del bloque {index + 1}
                                                        </label>
                                                        <select
                                                            id={`${fieldId}-kind`}
                                                            value={block.kind}
                                                            onChange={(e) =>
                                                                updateBlock(index, () => ({
                                                                    ...block,
                                                                    kind: (e.target as HTMLSelectElement).value as BlogCalloutKind,
                                                                }))
                                                            }
                                                            className={`${BLOG_SELECT_CLASS} sm:w-40 flex-shrink-0`}
                                                        >
                                                            <option value="info">Info</option>
                                                            <option value="note">Nota</option>
                                                            <option value="tip">Tip</option>
                                                            <option value="warning">Aviso</option>
                                                            <option value="danger">Peligro</option>
                                                            <option value="success">Éxito</option>
                                                        </select>
                                                        <label htmlFor={`${fieldId}-title`} className="sr-only">
                                                            Título del callout del bloque {index + 1}
                                                        </label>
                                                        <input
                                                            id={`${fieldId}-title`}
                                                            type="text"
                                                            value={block.title ?? ''}
                                                            onFocus={() => setActiveBlockId(block.id)}
                                                            onInput={(e) =>
                                                                updateBlock(index, () => ({
                                                                    ...block,
                                                                    title: (e.target as HTMLInputElement).value,
                                                                }))
                                                            }
                                                            placeholder="Título del callout..."
                                                            className={`${BLOG_INPUT_CLASS} flex-1`}
                                                        />
                                                    </div>
                                                    <div>
                                                        <label htmlFor={fieldId} className="sr-only">
                                                            Contenido del callout del bloque {index + 1}
                                                        </label>
                                                        <textarea
                                                            id={fieldId}
                                                            ref={registerFieldRef(block.id)}
                                                            rows={2}
                                                            value={block.md}
                                                            onFocus={() => setActiveBlockId(block.id)}
                                                            onKeyDown={(e) => handleFieldKeyDown(e, block.id)}
                                                            onInput={(e) => {
                                                                const target = e.target as HTMLTextAreaElement;
                                                                autoResizeTextarea(target);
                                                                updateBlock(index, () => ({
                                                                    ...block,
                                                                    md: target.value,
                                                                }));
                                                            }}
                                                            placeholder="Contenido en Markdown..."
                                                            className={BLOG_TEXTAREA_CLASS}
                                                        />
                                                    </div>
                                                </div>
                                            )}

                                            {block.type === 'image' && (
                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                    <div className="flex flex-col gap-1">
                                                        <label htmlFor={`${fieldId}-url`} className="text-xs font-bold text-vj-text-soft">
                                                            URL de imagen
                                                        </label>
                                                        <input
                                                            id={`${fieldId}-url`}
                                                            type="url"
                                                            value={block.url}
                                                            onFocus={() => setActiveBlockId(block.id)}
                                                            onInput={(e) =>
                                                                updateBlock(index, () => ({
                                                                    ...block,
                                                                    url: (e.target as HTMLInputElement).value,
                                                                }))
                                                            }
                                                            placeholder="https://.../imagen.png"
                                                            className={`${BLOG_INPUT_CLASS} font-mono`}
                                                        />
                                                    </div>
                                                    <div className="flex flex-col gap-1">
                                                        <label htmlFor={`${fieldId}-alt`} className="text-xs font-bold text-vj-text-soft">
                                                            Texto alternativo (alt)
                                                        </label>
                                                        <input
                                                            id={`${fieldId}-alt`}
                                                            type="text"
                                                            value={block.alt}
                                                            onFocus={() => setActiveBlockId(block.id)}
                                                            onInput={(e) =>
                                                                updateBlock(index, () => ({
                                                                    ...block,
                                                                    alt: (e.target as HTMLInputElement).value,
                                                                }))
                                                            }
                                                            placeholder="Descripción breve para accesibilidad"
                                                            className={BLOG_INPUT_CLASS}
                                                        />
                                                    </div>
                                                    <div className="sm:col-span-2 flex flex-col gap-1">
                                                        <label htmlFor={fieldId} className="text-xs font-bold text-vj-text-soft">
                                                            Pie de foto (opcional)
                                                        </label>
                                                        <input
                                                            id={fieldId}
                                                            ref={registerFieldRef(block.id)}
                                                            type="text"
                                                            value={block.caption ?? ''}
                                                            onFocus={() => setActiveBlockId(block.id)}
                                                            onKeyDown={(e) => handleFieldKeyDown(e, block.id)}
                                                            onInput={(e) =>
                                                                updateBlock(index, () => ({
                                                                    ...block,
                                                                    caption: (e.target as HTMLInputElement).value,
                                                                }))
                                                            }
                                                            placeholder="Soporta Markdown inline..."
                                                            className={BLOG_INPUT_CLASS}
                                                        />
                                                    </div>
                                                </div>
                                            )}

                                            {block.type === 'embed' && (
                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                    <div className="flex flex-col gap-1">
                                                        <label htmlFor={fieldId} className="text-xs font-bold text-vj-text-soft">
                                                            URL embebida
                                                        </label>
                                                        <input
                                                            id={fieldId}
                                                            ref={registerFieldRef(block.id)}
                                                            type="url"
                                                            value={block.url}
                                                            onFocus={() => setActiveBlockId(block.id)}
                                                            onInput={(e) =>
                                                                updateBlock(index, () => ({
                                                                    ...block,
                                                                    url: (e.target as HTMLInputElement).value,
                                                                }))
                                                            }
                                                            placeholder="https://youtube.com/... o itch.io"
                                                            className={`${BLOG_INPUT_CLASS} font-mono`}
                                                        />
                                                    </div>
                                                    <div className="flex flex-col gap-1">
                                                        <label htmlFor={`${fieldId}-embed-title`} className="text-xs font-bold text-vj-text-soft">
                                                            Título accesible
                                                        </label>
                                                        <input
                                                            id={`${fieldId}-embed-title`}
                                                            type="text"
                                                            value={block.title ?? ''}
                                                            onFocus={() => setActiveBlockId(block.id)}
                                                            onInput={(e) =>
                                                                updateBlock(index, () => ({
                                                                    ...block,
                                                                    title: (e.target as HTMLInputElement).value,
                                                                }))
                                                            }
                                                            placeholder="Ej: Tráiler oficial del juego"
                                                            className={BLOG_INPUT_CLASS}
                                                        />
                                                    </div>
                                                </div>
                                            )}
                                        </div>

                                        {/* Indicador de soltado al final de la lista */}
                                        {showDropAfterLast && (
                                            <div
                                                aria-hidden="true"
                                                className="h-1 rounded-full bg-vj-cyan shadow-[0_0_12px_rgba(34,211,238,0.75)] transition-all"
                                            />
                                        )}

                                        {/* Separador accesible para insertar un párrafo debajo */}
                                        <div className="flex items-center justify-center">
                                            <button
                                                type="button"
                                                onClick={() => insertBlockAt('paragraph', index)}
                                                className="inline-flex items-center gap-1.5 min-h-[32px] vj-hit-44 px-3 rounded-vj-sm border border-transparent hover:border-vj-cyan/45 text-xs font-bold text-vj-muted hover:text-vj-cyan hover:bg-vj-cyan/10 transition-colors cursor-pointer"
                                                aria-label={`Insertar nuevo párrafo después del bloque ${index + 1}`}
                                            >
                                                <FontAwesomeIcon icon={faPlus} className="text-xs" aria-hidden="true" />
                                                <span>Añadir párrafo</span>
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        {/* Indicador flotante del bloque que se está arrastrando */}
                        {dragState && (() => {
                            const dragged = blocks[dragState.fromIndex];
                            if (!dragged) return null;
                            return (
                                <div
                                    aria-hidden="true"
                                    style={{
                                        left: `${dragState.clientX + 14}px`,
                                        top: `${dragState.clientY - 18}px`,
                                    }}
                                    className="fixed z-[120] pointer-events-none inline-flex items-center gap-2 px-3 py-1.5 rounded-vj-sm border border-vj-cyan bg-vj-surface backdrop-blur-md text-xs font-black uppercase tracking-wider text-vj-cyan shadow-2xl"
                                >
                                    <FontAwesomeIcon icon={faGripVertical} className="text-xs" />
                                    <span>
                                        #{dragState.fromIndex + 1} · {BLOCK_TYPE_LABELS[dragged.type]}
                                    </span>
                                </div>
                            );
                        })()}
                    </div>

                    {/* Panel derecho de vista previa en vivo (solo en modo Dividido en xl+) */}
                    {viewMode === 'split' && (
                        <div className="hidden xl:block sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto custom-scrollbar rounded-vj border border-vj-border bg-vj-surface p-6 space-y-5">
                            <div className="text-xs font-black uppercase tracking-widest text-vj-cyan">
                                Vista previa en vivo
                            </div>
                            <h2 className="text-2xl font-black text-vj-text text-balance">{title || 'Sin título'}</h2>
                            {excerpt && <p className="text-vj-text-soft text-sm text-pretty">{excerpt}</p>}
                            <BlogContentRenderer
                                document={previewDoc}
                                postsById={postsById}
                                postsBySlug={postsBySlug}
                            />
                        </div>
                    )}
                </div>
            )}

            {/* Modal nativo <dialog> para insertar URL, ImgUrl o referencia a Post */}
            {insertModal && (
                <MarkdownInsertModal
                    mode={insertModal.mode}
                    initialText={insertModal.selectedText}
                    posts={allPosts}
                    onInsertUrl={handleInsertUrlConfirm}
                    onInsertImage={handleInsertImageConfirm}
                    onInsertPost={handleInsertPostConfirm}
                    onClose={() => setInsertModal(null)}
                />
            )}

            {/* Gestión de editores (solo en modo edición de artículo existente) */}
            {initialPost && canManageEditors && onAddEditor && onRemoveEditor && (
                <section className="rounded-vj border border-vj-border bg-vj-surface p-5 sm:p-6 space-y-4">
                    <h2 className="text-base font-black text-vj-text">Editores y coautores del artículo</h2>

                    <div className="grid grid-cols-1 sm:grid-cols-[1fr_160px_auto] gap-2.5">
                        <div>
                            <label htmlFor={`${formPrefix}-editor-hex`} className="sr-only">
                                Identity hex del editor
                            </label>
                            <input
                                id={`${formPrefix}-editor-hex`}
                                type="text"
                                value={newEditorHex}
                                onInput={(e) => setNewEditorHex((e.target as HTMLInputElement).value)}
                                placeholder="Identity hex del editor (64 caracteres)..."
                                className={`${BLOG_INPUT_CLASS} font-mono text-xs`}
                            />
                        </div>
                        <div>
                            <label htmlFor={`${formPrefix}-editor-role`} className="sr-only">
                                Rol del editor
                            </label>
                            <select
                                id={`${formPrefix}-editor-role`}
                                value={newEditorRole}
                                onChange={(e) => setNewEditorRole((e.target as HTMLSelectElement).value as BlogEditorRole)}
                                className={BLOG_SELECT_CLASS}
                            >
                                <option value="editor">Editor</option>
                                <option value="coauthor">Coautor</option>
                            </select>
                        </div>
                        <button
                            type="button"
                            onClick={handleAddEditorSubmit}
                            disabled={!newEditorHex.trim()}
                            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-vj-sm bg-vj-yellow text-vj-ink text-xs font-black hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed transition-all cursor-pointer"
                        >
                            <FontAwesomeIcon icon={faUserPlus} className="text-xs" aria-hidden="true" />
                            <span>Asignar</span>
                        </button>
                    </div>

                    {editorMsg && (
                        <p role="status" aria-live="polite" className="text-xs font-semibold text-vj-cyan">
                            {editorMsg}
                        </p>
                    )}

                    {editors.length > 0 && (
                        <ul className="space-y-2">
                            {editors.map((ed) => {
                                const prof = profilesById[ed.editorId];
                                const edName = prof?.displayName || shortIdentity(ed.editorId);
                                return (
                                    <li
                                        key={ed.id}
                                        className="flex items-center justify-between gap-2 rounded-vj-sm border border-vj-border bg-vj-surface-2 px-3.5 py-2.5 text-xs"
                                    >
                                        <div className="flex items-center gap-2 min-w-0">
                                            <span className="font-bold text-vj-text truncate">{edName}</span>
                                            <span className="px-2 py-0.5 rounded-vj-sm border border-vj-border text-xs font-bold uppercase tracking-wider text-vj-text-soft">
                                                {ed.role}
                                            </span>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => onRemoveEditor(ed.editorId)}
                                            className="inline-flex items-center justify-center min-h-[36px] min-w-[36px] vj-hit-44 rounded-vj-sm border border-vj-red/45 bg-vj-red/15 text-vj-red hover:bg-vj-red/25 transition-colors cursor-pointer"
                                            title="Quitar editor"
                                            aria-label={`Quitar a ${edName} como editor`}
                                        >
                                            <FontAwesomeIcon icon={faUserMinus} aria-hidden="true" />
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
