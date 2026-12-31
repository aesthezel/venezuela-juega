import { createPortal, lazy, memo, Suspense } from 'preact/compat';
import { useCallback, useEffect, useMemo, useState } from 'preact/hooks';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faBullhorn, faXmark } from '@fortawesome/free-solid-svg-icons';
import { SITE_FEATURE_FLAGS, useSiteConfig } from '@/spacetimedb/useSiteConfig';
import { usePatchNotes } from './usePatchNotes';

const loadPatchNotesModal = () =>
    import('./PatchNotesModal').then((mod) => ({ default: mod.PatchNotesModal }));

const PatchNotesModal = lazy(loadPatchNotesModal);

export const PatchNotesButton = memo(() => {
    const { isFeatureEnabled, isSiteConfigLoaded } = useSiteConfig();
    const {
        patches,
        unreadPatches,
        unreadCount,
        latestUnreadPatch,
        markAllAsSeen,
    } = usePatchNotes();

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [toastDismissedId, setToastDismissedId] = useState<string | null>(null);
    const [unreadSnapshotIds, setUnreadSnapshotIds] = useState<Set<string>>(new Set());
    const [initialSelectedId, setInitialSelectedId] = useState<string | null>(null);

    const enabled = !isSiteConfigLoaded || isFeatureEnabled(SITE_FEATURE_FLAGS.PATCH_NOTES, true);

    const unreadIdSet = useMemo(
        () => new Set(unreadPatches.map((p) => p.id)),
        [unreadPatches]
    );

    const showToast =
        enabled &&
        !isModalOpen &&
        latestUnreadPatch !== null &&
        toastDismissedId !== latestUnreadPatch.id;

    const handleOpenModal = useCallback(() => {
        setUnreadSnapshotIds(new Set(unreadIdSet));
        setInitialSelectedId(latestUnreadPatch?.id ?? patches[0]?.id ?? null);
        setIsModalOpen(true);
        if (unreadCount > 0) {
            markAllAsSeen();
        }
    }, [unreadIdSet, latestUnreadPatch, patches, unreadCount, markAllAsSeen]);

    const handleCloseModal = useCallback(() => {
        setIsModalOpen(false);
    }, []);

    const dismissToast = useCallback(() => {
        if (latestUnreadPatch) {
            setToastDismissedId(latestUnreadPatch.id);
        }
        markAllAsSeen();
    }, [latestUnreadPatch, markAllAsSeen]);

    const handleDismissToast = useCallback(
        (e: MouseEvent) => {
            e.stopPropagation();
            dismissToast();
        },
        [dismissToast]
    );

    useEffect(() => {
        if (!showToast) return;
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                dismissToast();
            }
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [showToast, dismissToast]);

    if (!enabled) return null;

    const toastNode =
        showToast && latestUnreadPatch ? (
            <div
                data-testid="patch-notes-toast"
                role="status"
                aria-live="polite"
                className="fixed bottom-4 right-4 z-[70] w-[min(320px,calc(100vw-2rem))] rounded-vj border border-vj-border bg-vj-surface p-4 shadow-[0_16px_40px_rgba(0,0,0,0.5)] animate-fade-in-fast"
            >
                <div className="flex items-start justify-between gap-2">
                    <button
                        type="button"
                        onClick={handleOpenModal}
                        className="min-w-0 flex-1 text-left space-y-1 cursor-pointer group rounded-vj-sm"
                    >
                        <span className="flex items-center gap-2">
                            <span className="inline-block w-1.5 h-1.5 rounded-full bg-vj-yellow" aria-hidden="true" />
                            <span className="text-xs font-mono font-medium text-vj-yellow">
                                Actualización {latestUnreadPatch.version}
                            </span>
                        </span>
                        <span className="block text-sm font-medium text-vj-text line-clamp-2 group-hover:text-vj-yellow transition-colors">
                            {latestUnreadPatch.title}
                        </span>
                        {latestUnreadPatch.summary && (
                            <span className="block text-xs text-vj-text-soft line-clamp-2 leading-snug">
                                {latestUnreadPatch.summary}
                            </span>
                        )}
                        <span className="inline-block pt-1 text-xs font-medium text-vj-text-soft group-hover:text-vj-text">
                            Ver notas del parche
                        </span>
                    </button>
                    <button
                        type="button"
                        onClick={handleDismissToast}
                        aria-label="Descartar aviso de actualización"
                        className="vj-hit-44 w-9 h-9 rounded-vj-sm flex items-center justify-center text-vj-muted hover:text-vj-text hover:bg-vj-surface-2 transition-colors flex-shrink-0 cursor-pointer"
                    >
                        <FontAwesomeIcon icon={faXmark} className="text-xs" aria-hidden="true" />
                    </button>
                </div>
            </div>
        ) : null;

    return (
        <>
            <div className="relative flex items-center">
                <button
                    type="button"
                    data-testid="patch-notes-trigger"
                    onClick={handleOpenModal}
                    onMouseEnter={() => {
                        void loadPatchNotesModal();
                    }}
                    onFocus={() => {
                        void loadPatchNotesModal();
                    }}
                    title={
                        unreadCount > 0
                            ? `Notas de actualización (${unreadCount} nueva${unreadCount > 1 ? 's' : ''})`
                            : 'Notas de actualización'
                    }
                    aria-label={
                        unreadCount > 0
                            ? `Abrir notas de actualización (${unreadCount} sin leer)`
                            : 'Abrir notas de actualización'
                    }
                    className={`relative w-10 h-10 rounded-vj-sm flex items-center justify-center transition-colors border cursor-pointer ${
                        unreadCount > 0
                            ? 'bg-vj-surface-2 border-vj-yellow/50 text-vj-yellow hover:border-vj-yellow'
                            : 'bg-vj-surface border-vj-hairline text-vj-muted hover:text-vj-text hover:border-vj-border'
                    }`}
                >
                    <FontAwesomeIcon icon={faBullhorn} className="text-sm" aria-hidden="true" />
                    {unreadCount > 0 && (
                        <span
                            data-testid="patch-notes-unread-dot"
                            className="absolute -top-1 -right-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-md bg-vj-yellow px-1 text-[11px] font-mono font-semibold leading-none text-vj-ink tabular-nums"
                        >
                            {unreadCount > 9 ? '9+' : unreadCount}
                        </span>
                    )}
                </button>
            </div>

            {toastNode && typeof document !== 'undefined'
                ? createPortal(toastNode, document.body)
                : toastNode}

            {isModalOpen && (
                <Suspense fallback={null}>
                    <PatchNotesModal
                        isOpen={isModalOpen}
                        patches={patches}
                        initialSelectedId={initialSelectedId}
                        unreadIds={unreadSnapshotIds}
                        onClose={handleCloseModal}
                    />
                </Suspense>
            )}
        </>
    );
});

export default PatchNotesButton;
