import { useCallback, useEffect, useState } from 'preact/hooks';
import { useSpacetimeDB } from '@/spacetimedb/connection';
import {
    microsToMs,
    normalizeCardColor,
    normalizeLootPlatform,
    type LootClaimItem,
} from '../types';

function idToHex(val: unknown): string {
    if (!val) return '';
    if (typeof val === 'string') return val;
    if (typeof (val as { toHexString?: () => string }).toHexString === 'function') {
        return (val as { toHexString: () => string }).toHexString();
    }
    return String(val);
}

export function mapLootClaimRow(
    row: Record<string, unknown>,
    mediaByDropId?: ReadonlyMap<string, string>
): LootClaimItem {
    const idBigInt = typeof row.id === 'bigint' ? row.id : BigInt(String(row.id ?? 0));
    const dropIdRaw = row.dropId ?? row.drop_id ?? 0n;
    const dropId = String(dropIdRaw);
    const directLogo = String(row.prizeLogoUrl ?? row.prize_logo_url ?? '').trim();
    return {
        id: idBigInt.toString(),
        idBigInt,
        dropId,
        hostGameSlug: String(row.hostGameSlug ?? row.host_game_slug ?? '').toLowerCase(),
        hostGameTitle: String(row.hostGameTitle ?? row.host_game_title ?? ''),
        claimerId: idToHex(row.claimerId ?? row.claimer_id),
        claimerName: String(row.claimerName ?? row.claimer_name ?? ''),
        prizeTitle: String(row.prizeTitle ?? row.prize_title ?? ''),
        prizeImageUrl: String(row.prizeImageUrl ?? row.prize_image_url ?? ''),
        prizeLogoUrl: directLogo || mediaByDropId?.get(dropId) || '',
        serialKey: String(row.serialKey ?? row.serial_key ?? ''),
        redeemPlatform: normalizeLootPlatform(row.redeemPlatform ?? row.redeem_platform),
        redeemUrl: String(row.redeemUrl ?? row.redeem_url ?? ''),
        claimMessage: String(row.claimMessage ?? row.claim_message ?? ''),
        cardColor: normalizeCardColor(row.cardColor ?? row.card_color),
        clicksRequired: Number(row.clicksRequired ?? row.clicks_required ?? 5),
        expiresAtMs: Number(row.expiresAtMs ?? row.expires_at_ms ?? 0n),
        claimedAtMs: microsToMs(row.claimedAt ?? row.claimed_at),
        openedAtMs: microsToMs(row.openedAt ?? row.opened_at),
    };
}

function areClaimsEqual(a: readonly LootClaimItem[], b: readonly LootClaimItem[]): boolean {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i += 1) {
        if (
            a[i].id !== b[i].id ||
            a[i].openedAtMs !== b[i].openedAtMs ||
            a[i].serialKey !== b[i].serialKey ||
            a[i].prizeTitle !== b[i].prizeTitle ||
            a[i].prizeLogoUrl !== b[i].prizeLogoUrl
        ) {
            return false;
        }
    }
    return true;
}

export function useMyLootClaims() {
    const { connection, isConnected, isAuthenticated } = useSpacetimeDB();
    const [claims, setClaims] = useState<LootClaimItem[]>([]);

    useEffect(() => {
        if (!isAuthenticated) {
            setClaims([]);
            return;
        }
        if (!connection || !isConnected) {
            // Stale-While-Reconnecting: preserve last claims across transient reconnects
            return;
        }

        const db = connection.db as unknown as {
            myLootClaims?: {
                iter(): Iterable<Record<string, unknown>>;
                onInsert(cb: () => void): void;
                onUpdate(cb: () => void): void;
                onDelete(cb: () => void): void;
                removeOnInsert(cb: () => void): void;
                removeOnUpdate(cb: () => void): void;
                removeOnDelete(cb: () => void): void;
            };
            myLootMedia?: {
                iter(): Iterable<Record<string, unknown>>;
                onInsert(cb: () => void): void;
                onUpdate(cb: () => void): void;
                onDelete(cb: () => void): void;
                removeOnInsert(cb: () => void): void;
                removeOnUpdate(cb: () => void): void;
                removeOnDelete(cb: () => void): void;
            };
        };
        if (!db?.myLootClaims) return;

        const readAll = () => {
            const mediaByDropId = new Map<string, string>();
            if (db.myLootMedia) {
                for (const m of db.myLootMedia.iter()) {
                    const dropId = String(m.dropId ?? m.drop_id ?? '');
                    const logoUrl = String(m.prizeLogoUrl ?? m.prize_logo_url ?? '').trim();
                    if (dropId && logoUrl) {
                        mediaByDropId.set(dropId, logoUrl);
                    }
                }
            }
            const rows: LootClaimItem[] = [];
            for (const raw of db.myLootClaims!.iter()) {
                rows.push(mapLootClaimRow(raw, mediaByDropId));
            }
            rows.sort((a, b) => b.claimedAtMs - a.claimedAtMs || Number(b.idBigInt - a.idBigInt));
            setClaims((prev) => (areClaimsEqual(prev, rows) ? prev : rows));
        };

        let disposed = false;
        let rafId: number | null = null;

        const scheduleRead = () => {
            if (disposed) return;
            if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
                if (rafId === null) {
                    rafId = window.requestAnimationFrame(() => {
                        rafId = null;
                        if (!disposed) readAll();
                    });
                }
            } else {
                readAll();
            }
        };

        readAll();
        db.myLootClaims.onInsert(scheduleRead);
        db.myLootClaims.onUpdate(scheduleRead);
        db.myLootClaims.onDelete(scheduleRead);
        db.myLootMedia?.onInsert(scheduleRead);
        db.myLootMedia?.onUpdate(scheduleRead);
        db.myLootMedia?.onDelete(scheduleRead);

        return () => {
            disposed = true;
            if (rafId !== null && typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') {
                window.cancelAnimationFrame(rafId);
            }
            try {
                db.myLootClaims.removeOnInsert(scheduleRead);
                db.myLootClaims.removeOnUpdate(scheduleRead);
                db.myLootClaims.removeOnDelete(scheduleRead);
                db.myLootMedia?.removeOnInsert(scheduleRead);
                db.myLootMedia?.removeOnUpdate(scheduleRead);
                db.myLootMedia?.removeOnDelete(scheduleRead);
            } catch {
                /* ignore cleanup on closed connection */
            }
        };
    }, [connection, isConnected, isAuthenticated]);

    const markClaimOpened = useCallback(
        async (claimId: bigint) => {
            if (!connection) return;
            const reducers = connection.reducers as unknown as {
                markLootClaimOpened?: (args: { claimId: bigint }) => Promise<void>;
            };
            if (!reducers?.markLootClaimOpened) return;
            try {
                await reducers.markLootClaimOpened({ claimId });
            } catch {
                /* non-fatal */
            }
        },
        [connection]
    );

    return {
        claims,
        markClaimOpened,
    };
}
