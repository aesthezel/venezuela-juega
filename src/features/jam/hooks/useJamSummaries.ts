import { useEffect, useMemo, useState } from 'preact/hooks';
import { useSpacetimeDB } from '@/spacetimedb/connection';
import { MODULE_NAME } from '@/spacetimedb/config';
import * as jamRegistry from '../registry';
import {
    areJamListsEqual,
    mapSpacetimeJamRow,
    sortJamEvents,
} from '../jamMapper';
import {
    readCachedJamSummaries,
    setLatestLiveJamSummaries,
    writeCachedJamSummaries,
} from '../jamSummariesCache';
import type { JamEvent } from '../types';

export interface UseJamSummariesOptions {
    fallbackSource?: 'active' | 'all';
}

export interface UseJamSummariesResult {
    jams: JamEvent[];
    activeJams: JamEvent[];
    liveJams: JamEvent[];
    endedJams: JamEvent[];
    isLive: boolean;
}

const LIVE_STATUSES = new Set(['active', 'open', 'upcoming', 'voting']);

function readFallbackJams(fallbackSource: 'active' | 'all'): JamEvent[] {
    if (fallbackSource === 'all' && typeof jamRegistry.getAllJams === 'function') {
        return jamRegistry.getAllJams();
    }
    if (typeof jamRegistry.getActiveJams === 'function') {
        return jamRegistry.getActiveJams();
    }
    if (typeof jamRegistry.getAllJams === 'function') {
        return jamRegistry.getAllJams();
    }
    return [];
}

/**
 * Hook ligero de resúmenes públicos de Game Jams (sin `sections_json`).
 * - NO importa `module_bindings` para no inflar el bundle crítico (`Header`, `HomePage`, `ActiveJamsBanner`).
 * - Usa hidratación SWR (`localStorage`) + fallback al registry estático hasta recibir filas vivas de SpacetimeDB.
 * - Respeta Stale-While-Reconnecting: no limpia la lista ante desconexiones transitorias.
 */
export function useJamSummaries(options?: UseJamSummariesOptions): UseJamSummariesResult {
    const fallbackSource = options?.fallbackSource ?? 'active';
    const { connection, isConnected } = useSpacetimeDB();

    const [liveJamsState, setLiveJamsState] = useState<JamEvent[] | null>(() =>
        readCachedJamSummaries(MODULE_NAME)
    );
    const [isLive, setIsLive] = useState(false);

    useEffect(() => {
        if (!connection || !isConnected) {
            return;
        }

        const db = connection.db as Record<string, any> | undefined;
        const summariesTable = db?.publicJamEventSummaries;
        const publishedTable = db?.jamEventPublished;
        if (!summariesTable && !publishedTable) return;

        const readFromDb = () => {
            const byKey = new Map<string, JamEvent>();

            if (publishedTable) {
                for (const r of publishedTable.iter()) {
                    const mapped = mapSpacetimeJamRow(r as Record<string, unknown>, {
                        hasFullContent: false,
                    });
                    const key = mapped.slugEditionKey || `${mapped.slug}::${mapped.edition}`;
                    byKey.set(key, mapped);
                }
            }

            if (summariesTable) {
                for (const r of summariesTable.iter()) {
                    const mapped = mapSpacetimeJamRow(r as Record<string, unknown>, {
                        hasFullContent: false,
                    });
                    const key = mapped.slugEditionKey || `${mapped.slug}::${mapped.edition}`;
                    byKey.set(key, mapped);
                }
            }

            if (byKey.size === 0) return;

            const sorted = sortJamEvents(Array.from(byKey.values()));
            setLatestLiveJamSummaries(sorted);
            writeCachedJamSummaries(MODULE_NAME, sorted);
            setIsLive(true);
            setLiveJamsState((prev) => (prev && areJamListsEqual(prev, sorted) ? prev : sorted));
        };

        let disposed = false;
        let rafId: number | null = null;

        const scheduleRead = () => {
            if (disposed) return;
            if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
                if (rafId === null) {
                    rafId = window.requestAnimationFrame(() => {
                        rafId = null;
                        if (!disposed) readFromDb();
                    });
                }
            } else {
                readFromDb();
            }
        };

        readFromDb();

        if (summariesTable) {
            summariesTable.onInsert(scheduleRead);
            summariesTable.onUpdate(scheduleRead);
            summariesTable.onDelete(scheduleRead);
        }
        if (publishedTable) {
            publishedTable.onInsert(scheduleRead);
            publishedTable.onUpdate(scheduleRead);
            publishedTable.onDelete(scheduleRead);
        }

        return () => {
            disposed = true;
            if (
                rafId !== null &&
                typeof window !== 'undefined' &&
                typeof window.cancelAnimationFrame === 'function'
            ) {
                window.cancelAnimationFrame(rafId);
                rafId = null;
            }
            try {
                if (summariesTable) {
                    summariesTable.removeOnInsert(scheduleRead);
                    summariesTable.removeOnUpdate(scheduleRead);
                    summariesTable.removeOnDelete(scheduleRead);
                }
                if (publishedTable) {
                    publishedTable.removeOnInsert(scheduleRead);
                    publishedTable.removeOnUpdate(scheduleRead);
                    publishedTable.removeOnDelete(scheduleRead);
                }
            } catch {
                /* ignore cleanup on closed connection */
            }
        };
    }, [connection, isConnected]);

    const jams = liveJamsState ?? readFallbackJams(fallbackSource);

    const activeJams = useMemo(
        () => jams.filter((j) => j.status !== 'draft'),
        [jams]
    );
    const liveJams = useMemo(
        () => activeJams.filter((j) => LIVE_STATUSES.has(j.status)),
        [activeJams]
    );
    const endedJams = useMemo(
        () => activeJams.filter((j) => j.status === 'ended'),
        [activeJams]
    );

    return {
        jams,
        activeJams,
        liveJams,
        endedJams,
        isLive,
    };
}
