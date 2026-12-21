import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { useSpacetimeDB } from '@/spacetimedb/connection';
import { tables } from '@/spacetimedb/module_bindings';
import type { SubscriptionHandle } from '@/spacetimedb/module_bindings';
import {
    microsToMs,
    type DeveloperSheetKind,
    type DeveloperStudioCreditRole,
    type DeveloperStudioGameItem,
    type DeveloperStudioItem,
    type DeveloperStudioKind,
    type DeveloperStudioSocialLink,
} from '../types';

export const STUDIO_UID_REGEX = /^dev_[0-9a-hjkmnp-tv-z]{16}$/;

function parseSocials(raw: string | undefined): DeveloperStudioSocialLink[] {
    if (!raw || !raw.trim()) return [];
    try {
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed
            .filter((item): item is DeveloperStudioSocialLink => {
                return Boolean(item && typeof item === 'object' && typeof (item as { url?: unknown }).url === 'string');
            })
            .map((item) => ({
                platform: String(item.platform || 'Web'),
                url: String(item.url),
            }));
    } catch {
        return [];
    }
}

function mapStudioRow(row: Record<string, unknown>): DeveloperStudioItem {
    const kindRaw = String(row.studioKind ?? 'studio');
    const studioKind: DeveloperStudioKind =
        kindRaw === 'indie' || kindRaw === 'team' || kindRaw === 'collective' ? kindRaw : 'studio';
    return {
        uid: String(row.uid ?? ''),
        handle: String(row.handle ?? ''),
        name: String(row.name ?? ''),
        normalizedName: String(row.normalizedName ?? ''),
        studioKind,
        bio: String(row.bio ?? ''),
        logoUrl: String(row.logoUrl ?? ''),
        bannerUrl: String(row.bannerUrl ?? ''),
        websiteUrl: String(row.websiteUrl ?? ''),
        country: String(row.country ?? 'Venezuela'),
        socials: parseSocials(String(row.socialsJson ?? '[]')),
        isVerified: Boolean(row.isVerified),
        createdAtMs: microsToMs(row.createdAt),
        updatedAtMs: microsToMs(row.updatedAt),
    };
}

function mapStudioGameRow(row: Record<string, unknown>): DeveloperStudioGameItem {
    const idBigInt = typeof row.id === 'bigint' ? row.id : BigInt(String(row.id ?? 0));
    const roleRaw = String(row.creditRole ?? 'developer');
    const creditRole: DeveloperStudioCreditRole =
        roleRaw === 'co_developer' || roleRaw === 'publisher' ? roleRaw : 'developer';
    return {
        id: idBigInt.toString(),
        idBigInt,
        linkKey: String(row.linkKey ?? ''),
        studioUid: String(row.studioUid ?? ''),
        gameUid: String(row.gameUid ?? ''),
        sheetKind: (String(row.sheetKind) === 'jams' ? 'jams' : 'main') as DeveloperSheetKind,
        gameSlug: String(row.gameSlug ?? ''),
        gameTitle: String(row.gameTitle ?? ''),
        creditRole,
        updatedAtMs: microsToMs(row.updatedAt),
    };
}

/**
 * Suscripción bajo demanda indexada para `/developer/:devSlug`:
 * resuelve el estudio por `uid` (`dev_...`) o por `handle`, y suscribe sus juegos vinculados.
 */
export function usePublicDeveloperStudio(devSlug?: string) {
    const { connection, isConnected } = useSpacetimeDB();
    const [studio, setStudio] = useState<DeveloperStudioItem | null>(null);
    const [linkedGames, setLinkedGames] = useState<DeveloperStudioGameItem[]>([]);
    const [isLoaded, setIsLoaded] = useState(false);

    const normalizedKey = useMemo(() => {
        if (!devSlug) return '';
        try {
            return decodeURIComponent(devSlug).trim().toLowerCase().replace(/^@+/, '');
        } catch {
            return devSlug.trim().toLowerCase().replace(/^@+/, '');
        }
    }, [devSlug]);

    const lastKeyRef = useRef(normalizedKey);
    useEffect(() => {
        if (lastKeyRef.current !== normalizedKey) {
            lastKeyRef.current = normalizedKey;
            setStudio(null);
            setLinkedGames([]);
            setIsLoaded(false);
        }
    }, [normalizedKey]);

    useEffect(() => {
        if (!normalizedKey || !connection || !isConnected) {
            return;
        }

        const db = connection.db as unknown as {
            developerStudio?: {
                iter(): Iterable<Record<string, unknown>>;
                onInsert(cb: () => void): void;
                onUpdate(cb: () => void): void;
                onDelete(cb: () => void): void;
                removeOnInsert(cb: () => void): void;
                removeOnUpdate(cb: () => void): void;
                removeOnDelete(cb: () => void): void;
            };
        };
        if (!db?.developerStudio) {
            setIsLoaded(true);
            return;
        }

        let disposed = false;
        let subHandle: SubscriptionHandle | null = null;
        const isUid = STUDIO_UID_REGEX.test(normalizedKey);

        const readStudio = () => {
            if (disposed || !db.developerStudio) return;
            for (const row of db.developerStudio.iter()) {
                const mapped = mapStudioRow(row);
                if (isUid ? mapped.uid === normalizedKey : mapped.handle === normalizedKey) {
                    setStudio((prev) =>
                        prev &&
                        prev.uid === mapped.uid &&
                        prev.updatedAtMs === mapped.updatedAtMs &&
                        prev.handle === mapped.handle
                            ? prev
                            : mapped
                    );
                    return;
                }
            }
            setStudio(null);
        };

        readStudio();
        db.developerStudio.onInsert(readStudio);
        db.developerStudio.onUpdate(readStudio);
        db.developerStudio.onDelete(readStudio);

        try {
            const query = isUid
                ? tables.developerStudio.where((r) => r.uid.eq(normalizedKey))
                : tables.developerStudio.where((r) => r.handle.eq(normalizedKey));
            subHandle = connection
                .subscriptionBuilder()
                .onApplied(() => {
                    if (disposed) return;
                    readStudio();
                    setIsLoaded(true);
                })
                .onError(() => {
                    if (!disposed) setIsLoaded(true);
                })
                .subscribe([query]);
        } catch {
            setIsLoaded(true);
        }

        return () => {
            disposed = true;
            try {
                subHandle?.unsubscribe?.();
            } catch {
                /* ignore */
            }
            try {
                db.developerStudio?.removeOnInsert(readStudio);
                db.developerStudio?.removeOnUpdate(readStudio);
                db.developerStudio?.removeOnDelete(readStudio);
            } catch {
                /* ignore */
            }
        };
    }, [connection, isConnected, normalizedKey]);

    useEffect(() => {
        if (!studio?.uid || !connection || !isConnected) {
            return;
        }

        const db = connection.db as unknown as {
            developerStudioGame?: {
                iter(): Iterable<Record<string, unknown>>;
                onInsert(cb: () => void): void;
                onUpdate(cb: () => void): void;
                onDelete(cb: () => void): void;
                removeOnInsert(cb: () => void): void;
                removeOnUpdate(cb: () => void): void;
                removeOnDelete(cb: () => void): void;
            };
        };
        if (!db?.developerStudioGame) return;

        let disposed = false;
        let subHandle: SubscriptionHandle | null = null;
        const targetUid = studio.uid;

        const readGames = () => {
            if (disposed || !db.developerStudioGame) return;
            const rows: DeveloperStudioGameItem[] = [];
            for (const row of db.developerStudioGame.iter()) {
                const mapped = mapStudioGameRow(row);
                if (mapped.studioUid === targetUid) rows.push(mapped);
            }
            rows.sort((a, b) => a.gameTitle.localeCompare(b.gameTitle));
            setLinkedGames(rows);
        };

        readGames();
        db.developerStudioGame.onInsert(readGames);
        db.developerStudioGame.onUpdate(readGames);
        db.developerStudioGame.onDelete(readGames);

        try {
            subHandle = connection
                .subscriptionBuilder()
                .onApplied(() => {
                    if (!disposed) readGames();
                })
                .subscribe([tables.developerStudioGame.where((r) => r.studioUid.eq(targetUid))]);
        } catch {
            /* ignore */
        }

        return () => {
            disposed = true;
            try {
                subHandle?.unsubscribe?.();
            } catch {
                /* ignore */
            }
            try {
                db.developerStudioGame?.removeOnInsert(readGames);
                db.developerStudioGame?.removeOnUpdate(readGames);
                db.developerStudioGame?.removeOnDelete(readGames);
            } catch {
                /* ignore */
            }
        };
    }, [connection, isConnected, studio?.uid]);

    return { studio, linkedGames, isLoaded };
}
