import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { useSpacetimeDB } from '@/spacetimedb/connection';
import type { PatchNoteCategory, PatchNoteItem } from './types';

const STORAGE_KEY = 'vj_last_seen_patch_id';

function microsToMs(val: unknown): number {
    if (typeof val === 'bigint') return Number(val / 1000n);
    if (typeof val === 'number') return Math.floor(val / 1000);
    return 0;
}

function readLocalLastSeenId(): bigint {
    if (typeof window === 'undefined') return 0n;
    try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) return 0n;
        return BigInt(raw);
    } catch {
        return 0n;
    }
}

function writeLocalLastSeenId(id: bigint): void {
    if (typeof window === 'undefined') return;
    try {
        window.localStorage.setItem(STORAGE_KEY, id.toString());
    } catch {
        /* ignore storage quota errors */
    }
}

export function usePatchNotes() {
    const { connection, isConnected } = useSpacetimeDB();
    const [patches, setPatches] = useState<PatchNoteItem[]>([]);
    const [serverLastSeenId, setServerLastSeenId] = useState<bigint>(0n);
    const [localLastSeenId, setLocalLastSeenId] = useState<bigint>(() => readLocalLastSeenId());

    useEffect(() => {
        if (!connection || !isConnected) {
            return;
        }

        const db = connection.db as any;
        if (!db?.patchNote && !db?.publicPatchNoteSummaries) return;

        const readPatches = () => {
            const byId = new Map<string, PatchNoteItem>();

            // 1. Seed from lightweight summary view (no `contentMd` over the wire at boot)
            if (db.publicPatchNoteSummaries) {
                for (const r of db.publicPatchNoteSummaries.iter()) {
                    if (String(r.status) !== 'published') continue;
                    const idBigInt = typeof r.id === 'bigint' ? r.id : BigInt(r.id);
                    const id = idBigInt.toString();
                    byId.set(id, {
                        id,
                        idBigInt,
                        slug: String(r.slug),
                        version: String(r.version),
                        title: String(r.title),
                        summary: String(r.summary ?? ''),
                        category: String(r.category) as PatchNoteCategory,
                        coverImage: String(r.coverImage ?? ''),
                        contentMd: '',
                        isPinned: Boolean(r.isPinned),
                        publishedAtMs: microsToMs(r.publishedAt),
                        updatedAtMs: microsToMs(r.updatedAt),
                    });
                }
            }

            // 2. Overlay full `patchNote` rows (loaded on-demand when modal opens or via fallback)
            if (db.patchNote) {
                for (const r of db.patchNote.iter()) {
                    if (String(r.status) !== 'published') continue;
                    const idBigInt = typeof r.id === 'bigint' ? r.id : BigInt(r.id);
                    const id = idBigInt.toString();
                    byId.set(id, {
                        id,
                        idBigInt,
                        slug: String(r.slug),
                        version: String(r.version),
                        title: String(r.title),
                        summary: String(r.summary ?? ''),
                        category: String(r.category) as PatchNoteCategory,
                        coverImage: String(r.coverImage ?? ''),
                        contentMd: String(r.contentMd ?? ''),
                        isPinned: Boolean(r.isPinned),
                        publishedAtMs: microsToMs(r.publishedAt),
                        updatedAtMs: microsToMs(r.updatedAt),
                    });
                }
            }

            const rows = Array.from(byId.values());
            rows.sort((a, b) => {
                if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
                const timeA = a.publishedAtMs || a.updatedAtMs;
                const timeB = b.publishedAtMs || b.updatedAtMs;
                return timeB - timeA || Number(b.idBigInt - a.idBigInt);
            });
            setPatches(rows);
        };

        const readSeenState = () => {
            if (!db.myPatchNoteRead) return;
            let maxId = 0n;
            for (const r of db.myPatchNoteRead.iter()) {
                const candidate =
                    typeof r.lastSeenPatchId === 'bigint'
                        ? r.lastSeenPatchId
                        : BigInt(r.lastSeenPatchId ?? 0);
                if (candidate > maxId) maxId = candidate;
            }
            setServerLastSeenId(maxId);
        };

        let disposed = false;
        let rafId: number | null = null;
        let dirtyPatches = false;
        let dirtySeen = false;

        const flushDirty = () => {
            rafId = null;
            if (disposed) return;
            if (dirtyPatches) {
                dirtyPatches = false;
                readPatches();
            }
            if (dirtySeen) {
                dirtySeen = false;
                readSeenState();
            }
        };

        const scheduleFlush = (which: 'patches' | 'seen') => {
            if (disposed) return;
            if (which === 'patches') dirtyPatches = true;
            else dirtySeen = true;
            if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
                if (rafId === null) {
                    rafId = window.requestAnimationFrame(flushDirty);
                }
            } else {
                flushDirty();
            }
        };

        const onPatchesEvt = () => scheduleFlush('patches');
        const onSeenEvt = () => scheduleFlush('seen');

        readPatches();
        readSeenState();

        if (db.publicPatchNoteSummaries) {
            db.publicPatchNoteSummaries.onInsert(onPatchesEvt);
            db.publicPatchNoteSummaries.onUpdate(onPatchesEvt);
            db.publicPatchNoteSummaries.onDelete(onPatchesEvt);
        }
        if (db.patchNote) {
            db.patchNote.onInsert(onPatchesEvt);
            db.patchNote.onUpdate(onPatchesEvt);
            db.patchNote.onDelete(onPatchesEvt);
        }

        if (db.myPatchNoteRead) {
            db.myPatchNoteRead.onInsert(onSeenEvt);
            db.myPatchNoteRead.onUpdate(onSeenEvt);
            db.myPatchNoteRead.onDelete(onSeenEvt);
        }

        return () => {
            disposed = true;
            if (rafId !== null && typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') {
                window.cancelAnimationFrame(rafId);
                rafId = null;
            }
            try {
                if (db.publicPatchNoteSummaries) {
                    db.publicPatchNoteSummaries.removeOnInsert(onPatchesEvt);
                    db.publicPatchNoteSummaries.removeOnUpdate(onPatchesEvt);
                    db.publicPatchNoteSummaries.removeOnDelete(onPatchesEvt);
                }
                if (db.patchNote) {
                    db.patchNote.removeOnInsert(onPatchesEvt);
                    db.patchNote.removeOnUpdate(onPatchesEvt);
                    db.patchNote.removeOnDelete(onPatchesEvt);
                }
                if (db.myPatchNoteRead) {
                    db.myPatchNoteRead.removeOnInsert(onSeenEvt);
                    db.myPatchNoteRead.removeOnUpdate(onSeenEvt);
                    db.myPatchNoteRead.removeOnDelete(onSeenEvt);
                }
            } catch {
                /* ignore cleanup on closed connection */
            }
        };
    }, [connection, isConnected]);

    const effectiveLastSeenId = useMemo(
        () => (serverLastSeenId > localLastSeenId ? serverLastSeenId : localLastSeenId),
        [serverLastSeenId, localLastSeenId]
    );

    const highestPatchId = useMemo(() => {
        let max = 0n;
        for (const p of patches) {
            if (p.idBigInt > max) max = p.idBigInt;
        }
        return max;
    }, [patches]);

    const unreadPatches = useMemo(
        () => patches.filter((p) => p.idBigInt > effectiveLastSeenId),
        [patches, effectiveLastSeenId]
    );

    const latestUnreadPatch = unreadPatches[0] ?? null;

    const markAllAsSeen = useCallback(() => {
        if (highestPatchId === 0n) return;
        writeLocalLastSeenId(highestPatchId);
        setLocalLastSeenId(highestPatchId);

        const reducers = (connection as any)?.reducers;
        if (reducers?.markPatchNotesSeen) {
            try {
                Promise.resolve(
                    reducers.markPatchNotesSeen({ lastSeenPatchId: highestPatchId })
                ).catch(() => {
                    /* ignore async network failure; localStorage already updated */
                });
            } catch {
                /* ignore sync failure; localStorage already updated */
            }
        }
    }, [connection, highestPatchId]);

    return {
        patches,
        unreadPatches,
        unreadCount: unreadPatches.length,
        latestUnreadPatch,
        effectiveLastSeenId,
        markAllAsSeen,
    };
}
