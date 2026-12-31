import { useCallback, useEffect, useMemo, useState } from 'preact/hooks';
import { useSpacetimeDB } from '@/spacetimedb/connection';
import type { PatchNoteCategory, PatchNoteItem } from './types';

const STORAGE_KEY = 'vj_last_seen_patch_id';
const MAX_CACHED_PATCH_BODIES = 100;

interface CachedPatchBody {
    updatedAtMs: number;
    contentMd: string;
}

/**
 * In-memory cache of downloaded `patch_note.content_md` bodies keyed by patch id.
 * Invalidated automatically when `updatedAtMs` changes in `public_patch_note_summaries`.
 * Prevents losing loaded markdown and re-fetching when switching patches or reopening the modal.
 */
const patchBodyCache = new Map<string, CachedPatchBody>();

export function hasCachedPatchBody(id: string, updatedAtMs: number): boolean {
    const entry = patchBodyCache.get(id);
    return entry !== undefined && entry.updatedAtMs === updatedAtMs;
}

export function clearPatchBodyCache(): void {
    patchBodyCache.clear();
}

function storeCachedPatchBody(id: string, updatedAtMs: number, contentMd: string): void {
    if (patchBodyCache.has(id)) {
        patchBodyCache.delete(id);
    }
    patchBodyCache.set(id, { updatedAtMs, contentMd });
    if (patchBodyCache.size > MAX_CACHED_PATCH_BODIES) {
        const oldestKey = patchBodyCache.keys().next().value;
        if (oldestKey !== undefined) {
            patchBodyCache.delete(oldestKey);
        }
    }
}

function arePatchListsEqual(prev: PatchNoteItem[], next: PatchNoteItem[]): boolean {
    if (prev === next) return true;
    if (prev.length !== next.length) return false;
    for (let i = 0; i < prev.length; i++) {
        const a = prev[i];
        const b = next[i];
        if (
            a.id !== b.id ||
            a.slug !== b.slug ||
            a.version !== b.version ||
            a.title !== b.title ||
            a.summary !== b.summary ||
            a.category !== b.category ||
            a.coverImage !== b.coverImage ||
            a.contentMd !== b.contentMd ||
            a.hasFullContent !== b.hasFullContent ||
            a.isPinned !== b.isPinned ||
            a.publishedAtMs !== b.publishedAtMs ||
            a.updatedAtMs !== b.updatedAtMs
        ) {
            return false;
        }
    }
    return true;
}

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

            // 1. Seed from lightweight summary view (no `contentMd` over the wire at boot),
            //    preserving any already-downloaded body from `patchBodyCache` while `updatedAtMs` matches.
            if (db.publicPatchNoteSummaries) {
                for (const r of db.publicPatchNoteSummaries.iter()) {
                    if (String(r.status) !== 'published') continue;
                    const idBigInt = typeof r.id === 'bigint' ? r.id : BigInt(r.id);
                    const id = idBigInt.toString();
                    const updatedAtMs = microsToMs(r.updatedAt);
                    const cached = patchBodyCache.get(id);
                    const hasCachedBody =
                        cached !== undefined && cached.updatedAtMs === updatedAtMs;
                    byId.set(id, {
                        id,
                        idBigInt,
                        slug: String(r.slug),
                        version: String(r.version),
                        title: String(r.title),
                        summary: String(r.summary ?? ''),
                        category: String(r.category) as PatchNoteCategory,
                        coverImage: String(r.coverImage ?? ''),
                        contentMd: hasCachedBody ? cached.contentMd : '',
                        hasFullContent: hasCachedBody,
                        isPinned: Boolean(r.isPinned),
                        publishedAtMs: microsToMs(r.publishedAt),
                        updatedAtMs,
                    });
                }
            }

            // 2. Overlay full `patchNote` rows (loaded on-demand when modal opens or via fallback)
            //    and persist their bodies into `patchBodyCache` so unsubscribing never drops content.
            if (db.patchNote) {
                for (const r of db.patchNote.iter()) {
                    if (String(r.status) !== 'published') continue;
                    const idBigInt = typeof r.id === 'bigint' ? r.id : BigInt(r.id);
                    const id = idBigInt.toString();
                    const updatedAtMs = microsToMs(r.updatedAt);
                    const contentMd = String(r.contentMd ?? '');
                    storeCachedPatchBody(id, updatedAtMs, contentMd);
                    byId.set(id, {
                        id,
                        idBigInt,
                        slug: String(r.slug),
                        version: String(r.version),
                        title: String(r.title),
                        summary: String(r.summary ?? ''),
                        category: String(r.category) as PatchNoteCategory,
                        coverImage: String(r.coverImage ?? ''),
                        contentMd,
                        hasFullContent: true,
                        isPinned: Boolean(r.isPinned),
                        publishedAtMs: microsToMs(r.publishedAt),
                        updatedAtMs,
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
            setPatches((prev) => (arePatchListsEqual(prev, rows) ? prev : rows));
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
        let flushScheduled = false;
        let dirtyPatches = false;
        let dirtySeen = false;

        const flushDirty = () => {
            flushScheduled = false;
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
            if (!flushScheduled) {
                flushScheduled = true;
                if (typeof queueMicrotask === 'function') {
                    queueMicrotask(flushDirty);
                } else {
                    Promise.resolve().then(flushDirty);
                }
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
