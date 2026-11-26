import { h } from 'preact';
import { useEffect, useId, useMemo, useRef, useState } from 'preact/hooks';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faLink,
    faImage,
    faNewspaper,
    faXmark,
    faMagnifyingGlass,
} from '@fortawesome/free-solid-svg-icons';
import type { BlogPostView } from '../types';
import type { InlineImageOptions } from '../utils/markdownEditing';

export type InsertModalMode = 'url' | 'image' | 'post';

interface MarkdownInsertModalProps {
    mode: InsertModalMode;
    initialText: string;
    posts: BlogPostView[];
    onInsertUrl: (url: string, label: string) => void;
    onInsertImage: (options: InlineImageOptions) => void;
    onInsertPost: (refKey: string, label?: string) => void;
    onClose: () => void;
}

/**
 * Diálogo modal nativo (`<dialog>` + `showModal()`) siguiendo las guías de
 * modern-web-guidance: top-layer nativo, inercia automática del fondo, `Esc`
 * nativo, `closedby="any"` con fallback progresivo y `autofocus` accesible.
 */
const MarkdownInsertModal = ({
    mode,
    initialText,
    posts,
    onInsertUrl,
    onInsertImage,
    onInsertPost,
    onClose,
}: MarkdownInsertModalProps) => {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const primaryInputRef = useRef<HTMLInputElement>(null);
    const titleId = useId();
    const urlInputId = useId();
    const labelInputId = useId();
    const altInputId = useId();
    const widthInputId = useId();
    const alignSelectId = useId();
    const postLabelInputId = useId();
    const postSearchInputId = useId();

    const [url, setUrl] = useState('');
    const [label, setLabel] = useState(initialText);
    const [imgAlt, setImgAlt] = useState(initialText);
    const [imgWidth, setImgWidth] = useState('');
    const [imgAlign, setImgAlign] = useState<'left' | 'center' | 'right' | ''>('center');
    const [imgPreviewOk, setImgPreviewOk] = useState(true);
    const [postQuery, setPostQuery] = useState('');
    const [postLabel, setPostLabel] = useState(initialText);

    // Abrir nativamente con showModal() y configurar light-dismiss fallback donde closedby no exista
    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;

        if (!dialog.open) {
            try {
                dialog.showModal();
            } catch {
                dialog.setAttribute('open', '');
            }
        }
        primaryInputRef.current?.focus();

        const handleClose = () => {
            dialog.returnValue = '';
            onClose();
        };

        dialog.addEventListener('close', handleClose);

        // Fallback progresivo para `closedby="any"` (Safari / navegadores sin closedBy)
        let cleanupFallback: (() => void) | undefined;
        if (typeof HTMLDialogElement !== 'undefined' && !('closedBy' in HTMLDialogElement.prototype)) {
            const isOutside = (e: PointerEvent) => {
                const r = dialog.getBoundingClientRect();
                return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
            };
            let pressedOutside = false;
            const onPointerDown = (e: PointerEvent) => {
                pressedOutside = isOutside(e);
            };
            const onPointerUp = (e: PointerEvent) => {
                if (pressedOutside && isOutside(e)) {
                    dialog.close();
                }
                pressedOutside = false;
            };
            dialog.addEventListener('pointerdown', onPointerDown);
            dialog.addEventListener('pointerup', onPointerUp);
            cleanupFallback = () => {
                dialog.removeEventListener('pointerdown', onPointerDown);
                dialog.removeEventListener('pointerup', onPointerUp);
            };
        }

        return () => {
            dialog.removeEventListener('close', handleClose);
            cleanupFallback?.();
            if (dialog.open) {
                dialog.close();
            }
        };
    }, [onClose]);

    const filteredPosts = useMemo(() => {
        const q = postQuery.trim().toLowerCase();
        const list = posts.slice(0, 60);
        if (!q) return list.slice(0, 10);
        return list
            .filter(
                (p) =>
                    p.title.toLowerCase().includes(q) ||
                    p.slug.toLowerCase().includes(q) ||
                    p.id.includes(q)
            )
            .slice(0, 12);
    }, [posts, postQuery]);

    const handleConfirmUrl = () => {
        if (!url.trim()) return;
        onInsertUrl(url.trim(), label.trim());
    };

    const handleConfirmImage = () => {
        if (!url.trim()) return;
        onInsertImage({
            url: url.trim(),
            alt: imgAlt.trim() || 'imagen',
            width: imgWidth.trim() || undefined,
            align: imgAlign,
        });
    };

    const handleEnterSubmit = (e: KeyboardEvent) => {
        if (e.key !== 'Enter') return;
        if ((e.target as HTMLElement)?.tagName === 'BUTTON') return;
        e.preventDefault();
        if (mode === 'url') handleConfirmUrl();
        else if (mode === 'image') handleConfirmImage();
    };

    const titleMap: Record<InsertModalMode, { title: string; icon: typeof faLink; subtitle: string }> = {
        url: {
            title: 'Insertar enlace (URL)',
            icon: faLink,
            subtitle: 'Genera [texto](https://...) sobre la selección actual.',
        },
        image: {
            title: 'Insertar imagen inline (ImgUrl)',
            icon: faImage,
            subtitle: 'Genera ![alt](url){width=..., align=...} compatible con el blog.',
        },
        post: {
            title: 'Enlazar artículo del blog',
            icon: faNewspaper,
            subtitle: 'Inserta un chip interactivo [[post:slug|Etiqueta]].',
        },
    };

    const meta = titleMap[mode];

    return (
        <dialog
            ref={dialogRef}
            aria-labelledby={titleId}
            {...({ closedby: 'any' } as Record<string, string>)}
            className="vj-dialog m-auto w-[calc(100%-2rem)] max-w-lg rounded-3xl border border-surface-700 bg-base-200 text-base-content shadow-2xl p-0 backdrop:bg-black/75 backdrop:backdrop-blur-sm"
        >
            <div className="p-6 space-y-5" onKeyDown={handleEnterSubmit}>
                <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                        <span
                            className="w-10 h-10 rounded-2xl bg-accent-teal/15 border border-accent-teal/35 text-accent-teal flex items-center justify-center flex-shrink-0"
                            aria-hidden="true"
                        >
                            <FontAwesomeIcon icon={meta.icon} className="text-sm" />
                        </span>
                        <div className="min-w-0">
                            <h1 id={titleId} className="text-lg font-black text-white text-balance leading-tight">
                                {meta.title}
                            </h1>
                            <p className="text-xs text-base-content/65 mt-0.5">{meta.subtitle}</p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => dialogRef.current?.close()}
                        className="inline-flex items-center justify-center min-h-9 min-w-9 rounded-xl border border-surface-700 bg-base-300/60 text-base-content/70 hover:text-white hover:border-surface-500 transition-colors cursor-pointer"
                        aria-label="Cerrar diálogo"
                    >
                        <FontAwesomeIcon icon={faXmark} aria-hidden="true" />
                    </button>
                </div>

                {mode === 'url' && (
                    <div className="space-y-4">
                        <div className="space-y-1.5">
                            <label
                                htmlFor={urlInputId}
                                className="block text-xs font-bold uppercase tracking-wider text-base-content/70"
                            >
                                URL destino *
                            </label>
                            <input
                                id={urlInputId}
                                ref={primaryInputRef}
                                autoFocus
                                type="url"
                                value={url}
                                onInput={(e) => setUrl((e.target as HTMLInputElement).value)}
                                placeholder="https://ejemplo.com/recurso"
                                className="input input-bordered w-full min-h-10 bg-base-300/70 border-surface-700 font-mono text-sm"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <label
                                htmlFor={labelInputId}
                                className="block text-xs font-bold uppercase tracking-wider text-base-content/70"
                            >
                                Texto del enlace
                            </label>
                            <input
                                id={labelInputId}
                                type="text"
                                value={label}
                                onInput={(e) => setLabel((e.target as HTMLInputElement).value)}
                                placeholder="Ej: Documentación oficial"
                                className="input input-bordered w-full min-h-10 bg-base-300/70 border-surface-700 text-sm"
                            />
                        </div>
                        {url.trim() && (
                            <div className="rounded-xl bg-base-300/60 border border-surface-700 px-3.5 py-2.5 text-xs font-mono text-accent-teal break-all">
                                [{label.trim() || url.trim()}]({url.trim()})
                            </div>
                        )}
                        <div className="flex justify-end gap-2.5 pt-2">
                            <button
                                type="button"
                                onClick={() => dialogRef.current?.close()}
                                className="inline-flex items-center justify-center min-h-10 px-4 rounded-xl border border-surface-700 bg-base-300/50 text-sm font-bold text-base-content/80 hover:text-white hover:bg-base-300 transition-colors cursor-pointer"
                            >
                                Cancelar
                            </button>
                            <button
                                type="button"
                                onClick={handleConfirmUrl}
                                disabled={!url.trim()}
                                className="inline-flex items-center justify-center min-h-10 px-5 rounded-xl bg-accent-teal text-surface-950 text-sm font-black hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                            >
                                Insertar enlace
                            </button>
                        </div>
                    </div>
                )}

                {mode === 'image' && (
                    <div className="space-y-4">
                        <div className="space-y-1.5">
                            <label
                                htmlFor={urlInputId}
                                className="block text-xs font-bold uppercase tracking-wider text-base-content/70"
                            >
                                URL de la imagen *
                            </label>
                            <input
                                id={urlInputId}
                                ref={primaryInputRef}
                                autoFocus
                                type="url"
                                value={url}
                                onInput={(e) => {
                                    setUrl((e.target as HTMLInputElement).value);
                                    setImgPreviewOk(true);
                                }}
                                placeholder="https://.../captura.png"
                                className="input input-bordered w-full min-h-10 bg-base-300/70 border-surface-700 font-mono text-sm"
                            />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div className="sm:col-span-3 space-y-1.5">
                                <label
                                    htmlFor={altInputId}
                                    className="block text-xs font-bold uppercase tracking-wider text-base-content/70"
                                >
                                    Texto alternativo (alt)
                                </label>
                                <input
                                    id={altInputId}
                                    type="text"
                                    value={imgAlt}
                                    onInput={(e) => setImgAlt((e.target as HTMLInputElement).value)}
                                    placeholder="Descripción breve de la imagen"
                                    className="input input-bordered w-full min-h-10 bg-base-300/70 border-surface-700 text-sm"
                                />
                            </div>
                            <div className="sm:col-span-2 space-y-1.5">
                                <label
                                    htmlFor={widthInputId}
                                    className="block text-xs font-bold uppercase tracking-wider text-base-content/70"
                                >
                                    Ancho opcional
                                </label>
                                <input
                                    id={widthInputId}
                                    type="text"
                                    value={imgWidth}
                                    onInput={(e) => setImgWidth((e.target as HTMLInputElement).value)}
                                    placeholder="Ej: 480 o 80%"
                                    className="input input-bordered w-full min-h-10 bg-base-300/70 border-surface-700 font-mono text-xs"
                                />
                            </div>
                            <div className="space-y-1.5">
                                <label
                                    htmlFor={alignSelectId}
                                    className="block text-xs font-bold uppercase tracking-wider text-base-content/70"
                                >
                                    Alineación
                                </label>
                                <select
                                    id={alignSelectId}
                                    value={imgAlign}
                                    onChange={(e) =>
                                        setImgAlign(
                                            (e.target as HTMLSelectElement).value as 'left' | 'center' | 'right' | ''
                                        )
                                    }
                                    className="select select-bordered w-full min-h-10 bg-base-300/70 border-surface-700 text-sm"
                                >
                                    <option value="center">Centro</option>
                                    <option value="">Normal</option>
                                    <option value="left">Izquierda</option>
                                    <option value="right">Derecha</option>
                                </select>
                            </div>
                        </div>

                        {url.trim() && imgPreviewOk && (
                            <div className="rounded-xl border border-surface-700 bg-base-300/50 p-2.5 flex justify-center">
                                <img
                                    src={url.trim()}
                                    alt={imgAlt || 'Vista previa de imagen'}
                                    onError={() => setImgPreviewOk(false)}
                                    className="max-h-40 rounded-lg object-contain"
                                />
                            </div>
                        )}

                        <div className="flex justify-end gap-2.5 pt-2">
                            <button
                                type="button"
                                onClick={() => dialogRef.current?.close()}
                                className="inline-flex items-center justify-center min-h-10 px-4 rounded-xl border border-surface-700 bg-base-300/50 text-sm font-bold text-base-content/80 hover:text-white hover:bg-base-300 transition-colors cursor-pointer"
                            >
                                Cancelar
                            </button>
                            <button
                                type="button"
                                onClick={handleConfirmImage}
                                disabled={!url.trim()}
                                className="inline-flex items-center justify-center min-h-10 px-5 rounded-xl bg-accent-teal text-surface-950 text-sm font-black hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                            >
                                Insertar imagen
                            </button>
                        </div>
                    </div>
                )}

                {mode === 'post' && (
                    <div className="space-y-4">
                        <div className="space-y-1.5">
                            <label
                                htmlFor={postLabelInputId}
                                className="block text-xs font-bold uppercase tracking-wider text-base-content/70"
                            >
                                Etiqueta personalizada (opcional)
                            </label>
                            <input
                                id={postLabelInputId}
                                type="text"
                                value={postLabel}
                                onInput={(e) => setPostLabel((e.target as HTMLInputElement).value)}
                                placeholder="Si se deja vacío usa el título del artículo"
                                className="input input-bordered w-full min-h-10 bg-base-300/70 border-surface-700 text-sm"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <label
                                htmlFor={postSearchInputId}
                                className="block text-xs font-bold uppercase tracking-wider text-base-content/70"
                            >
                                Buscar artículo
                            </label>
                            <div className="relative">
                                <FontAwesomeIcon
                                    icon={faMagnifyingGlass}
                                    aria-hidden="true"
                                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs text-base-content/45"
                                />
                                <input
                                    id={postSearchInputId}
                                    ref={primaryInputRef}
                                    autoFocus
                                    type="search"
                                    value={postQuery}
                                    onInput={(e) => setPostQuery((e.target as HTMLInputElement).value)}
                                    placeholder="Título, slug o ID..."
                                    className="input input-bordered w-full min-h-10 pl-9 bg-base-300/70 border-surface-700 text-sm"
                                />
                            </div>
                        </div>

                        <div className="max-h-64 overflow-y-auto custom-scrollbar space-y-2 pr-1">
                            {filteredPosts.length === 0 ? (
                                <p className="text-xs text-base-content/55 text-center py-6">
                                    No se encontraron artículos coincidentes.
                                </p>
                            ) : (
                                filteredPosts.map((p) => (
                                    <button
                                        key={p.id}
                                        type="button"
                                        onClick={() => onInsertPost(p.slug || p.id, postLabel.trim() || undefined)}
                                        className="w-full min-h-12 text-left rounded-xl border border-surface-700 bg-base-300/40 hover:bg-accent-teal/15 hover:border-accent-teal/50 px-3.5 py-2.5 transition-colors cursor-pointer"
                                    >
                                        <div className="text-sm font-bold text-white truncate">{p.title}</div>
                                        <div className="text-[11px] font-mono text-base-content/55 truncate mt-0.5">
                                            [[post:{p.slug || p.id}]] · {p.category}
                                        </div>
                                    </button>
                                ))
                            )}
                        </div>
                    </div>
                )}
            </div>
        </dialog>
    );
};

export default MarkdownInsertModal;
