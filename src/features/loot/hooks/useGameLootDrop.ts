import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { useSpacetimeDB } from '@/spacetimedb/connection';
import { tables, type SubscriptionHandle } from '@/spacetimedb/module_bindings';
import {
    microsToMs,
    type LootClaimItem,
    type LootDropSlotItem,
    type LootDropStatus,
} from '../types';
import { useMyLootClaims } from './useMyLootClaims';

function mapSlotRow(row: Record<string, unknown>): LootDropSlotItem {
    const dropIdBigInt =
        typeof row.dropId === 'bigint'
            ? row.dropId
            : typeof row.drop_id === 'bigint'
                ? row.drop_id
                : BigInt(String(row.dropId ?? row.drop_id ?? 0));
    const statusRaw = String(row.status ?? 'active').toLowerCase();
    const status: LootDropStatus =
        statusRaw === 'claimed' || statusRaw === 'disabled' || statusRaw === 'expired'
            ? statusRaw
            : 'active';
    return {
        dropId: dropIdBigInt.toString(),
        dropIdBigInt,
        hostGameSlug: String(row.hostGameSlug ?? row.host_game_slug ?? '').toLowerCase(),
        status,
        expiresAtMs: Number(row.expiresAtMs ?? row.expires_at_ms ?? 0n),
        teaserLabel: String(row.teaserLabel ?? row.teaser_label ?? 'Carcasa Misteriosa'),
        clicksRequired: Math.min(10, Math.max(3, Number(row.clicksRequired ?? row.clicks_required ?? 5))),
        updatedAtMs: microsToMs(row.updatedAt ?? row.updated_at),
    };
}

export function useGameLootDrop(gameSlug: string, lootEnabled: boolean) {
    const normalizedSlug = useMemo(() => gameSlug.trim().toLowerCase(), [gameSlug]);
    const { connection, isConnected, isAuthenticated } = useSpacetimeDB();
    const { claims, markClaimOpened } = useMyLootClaims();

    const [slots, setSlots] = useState<LootDropSlotItem[]>([]);
    const [claiming, setClaiming] = useState(false);
    const [claimError, setClaimError] = useState<string | null>(null);
    const [nowTickMs, setNowTickMs] = useState<number>(() => Date.now());
    const lastSlugRef = useRef(normalizedSlug);

    // Keep claims ref updated so claimDrop() can resolve immediately once the view syncs
    const claimsRef = useRef<LootClaimItem[]>(claims);
    claimsRef.current = claims;

    useEffect(() => {
        if (lastSlugRef.current !== normalizedSlug) {
            lastSlugRef.current = normalizedSlug;
            setSlots([]);
            setClaimError(null);
        }
    }, [normalizedSlug]);

    useEffect(() => {
        if (!isAuthenticated || !lootEnabled) {
            setSlots([]);
            setClaimError(null);
            return;
        }
        if (!connection || !isConnected || !normalizedSlug) {
            // Stale-While-Reconnecting: retain current slots on transient socket disconnect
            return;
        }

        const db = connection.db as unknown as {
            lootDropSlot?: {
                iter(): Iterable<Record<string, unknown>>;
                onInsert(cb: () => void): void;
                onUpdate(cb: () => void): void;
                onDelete(cb: () => void): void;
                removeOnInsert(cb: () => void): void;
                removeOnUpdate(cb: () => void): void;
                removeOnDelete(cb: () => void): void;
            };
        };
        if (!db?.lootDropSlot) return;

        const readSlots = () => {
            const matched: LootDropSlotItem[] = [];
            for (const raw of db.lootDropSlot!.iter()) {
                const mapped = mapSlotRow(raw);
                if (mapped.hostGameSlug === normalizedSlug) {
                    matched.push(mapped);
                }
            }
            matched.sort((a, b) => Number(a.dropIdBigInt - b.dropIdBigInt));
            setSlots(matched);
            setNowTickMs(Date.now());
        };

        let disposed = false;
        let rafId: number | null = null;
        let subHandle: SubscriptionHandle | null = null;

        const scheduleRead = () => {
            if (disposed) return;
            if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
                if (rafId === null) {
                    rafId = window.requestAnimationFrame(() => {
                        rafId = null;
                        if (!disposed) readSlots();
                    });
                }
            } else {
                readSlots();
            }
        };

        readSlots();
        db.lootDropSlot.onInsert(scheduleRead);
        db.lootDropSlot.onUpdate(scheduleRead);
        db.lootDropSlot.onDelete(scheduleRead);

        try {
            subHandle = connection
                .subscriptionBuilder()
                .onApplied(() => {
                    if (!disposed) readSlots();
                })
                .subscribe([
                    tables.lootDropSlot.where((row) => row.hostGameSlug.eq(normalizedSlug)),
                ]);
        } catch {
            /* ignore subscription setup errors on disconnect */
        }

        return () => {
            disposed = true;
            if (rafId !== null && typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') {
                window.cancelAnimationFrame(rafId);
            }
            try {
                db.lootDropSlot.removeOnInsert(scheduleRead);
                db.lootDropSlot.removeOnUpdate(scheduleRead);
                db.lootDropSlot.removeOnDelete(scheduleRead);
            } catch {
                /* ignore */
            }
            if (subHandle && !subHandle.isEnded()) {
                try {
                    subHandle.unsubscribe();
                } catch {
                    /* ignore */
                }
            }
        };
    }, [connection, isConnected, isAuthenticated, normalizedSlug, lootEnabled]);

    // Auto-expire locally when an active drop passes its expiresAtMs while the user is viewing the page
    useEffect(() => {
        const soonestExpiry = slots
            .filter((s) => s.status === 'active' && s.expiresAtMs > nowTickMs)
            .reduce<number | null>(
                (min, s) => (min === null || s.expiresAtMs < min ? s.expiresAtMs : min),
                null
            );
        if (soonestExpiry === null) return;
        const delay = Math.min(60_000, Math.max(250, soonestExpiry - nowTickMs + 100));
        const timer = setTimeout(() => setNowTickMs(Date.now()), delay);
        return () => clearTimeout(timer);
    }, [slots, nowTickMs]);

    const activeSlot = useMemo(() => {
        for (const s of slots) {
            if (s.status !== 'active') continue;
            if (s.expiresAtMs > 0 && nowTickMs > s.expiresAtMs) continue;
            return s;
        }
        return null;
    }, [slots, nowTickMs]);

    const myClaimForGame = useMemo(
        () => claims.find((c) => c.hostGameSlug === normalizedSlug) ?? null,
        [claims, normalizedSlug]
    );

    const claimDrop = useCallback(async (): Promise<LootClaimItem | null> => {
        if (!connection || !isAuthenticated || !normalizedSlug) {
            setClaimError('Inicia sesión y verifica tu conexión para reclamar.');
            return null;
        }
        setClaimError(null);
        setClaiming(true);
        try {
            await connection.reducers.claimLootDropForGame({
                hostGameSlug: normalizedSlug,
            });
            const startedAt = Date.now();
            while (Date.now() - startedAt < 4000) {
                const found = claimsRef.current.find((c) => c.hostGameSlug === normalizedSlug);
                if (found) return found;
                await new Promise((resolve) => setTimeout(resolve, 60));
            }
            return claimsRef.current.find((c) => c.hostGameSlug === normalizedSlug) ?? null;
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            setClaimError(msg || 'No se pudo reclamar esta caja misteriosa.');
            return null;
        } finally {
            setClaiming(false);
        }
    }, [connection, isAuthenticated, normalizedSlug]);

    return {
        activeSlot,
        myClaimForGame,
        claiming,
        claimError,
        claimDrop,
        markClaimOpened,
    };
}
