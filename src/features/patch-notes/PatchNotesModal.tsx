import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { createPortal, memo } from 'preact/compat';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faBullhorn,
    faXmark,
    faThumbtack,
    faCalendarDays,
    faBolt,
} from '@fortawesome/free-solid-svg-icons';
import { useSpacetimeDB } from '@/spacetimedb/connection';
import type { SubscriptionHandle } from '@/spacetimedb/module_bindings';
import {
    PATCH_CATEGORY_META,
    getPatchCategoryMeta,
    type PatchNoteCategory,
    type PatchNoteItem,
} from './types';
import { hasCachedPatchBody } from './usePatchNotes';
import { PatchNoteMarkdown } from './PatchNoteMarkdown';

type TablesModule = typeof import('@/spacetimedb/module_bindings').tables;

let cachedTables: TablesModule | null = null;
let tablesLoadPromise: Promise<TablesModule> | null = null;

function loadTables(): Promise<TablesModule> {
    if (cachedTables) return Promise.resolve(cachedTables);
    if (!tablesLoadPromise) {
        tablesLoadPromise = import('@/spacetimedb/module_bindings')
            .then((mod) => {
                cachedTables = mod.tables;
                return mod.tables;
            })
            .catch((err) => {
                tablesLoadPromise = null;
                throw err;
            });
    }
    return tablesLoadPromise;
}

const PATCH_DATE_FORMATTER =
    typeof Intl !== 'undefined'
        ? new Intl.DateTimeFormat('es-VE', {
              year: 'numeric',
              month: 'long',
              day: 'numeric',
          })
        : null;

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
        return PATCH_DATE_FORMATTER
            ? PATCH_DATE_FORMATTER.format(new Date(ms))
            : new Date(ms).toLocaleDateString('es-VE', {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
              });
    } catch {
        return '';
    }
}

export const PatchNotesModal = memo(({
    isOpen,
    patches,
    initialSelectedId,
    unreadIds,
    onClose,
}: PatchNotesModalProps) => {
    const { connection, isConnected } = useSpacetimeDB();
    const [selectedId, setSelectedId] = useState<string | null>(initialSelectedId ?? null);
    const [categoryFilter, setCategoryFilter] = useState<'all' | PatchNoteCategory>('all');
    const [isLoadingBody, setIsLoadingBody] = useState(false);
    const wasOpenRef = useRef(false);
    const articleRef = useRef<HTMLElement | null>(null);

    useEffect(() => {
        if (!isOpen) {
            wasOpenRef.current = false;
            return;
        }
        const justOpened = !wasOpenRef.current;
        wasOpenRef.current = true;

        if (justOpened) {
            setCategoryFilter('all');
            if (initialSelectedId && patches.some((p) => p.id === initialSelectedId)) {
                setSelectedId(initialSelectedId);
            } else {
                setSelectedId(patches[0]?.id ?? null);
            }
            return;
        }

        // While already open, preserve the user's current selection unless it disappeared or was unset.
        setSelectedId((prev) => {
            if (prev && patches.some((p) => p.id === prev)) return prev;
            if (initialSelectedId && patches.some((p) => p.id === initialSelectedId)) {
                return initialSelectedId;
            }
            return patches[0]?.id ?? null;
        });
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

    const categoryCounts = useMemo(() => {
        const counts: Partial<Record<PatchNoteCategory, number>> = {};
        for (const p of patches) {
            counts[p.category] = (counts[p.category] ?? 0) + 1;
        }
        return counts;
    }, [patches]);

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

    const activePatchId = activePatch?.id ?? null;
    const activePatchIdBigInt = activePatch?.idBigInt ?? null;
    const activePatchUpdatedAtMs = activePatch?.updatedAtMs ?? 0;
    const activePatchHasFullContent = Boolean(activePatch?.hasFullContent);
    const activePatchHasFullContentRef = useRef(activePatchHasFullContent);
    activePatchHasFullContentRef.current = activePatchHasFullContent;

    // Reset detail scroll position when switching to a different patch note.
    useEffect(() => {
        if (articleRef.current) {
            articleRef.current.scrollTop = 0;
        }
    }, [activePatchId]);

    // On-demand single-row PK subscription for `patch_note.content_md`.
    // IMPORTANT: `activePatchHasFullContent` is intentionally excluded from deps!
    // Including it would unsubscribe as soon as the row arrives, evicting it from
    // SpacetimeDB's local cache and causing an infinite subscribe/unsubscribe flicker loop.
    useEffect(() => {
        if (!isOpen || activePatchId === null || activePatchIdBigInt === null) {
            setIsLoadingBody(false);
            return;
        }
        if (
            activePatchHasFullContentRef.current ||
            hasCachedPatchBody(activePatchId, activePatchUpdatedAtMs)
        ) {
            setIsLoadingBody(false);
            return;
        }
        if (!connection || !isConnected || typeof connection.subscriptionBuilder !== 'function') {
            setIsLoadingBody(false);
            return;
        }

        let disposed = false;
        let subHandle: SubscriptionHandle | null = null;
        setIsLoadingBody(true);

        const finishLoading = () => {
            if (disposed) return;
            // Defer clearing loading by one microtask so `usePatchNotes` microtask flush
            // commits `hasFullContent: true` in the same render batch (zero blank frame).
            const clear = () => {
                if (!disposed) setIsLoadingBody(false);
            };
            if (typeof queueMicrotask === 'function') {
                queueMicrotask(clear);
            } else {
                Promise.resolve().then(clear);
            }
        };

        const startSubscription = (tables: TablesModule) => {
            if (disposed) return;
            try {
                subHandle = connection
                    .subscriptionBuilder()
                    .onApplied(finishLoading)
                    .onError(finishLoading)
                    .subscribe([
                        tables.patchNote.where((row) => row.id.eq(activePatchIdBigInt)),
                    ]);
            } catch {
                if (!disposed) setIsLoadingBody(false);
            }
        };

        if (cachedTables) {
            startSubscription(cachedTables);
        } else {
            void loadTables()
                .then(startSubscription)
                .catch(() => {
                    if (!disposed) setIsLoadingBody(false);
                });
        }

        return () => {
            disposed = true;
            if (subHandle && !subHandle.isEnded()) {
                try {
                    subHandle.unsubscribe();
                } catch {
                    /* ignore */
                }
            }
        };
    }, [isOpen, activePatchId, activePatchIdBigInt, activePatchUpdatedAtMs, connection, isConnected]);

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
                className="fixed inset-0 bg-gradient-to-t from-black/90 via-vj-bg-deep/80 to-vj-bg-deep/50 backdrop-blur-md"
            />

            {/* Modal Container (Steam-style split view, centrado vertical y horizontalmente) */}
            <div
                onClick={(e) => e.stopPropagation()}
                className="relative z-10 flex flex-col w-full max-w-5xl h-[82vh] max-h-[760px] overflow-hidden rounded-vj border border-vj-border bg-vj-bg shadow-[0_32px_120px_rgba(0,0,0,0.85)]"
            >
                {/* Top bar */}
                <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-vj-border bg-vj-surface">
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-vj-sm bg-vj-surface-2 border border-vj-hairline flex items-center justify-center text-vj-text-soft flex-shrink-0">
                            <FontAwesomeIcon icon={faBullhorn} aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                            <h2 className="text-base sm:text-lg font-semibold text-vj-text tracking-tight truncate">
                                Actualizaciones de Venezuela Juega
                            </h2>
                            <p className="text-xs text-vj-muted truncate">
                                Historial de cambios, nuevas funciones y mejoras de la plataforma
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Cerrar actualizaciones de Venezuela Juega"
                        className="min-w-[44px] min-h-[44px] rounded-vj-sm bg-vj-surface-2 hover:border-vj-text-soft/45 border border-vj-border text-vj-text-soft hover:text-vj-text flex items-center justify-center transition-colors cursor-pointer flex-shrink-0"
                    >
                        <FontAwesomeIcon icon={faXmark} aria-hidden="true" />
                    </button>
                </div>

                {patches.length === 0 ? (
                    <div className="flex-1 flex flex-col items-center justify-center p-10 text-center space-y-3">
                        <FontAwesomeIcon icon={faBullhorn} className="text-4xl text-vj-muted" aria-hidden="true" />
                        <p className="text-sm font-bold text-vj-text">Aún no hay notas de actualización publicadas</p>
                        <p className="text-xs text-vj-muted max-w-sm">
                            Cuando publiquemos novedades, mejoras o cambios importantes de la plataforma, aparecerán aquí.
                        </p>
                    </div>
                ) : (
                    <div className="flex-1 min-h-0 flex flex-col md:flex-row">
                        {/* Left Sidebar: Patch History */}
                        <aside className="w-full md:w-72 lg:w-80 border-b md:border-b-0 md:border-r border-vj-border bg-vj-surface/60 flex flex-col max-h-[34vh] md:max-h-none">
                            {/* Category Filter Pills */}
                            <div className="p-3 border-b border-vj-border flex flex-wrap gap-1.5" role="group" aria-label="Filtrar actualizaciones por categoría">
                                <button
                                    type="button"
                                    aria-pressed={categoryFilter === 'all'}
                                    onClick={() => setCategoryFilter('all')}
                                    className={`min-h-[32px] vj-hit-44 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                                        categoryFilter === 'all'
                                            ? 'bg-vj-yellow text-vj-ink font-semibold'
                                            : 'bg-vj-surface-2 border border-vj-hairline text-vj-text-soft hover:text-vj-text'
                                    }`}
                                >
                                    Todas ({patches.length})
                                </button>
                                {(Object.keys(PATCH_CATEGORY_META) as PatchNoteCategory[]).map((cat) => {
                                    const count = categoryCounts[cat] ?? 0;
                                    if (count === 0) return null;
                                    const meta = PATCH_CATEGORY_META[cat];
                                    return (
                                        <button
                                            key={cat}
                                            type="button"
                                            aria-pressed={categoryFilter === cat}
                                            onClick={() => setCategoryFilter(cat)}
                                            className={`min-h-[32px] vj-hit-44 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                                                categoryFilter === cat
                                                    ? 'bg-vj-yellow text-vj-ink font-semibold'
                                                    : 'bg-vj-surface-2 border border-vj-hairline text-vj-text-soft hover:text-vj-text'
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
                                            aria-current={isSelected ? 'true' : undefined}
                                            onClick={() => setSelectedId(patch.id)}
                                            className={`w-full text-left rounded-vj-sm p-3 border transition-colors cursor-pointer space-y-1.5 ${
                                                isSelected
                                                    ? 'bg-vj-surface-2 border-vj-yellow/50'
                                                    : 'bg-vj-bg-deep/30 border-transparent hover:bg-vj-surface-2/60'
                                            }`}
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <div className="flex items-center gap-1.5 min-w-0">
                                                    <span className="font-mono text-xs font-medium text-vj-text-soft">
                                                        {patch.version}
                                                    </span>
                                                    {patch.isPinned && (
                                                        <FontAwesomeIcon
                                                            icon={faThumbtack}
                                                            className="text-xs text-vj-yellow"
                                                            aria-hidden="true"
                                                        />
                                                    )}
                                                </div>
                                                {isUnread && (
                                                    <span className="px-1.5 py-0.5 rounded-md bg-vj-yellow text-vj-ink text-[11px] font-semibold">
                                                        Nuevo
                                                    </span>
                                                )}
                                            </div>
                                            <div className="text-sm font-medium text-vj-text line-clamp-2 leading-snug">
                                                {patch.title}
                                            </div>
                                            <div className="flex items-center justify-between gap-2 text-xs text-vj-muted">
                                                <span
                                                    className={`px-1.5 py-0.5 rounded-md border text-xs font-medium ${meta.badgeClass}`}
                                                >
                                                    {meta.shortLabel}
                                                </span>
                                                <span className="font-mono">{formatPatchDate(patch.publishedAtMs || patch.updatedAtMs)}</span>
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        </aside>

                        {/* Right Panel: Selected Patch Note Details */}
                        <article ref={articleRef} className="flex-1 min-w-0 overflow-y-auto">
                            {activePatch && activeMeta && (
                                <div>
                                    {activePatch.coverImage && (
                                        <div className="relative h-44 sm:h-52 w-full overflow-hidden border-b border-vj-border bg-vj-bg-deep">
                                            <img
                                                src={activePatch.coverImage}
                                                alt={activePatch.title}
                                                className="h-full w-full object-cover"
                                                loading="lazy"
                                            />
                                            <div className="absolute inset-0 bg-gradient-to-t from-vj-bg via-vj-bg/30 to-transparent" />
                                        </div>
                                    )}

                                    <div className="p-5 sm:p-7 space-y-5">
                                        <header className="space-y-3 border-b border-vj-border pb-5">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-vj-surface-2 border border-vj-hairline font-mono text-xs font-medium text-vj-text-soft">
                                                    <FontAwesomeIcon icon={faBolt} className="text-xs text-vj-muted" aria-hidden="true" />
                                                    {activePatch.version}
                                                </span>
                                                <span
                                                    className={`inline-flex items-center px-2.5 py-1 rounded-md border text-xs font-medium ${activeMeta.badgeClass}`}
                                                >
                                                    {activeMeta.label}
                                                </span>
                                                {activePatch.isPinned && (
                                                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-vj-surface-2 border border-vj-yellow/35 text-vj-yellow text-xs font-medium">
                                                        <FontAwesomeIcon icon={faThumbtack} className="text-xs" aria-hidden="true" />
                                                        Destacado
                                                    </span>
                                                )}
                                                <span className="ml-auto inline-flex items-center gap-1.5 text-xs font-mono text-vj-muted">
                                                    <FontAwesomeIcon icon={faCalendarDays} className="text-xs" aria-hidden="true" />
                                                    {formatPatchDate(activePatch.publishedAtMs || activePatch.updatedAtMs)}
                                                </span>
                                            </div>

                                            <h3 className="text-2xl sm:text-3xl font-semibold text-vj-text tracking-tight leading-tight">
                                                {activePatch.title}
                                            </h3>

                                            {activePatch.summary && (
                                                <p className="text-sm text-vj-text-soft leading-relaxed">
                                                    {activePatch.summary}
                                                </p>
                                            )}
                                        </header>

                                        {isLoadingBody && !activePatch.hasFullContent ? (
                                            <div className="space-y-3 py-2" aria-label="Cargando detalle de actualización">
                                                <div className="skeleton h-4 w-3/4 rounded-vj-sm opacity-40" />
                                                <div className="skeleton h-4 w-full rounded-vj-sm opacity-35" />
                                                <div className="skeleton h-4 w-5/6 rounded-vj-sm opacity-35" />
                                                <div className="skeleton h-4 w-2/3 rounded-vj-sm opacity-30" />
                                            </div>
                                        ) : (
                                            <PatchNoteMarkdown
                                                content={activePatch.contentMd}
                                                accentColor={activeMeta.accentColor}
                                            />
                                        )}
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
});

export default PatchNotesModal;
