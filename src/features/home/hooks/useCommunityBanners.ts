import { useEffect, useMemo, useState } from 'preact/hooks';
import { useSpacetimeDB } from '@/spacetimedb/connection';
import {
    HOME_PROMO_BANNERS_CONFIG_KEY,
    mapCommunityBannerRowToItem,
    resolveHomeCommunityBannersState,
    type HomePromoBannerItem,
    type HomePromoBannersConfig,
} from '../promoBannersConfig';

function readEnabledBannersFromDb(conn: unknown): HomePromoBannerItem[] {
    const db = (conn as { db?: { communityBanner?: { iter(): Iterable<Record<string, unknown>> } } } | null)?.db;
    if (!db?.communityBanner) return [];
    const rows: HomePromoBannerItem[] = [];
    for (const raw of db.communityBanner.iter()) {
        const mapped = mapCommunityBannerRowToItem(raw);
        if (mapped && mapped.enabled) {
            rows.push(mapped);
        }
    }
    rows.sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.id.localeCompare(b.id));
    return rows;
}

function areBannerListsEqual(
    a: readonly HomePromoBannerItem[],
    b: readonly HomePromoBannerItem[]
): boolean {
    if (a === b) return true;
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
        const x = a[i];
        const y = b[i];
        if (
            x.id !== y.id ||
            x.enabled !== y.enabled ||
            x.order !== y.order ||
            x.eyebrow !== y.eyebrow ||
            x.title !== y.title ||
            x.description !== y.description ||
            x.secondaryText !== y.secondaryText ||
            x.ctaLabel !== y.ctaLabel ||
            x.ctaUrl !== y.ctaUrl ||
            x.external !== y.external ||
            x.icon !== y.icon ||
            x.accentColor !== y.accentColor ||
            x.accentSecondary !== y.accentSecondary ||
            x.backgroundImage !== y.backgroundImage
        ) {
            return false;
        }
    }
    return true;
}

export function useCommunityBanners(): HomePromoBannersConfig {
    const { connection, isConnected, siteConfigMap } = useSpacetimeDB();

    const [tableState, setTableState] = useState<{
        items: HomePromoBannerItem[];
        synced: boolean;
    }>(() => {
        if (connection && isConnected && (connection as any)?.db?.communityBanner) {
            return {
                items: readEnabledBannersFromDb(connection),
                synced: true,
            };
        }
        return { items: [], synced: false };
    });

    useEffect(() => {
        // Stale-While-Reconnecting: nunca limpiar `tableState` durante reconexiones transitorias.
        if (!connection || !isConnected) {
            return;
        }
        const db = (connection as any)?.db;
        if (!db?.communityBanner) {
            return;
        }

        const syncFromDb = () => {
            const nextItems = readEnabledBannersFromDb(connection);
            setTableState((prev) => {
                if (prev.synced && areBannerListsEqual(prev.items, nextItems)) {
                    return prev;
                }
                return { items: nextItems, synced: true };
            });
        };

        let disposed = false;
        let rafId: number | null = null;

        const scheduleSync = () => {
            if (disposed) return;
            if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
                if (rafId === null) {
                    rafId = window.requestAnimationFrame(() => {
                        rafId = null;
                        if (!disposed) syncFromDb();
                    });
                }
            } else {
                syncFromDb();
            }
        };

        syncFromDb();

        db.communityBanner.onInsert(scheduleSync);
        db.communityBanner.onUpdate(scheduleSync);
        db.communityBanner.onDelete(scheduleSync);

        return () => {
            disposed = true;
            if (rafId !== null && typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') {
                window.cancelAnimationFrame(rafId);
                rafId = null;
            }
            try {
                db.communityBanner.removeOnInsert(scheduleSync);
                db.communityBanner.removeOnUpdate(scheduleSync);
                db.communityBanner.removeOnDelete(scheduleSync);
            } catch {
                /* ignore cleanup on closed connection */
            }
        };
    }, [connection, isConnected]);

    return useMemo(
        () =>
            resolveHomeCommunityBannersState({
                rawSettingsJson: siteConfigMap?.[HOME_PROMO_BANNERS_CONFIG_KEY],
                tableItems: tableState.items,
                hasTableSync: tableState.synced,
            }),
        [siteConfigMap, tableState]
    );
}
