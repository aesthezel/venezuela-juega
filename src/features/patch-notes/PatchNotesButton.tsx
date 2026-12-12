import { useMemo, useState } from 'preact/hooks';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faBullhorn, faXmark } from '@fortawesome/free-solid-svg-icons';
import { SITE_FEATURE_FLAGS, useSiteConfig } from '@/spacetimedb/useSiteConfig';
import { usePatchNotes } from './usePatchNotes';
import { PatchNotesModal } from './PatchNotesModal';

export const PatchNotesButton = () => {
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

    const enabled = !isSiteConfigLoaded || isFeatureEnabled(SITE_FEATURE_FLAGS.PATCH_NOTES, true);

    const unreadIdSet = useMemo(
        () => new Set(unreadPatches.map((p) => p.id)),
        [unreadPatches]
    );

    if (!enabled) return null;

    const showToast =
        !isModalOpen &&
        latestUnreadPatch !== null &&
        toastDismissedId !== latestUnreadPatch.id;

    const handleOpenModal = () => {
        setUnreadSnapshotIds(new Set(unreadIdSet));
        setIsModalOpen(true);
        if (unreadCount > 0) {
            markAllAsSeen();
        }
    };

    const handleDismissToast = (e: MouseEvent) => {
        e.stopPropagation();
        if (latestUnreadPatch) {
            setToastDismissedId(latestUnreadPatch.id);
        }
        markAllAsSeen();
    };

    return (
        <>
            <div className="relative flex items-center">
                <button
                    type="button"
                    data-testid="patch-notes-trigger"
                    onClick={handleOpenModal}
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
                    className={`relative w-9 h-9 rounded-vj-sm flex items-center justify-center transition-all border cursor-pointer ${
                        unreadCount > 0
                            ? 'bg-vj-yellow/15 border-vj-yellow/45 text-vj-yellow hover:bg-vj-yellow/25 shadow-[0_0_16px_rgba(255,208,43,0.18)]'
                            : 'bg-vj-bg-deep/50 border-vj-border text-vj-muted hover:text-vj-text hover:bg-vj-surface-2 hover:border-vj-yellow/60'
                    }`}
                >
                    <FontAwesomeIcon icon={faBullhorn} className="text-sm" />
                    {unreadCount > 0 && (
                        <span
                            data-testid="patch-notes-unread-dot"
                            className="absolute -top-1 -right-1 flex h-3.5 min-w-[14px] items-center justify-center rounded-[2px] bg-vj-yellow px-1 text-[9px] font-black text-vj-ink shadow tabular-nums"
                        >
                            {unreadCount > 9 ? '9+' : unreadCount}
                        </span>
                    )}
                </button>

                {/* Toast anclado al megáfono cuando hay un parche nuevo */}
                {showToast && latestUnreadPatch && (
                    <div
                        data-testid="patch-notes-toast"
                        role="status"
                        onClick={handleOpenModal}
                        className="absolute left-0 top-full mt-3 z-[70] w-64 sm:w-72 rounded-vj border border-vj-yellow/45 bg-vj-surface/95 p-3.5 shadow-[0_18px_50px_rgba(0,0,0,0.65)] backdrop-blur-xl cursor-pointer group hover:border-vj-yellow/70 transition-all"
                    >
                        {/* Flecha hacia el megáfono */}
                        <div
                            aria-hidden="true"
                            className="absolute -top-1.5 left-3.5 w-3 h-3 rotate-45 border-l border-t border-vj-yellow/45 bg-vj-surface"
                        />
                        <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 space-y-1">
                                <div className="flex items-center gap-1.5">
                                    <span className="inline-block w-1.5 h-1.5 rounded-full bg-vj-yellow animate-pulse" />
                                    <span className="text-[10px] font-black uppercase tracking-wider text-vj-yellow">
                                        Nueva actualización · {latestUnreadPatch.version}
                                    </span>
                                </div>
                                <p className="text-xs font-bold text-vj-text line-clamp-2 group-hover:text-vj-yellow transition-colors">
                                    {latestUnreadPatch.title}
                                </p>
                                {latestUnreadPatch.summary && (
                                    <p className="text-[11px] text-vj-muted line-clamp-2 leading-snug">
                                        {latestUnreadPatch.summary}
                                    </p>
                                )}
                                <span className="inline-block pt-1 text-[10px] font-black text-vj-yellow group-hover:underline">
                                    Ver notas del parche →
                                </span>
                            </div>
                            <button
                                type="button"
                                onClick={handleDismissToast}
                                aria-label="Descartar aviso de actualización"
                                className="w-6 h-6 rounded-vj-sm flex items-center justify-center text-vj-muted hover:text-vj-text hover:bg-vj-surface-2 transition-colors flex-shrink-0 cursor-pointer"
                            >
                                <FontAwesomeIcon icon={faXmark} className="text-xs" />
                            </button>
                        </div>
                    </div>
                )}
            </div>

            <PatchNotesModal
                isOpen={isModalOpen}
                patches={patches}
                initialSelectedId={latestUnreadPatch?.id ?? patches[0]?.id ?? null}
                unreadIds={unreadSnapshotIds}
                onClose={() => setIsModalOpen(false)}
            />
        </>
    );
};

export default PatchNotesButton;
