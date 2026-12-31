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

interface SharedJamState {
    liveJams: JamEvent[] | null;
    isLive: boolean;
}

const subscribers = new Set<(state: SharedJamState) => void>();
let sharedState: SharedJamState = { liveJams: null, isLive: false };
let attachedConnection: unknown = null;
let attachedSummariesTable: any = null;
let attachedPublishedTable: any = null;
let sharedRafId: number | null = null;
let sharedScheduleRead: (() => void) | null = null;

function notifySubscribers() {
    for (const listener of subscribers) {
        listener(sharedState);
    }
}

function detachSharedListeners() {
    if (
        sharedRafId !== null &&
        typeof window !== 'undefined' &&
        typeof window.cancelAnimationFrame === 'function'
    ) {
        window.cancelAnimationFrame(sharedRafId);
        sharedRafId = null;
    }
    if (sharedScheduleRead) {
        try {
            if (attachedSummariesTable) {
                attachedSummariesTable.removeOnInsert(sharedScheduleRead);
                attachedSummariesTable.removeOnUpdate(sharedScheduleRead);
                attachedSummariesTable.removeOnDelete(sharedScheduleRead);
            }
            if (attachedPublishedTable) {
                attachedPublishedTable.removeOnInsert(sharedScheduleRead);
                attachedPublishedTable.removeOnUpdate(sharedScheduleRead);
                attachedPublishedTable.removeOnDelete(sharedScheduleRead);
            }
        } catch {
            /* ignore cleanup on closed connection */
        }
    }
    attachedConnection = null;
    attachedSummariesTable = null;
    attachedPublishedTable = null;
    sharedScheduleRead = null;
}

function readSharedFromDb() {
    const byKey = new Map<string, JamEvent>();

    if (attachedPublishedTable) {
        for (const r of attachedPublishedTable.iter()) {
            const mapped = mapSpacetimeJamRow(r as Record<string, unknown>, {
                hasFullContent: false,
            });
            const key = mapped.slugEditionKey || `${mapped.slug}::${mapped.edition}`;
            byKey.set(key, mapped);
        }
    }

    if (attachedSummariesTable) {
        for (const r of attachedSummariesTable.iter()) {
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

    const unchanged =
        sharedState.isLive &&
        sharedState.liveJams !== null &&
        areJamListsEqual(sharedState.liveJams, sorted);

    if (!unchanged) {
        sharedState = {
            liveJams:
                sharedState.liveJams && areJamListsEqual(sharedState.liveJams, sorted)
                    ? sharedState.liveJams
                    : sorted,
            isLive: true,
        };
        notifySubscribers();
    }
}

function ensureSharedConnection(connection: unknown, isConnected: boolean) {
    if (!connection || !isConnected) {
        // Stale-While-Reconnecting: detach old listeners if connection dropped,
        // but preserve `sharedState.liveJams` while subscribers remain mounted.
        if (attachedConnection !== null) {
            detachSharedListeners();
        }
        return;
    }

    if (attachedConnection === connection) {
        return;
    }

    detachSharedListeners();

    const db = (connection as { db?: Record<string, any> }).db;
    const summariesTable = db?.publicJamEventSummaries;
    const publishedTable = db?.jamEventPublished;
    if (!summariesTable && !publishedTable) return;

    attachedConnection = connection;
    attachedSummariesTable = summariesTable ?? null;
    attachedPublishedTable = publishedTable ?? null;

    const scheduleRead = () => {
        if (subscribers.size === 0) return;
        if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
            if (sharedRafId === null) {
                sharedRafId = window.requestAnimationFrame(() => {
                    sharedRafId = null;
                    if (subscribers.size > 0) readSharedFromDb();
                });
            }
        } else {
            readSharedFromDb();
        }
    };
    sharedScheduleRead = scheduleRead;

    readSharedFromDb();

    if (attachedSummariesTable) {
        attachedSummariesTable.onInsert(scheduleRead);
        attachedSummariesTable.onUpdate(scheduleRead);
        attachedSummariesTable.onDelete(scheduleRead);
    }
    if (attachedPublishedTable) {
        attachedPublishedTable.onInsert(scheduleRead);
        attachedPublishedTable.onUpdate(scheduleRead);
        attachedPublishedTable.onDelete(scheduleRead);
    }
}

/**
 * Hook ligero de resúmenes públicos de Game Jams (sin `sections_json`).
 * - Comparte una única suscripción y cache reactiva a nivel de módulo entre `Header`,
 *   `ActiveJamsBanner`, `HomePage` y cualquier otro consumidor montado.
 * - NO importa `module_bindings` para no inflar el bundle crítico.
 * - Usa hidratación SWR (`localStorage`) + fallback al registry estático hasta recibir filas vivas de SpacetimeDB.
 * - Respeta Stale-While-Reconnecting: no limpia la lista ante desconexiones transitorias.
 */
export function useJamSummaries(options?: UseJamSummariesOptions): UseJamSummariesResult {
    const fallbackSource = options?.fallbackSource ?? 'active';
    const { connection, isConnected } = useSpacetimeDB();

    const [state, setState] = useState<SharedJamState>(() => {
        if (subscribers.size === 0 && !sharedState.isLive) {
            return {
                liveJams: readCachedJamSummaries(MODULE_NAME),
                isLive: false,
            };
        }
        return sharedState;
    });

    useEffect(() => {
        if (subscribers.size === 0) {
            sharedState = {
                liveJams: readCachedJamSummaries(MODULE_NAME),
                isLive: false,
            };
        }
        const listener = (next: SharedJamState) => {
            setState(next);
        };
        subscribers.add(listener);
        setState(sharedState);

        return () => {
            subscribers.delete(listener);
            if (subscribers.size === 0) {
                detachSharedListeners();
                sharedState = { liveJams: null, isLive: false };
            }
        };
    }, []);

    useEffect(() => {
        ensureSharedConnection(connection, isConnected);
    }, [connection, isConnected]);

    const jams = state.liveJams ?? readFallbackJams(fallbackSource);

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
        isLive: state.isLive,
    };
}
