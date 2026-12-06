import { useEffect, useMemo, useState } from 'preact/hooks';
import { createPortal } from 'preact/compat';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faBullhorn,
    faXmark,
    faThumbtack,
    faCalendarDays,
    faBolt,
} from '@fortawesome/free-solid-svg-icons';
import {
    PATCH_CATEGORY_META,
    getPatchCategoryMeta,
    type PatchNoteCategory,
    type PatchNoteItem,
} from './types';
import { PatchNoteMarkdown } from './PatchNoteMarkdown';

interface PatchNotesModalProps {
    isOpen: boolean;
    patches: PatchNoteItem[];
    initialSelectedId?: string | null;
    unreadIds: ReadonlySet<string>;
    onClose: () => void;
}

function formatPatchDate(ms: number): string {
    if (!ms) return '';
    try {
        return new Date(ms).toLocaleDateString('es-VE', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
        });
    } catch {
        return '';
    }
}

export const PatchNotesModal = ({
    isOpen,
    patches,
    initialSelectedId,
    unreadIds,
    onClose,
}: PatchNotesModalProps) => {
    const [selectedId, setSelectedId] = useState<string | null>(initialSelectedId ?? null);
    const [categoryFilter, setCategoryFilter] = useState<'all' | PatchNoteCategory>('all');

    useEffect(() => {
        if (!isOpen) return;
        if (initialSelectedId && patches.some((p) => p.id === initialSelectedId)) {
            setSelectedId(initialSelectedId);
        } else if (patches.length > 0) {
            setSelectedId((prev) => (prev && patches.some((p) => p.id === prev) ? prev : patches[0].id));
        }
    }, [isOpen, initialSelectedId, patches]);

    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        window.addEventListener('keydown', onKeyDown);
        return () => {
            document.body.style.overflow = prevOverflow;
            window.removeEventListener('keydown', onKeyDown);
        };
    }, [isOpen, onClose]);

    const filteredPatches = useMemo(() => {
        if (categoryFilter === 'all') return patches;
        return patches.filter((p) => p.category === categoryFilter);
    }, [patches, categoryFilter]);

    const activePatch = useMemo(() => {
        return (
            filteredPatches.find((p) => p.id === selectedId) ??
            filteredPatches[0] ??
            patches[0] ??
            null
        );
    }, [filteredPatches, patches, selectedId]);

    if (!isOpen) return null;

    const activeMeta = activePatch ? getPatchCategoryMeta(activePatch.category) : null;

    const modalContent = (
        <div
            data-testid="patch-notes-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Actualizaciones de Venezuela Juega"
            onClick={onClose}
            className="fixed inset-0 z-[200] flex items-center justify-center p-4 sm:p-6 md:p-8"
        >
            {/* Backdrop con blur y degradado de oscuro (abajo) a más claro/transparente (arriba) */}
            <div
                aria-hidden="true"
                className="fixed inset-0 bg-gradient-to-t from-black/90 via-surface-950/75 to-surface-950/40 backdrop-blur-md"
            />

            {/* Modal Container (Steam-style split view, centrado vertical y horizontalmente) */}
            <div
                onClick={(e) => e.stopPropagation()}
                className="relative z-10 flex flex-col w-full max-w-5xl h-[82vh] max-h-[760px] overflow-hidden rounded-2xl border border-white/15 bg-surface-950/95 shadow-[0_32px_120px_rgba(0,0,0,0.85)]"
            >
                {/* Top bar */}
                <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-surface-700 bg-base-200/80">
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-accent-teal/15 border border-accent-teal/30 flex items-center justify-center text-accent-teal flex-shrink-0">
                            <FontAwesomeIcon icon={faBullhorn} />
                        </div>
                        <div className="min-w-0">
                            <h2 className="text-base sm:text-lg font-black text-white tracking-tight truncate">
                                Actualizaciones de Venezuela Juega
                            </h2>
                            <p className="text-[11px] text-base-content/60 truncate">
                                Historial de cambios, nuevas funciones y mejoras de la plataforma
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Cerrar actualizaciones de Venezuela Juega"
                        className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 text-base-content/75 hover:text-white flex items-center justify-center transition-colors cursor-pointer flex-shrink-0"
                    >
                        <FontAwesomeIcon icon={faXmark} />
                    </button>
                </div>

                {patches.length === 0 ? (
                    <div className="flex-1 flex flex-col items-center justify-center p-10 text-center space-y-3">
                        <FontAwesomeIcon icon={faBullhorn} className="text-4xl text-base-content/25" />
                        <p className="text-sm font-bold text-white">Aún no hay notas de actualización publicadas</p>
                        <p className="text-xs text-base-content/60 max-w-sm">
                            Cuando publiquemos novedades, mejoras o cambios importantes de la plataforma, aparecerán aquí.
                        </p>
                    </div>
                ) : (
                    <div className="flex-1 min-h-0 flex flex-col md:flex-row">
                        {/* Left Sidebar: Patch History */}
                        <aside className="w-full md:w-72 lg:w-80 border-b md:border-b-0 md:border-r border-surface-700 bg-base-200/40 flex flex-col max-h-[34vh] md:max-h-none">
                            {/* Category Filter Pills */}
                            <div className="p-3 border-b border-surface-700/70 flex flex-wrap gap-1.5">
                                <button
                                    type="button"
                                    onClick={() => setCategoryFilter('all')}
                                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                                        categoryFilter === 'all'
                                            ? 'bg-accent-teal text-surface-950'
                                            : 'bg-white/5 text-base-content/70 hover:text-white'
                                    }`}
                                >
                                    Todas ({patches.length})
                                </button>
                                {(Object.keys(PATCH_CATEGORY_META) as PatchNoteCategory[]).map((cat) => {
                                    const count = patches.filter((p) => p.category === cat).length;
                                    if (count === 0) return null;
                                    const meta = PATCH_CATEGORY_META[cat];
                                    return (
                                        <button
                                            key={cat}
                                            type="button"
                                            onClick={() => setCategoryFilter(cat)}
                                            className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                                                categoryFilter === cat
                                                    ? 'bg-accent-teal text-surface-950'
                                                    : 'bg-white/5 text-base-content/70 hover:text-white'
                                            }`}
                                        >
                                            {meta.shortLabel} ({count})
                                        </button>
                                    );
                                })}
                            </div>

                            {/* Patch List */}
                            <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
                                {filteredPatches.map((patch) => {
                                    const isSelected = activePatch?.id === patch.id;
                                    const isUnread = unreadIds.has(patch.id);
                                    const meta = getPatchCategoryMeta(patch.category);
                                    return (
                                        <button
                                            key={patch.id}
                                            type="button"
                                            onClick={() => setSelectedId(patch.id)}
                                            className={`w-full text-left rounded-xl p-3 border transition-all cursor-pointer space-y-1.5 ${
                                                isSelected
                                                    ? 'bg-accent-teal-dark/20 border-accent-teal/50 shadow-[0_0_20px_rgba(6,182,212,0.12)]'
                                                    : 'bg-white/[0.02] border-transparent hover:bg-white/[0.06]'
                                            }`}
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <div className="flex items-center gap-1.5 min-w-0">
                                                    <span className="font-mono text-xs font-black text-accent-teal">
                                                        {patch.version}
                                                    </span>
                                                    {patch.isPinned && (
                                                        <FontAwesomeIcon
                                                            icon={faThumbtack}
                                                            className="text-[10px] text-brand-gold"
                                                        />
                                                    )}
                                                </div>
                                                {isUnread && (
                                                    <span className="px-1.5 py-0.5 rounded bg-brand-gold text-surface-950 text-[9px] font-black uppercase tracking-wider">
                                                        Nuevo
                                                    </span>
                                                )}
                                            </div>
                                            <div className="text-xs font-bold text-white line-clamp-2 leading-snug">
                                                {patch.title}
                                            </div>
                                            <div className="flex items-center justify-between gap-2 text-[10px] text-base-content/55">
                                                <span
                                                    className={`px-1.5 py-0.5 rounded border text-[9px] font-bold ${meta.badgeClass}`}
                                                >
                                                    {meta.shortLabel}
                                                </span>
                                                <span>{formatPatchDate(patch.publishedAtMs || patch.updatedAtMs)}</span>
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        </aside>

                        {/* Right Panel: Selected Patch Note Details */}
                        <article className="flex-1 min-w-0 overflow-y-auto">
                            {activePatch && activeMeta && (
                                <div>
                                    {activePatch.coverImage && (
                                        <div className="relative h-44 sm:h-52 w-full overflow-hidden border-b border-surface-700 bg-base-300">
                                            <img
                                                src={activePatch.coverImage}
                                                alt={activePatch.title}
                                                className="h-full w-full object-cover"
                                                loading="lazy"
                                            />
                                            <div className="absolute inset-0 bg-gradient-to-t from-surface-950 via-surface-950/30 to-transparent" />
                                        </div>
                                    )}

                                    <div className="p-5 sm:p-7 space-y-5">
                                        <header className="space-y-3 border-b border-surface-700/70 pb-5">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-accent-teal/15 border border-accent-teal/30 font-mono text-xs font-black text-accent-teal">
                                                    <FontAwesomeIcon icon={faBolt} className="text-[10px]" />
                                                    {activePatch.version}
                                                </span>
                                                <span
                                                    className={`inline-flex items-center px-2.5 py-1 rounded-lg border text-[11px] font-bold ${activeMeta.badgeClass}`}
                                                >
                                                    {activeMeta.label}
                                                </span>
                                                {activePatch.isPinned && (
                                                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-brand-gold/15 border border-brand-gold/30 text-brand-gold text-[10px] font-bold">
                                                        <FontAwesomeIcon icon={faThumbtack} className="text-[9px]" />
                                                        Destacado
                                                    </span>
                                                )}
                                                <span className="ml-auto inline-flex items-center gap-1.5 text-xs text-base-content/60">
                                                    <FontAwesomeIcon icon={faCalendarDays} className="text-[11px]" />
                                                    {formatPatchDate(activePatch.publishedAtMs || activePatch.updatedAtMs)}
                                                </span>
                                            </div>

                                            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight leading-tight">
                                                {activePatch.title}
                                            </h1>

                                            {activePatch.summary && (
                                                <p className="text-sm text-base-content/75 leading-relaxed">
                                                    {activePatch.summary}
                                                </p>
                                            )}
                                        </header>

                                        <PatchNoteMarkdown
                                            content={activePatch.contentMd}
                                            accentColor={activeMeta.accentColor}
                                        />
                                    </div>
                                </div>
                            )}
                        </article>
                    </div>
                )}
            </div>
        </div>
    );

    return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
};

export default PatchNotesModal;
