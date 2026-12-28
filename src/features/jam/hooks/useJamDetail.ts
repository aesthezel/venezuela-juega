import { useEffect, useMemo, useState } from 'preact/hooks';
import { useSpacetimeDB } from '@/spacetimedb/connection';
import { MODULE_NAME } from '@/spacetimedb/config';
import type { SubscriptionHandle } from '@/spacetimedb/module_bindings';
import { getJamBySlug, loadJamFullContent } from '../registry';
import { mapSpacetimeJamRow, resolveJamBySlugAndEdition } from '../jamMapper';
import { readCachedJamSummaries } from '../jamSummariesCache';
import { JAM_PERMISSIONS, type JamEvent } from '../types';

type TablesModule = typeof import('@/spacetimedb/module_bindings').tables;

export interface JamDetailQueryOptions {
    slug: string;
    edition?: string;
    includeMyDrafts?: boolean;
    includeAdminDrafts?: boolean;
}

/**
 * Construye las consultas puntuales (Nivel 3 — bajo demanda) para una página de detalle de jam.
 * - Si viene `edition`, filtra por índice único `slug_edition_key`.
 * - Si no viene `edition`, filtra por índice `slug`.
 * - Añade `my_jam_events` / `admin_jam_events` solo cuando el usuario puede ver borradores.
 */
export function buildJamDetailSubscriptionQueries(
    tables: TablesModule,
    options: JamDetailQueryOptions
) {
    const cleanSlug = options.slug.trim().toLowerCase();
    const cleanEdition = options.edition?.trim().toLowerCase();
    if (!cleanSlug) return [];

    const queries = [];
    if (cleanEdition) {
        const key = `${cleanSlug}::${cleanEdition}`;
        queries.push(
            tables.jamEventPublished.where((row) => row.slugEditionKey.eq(key))
        );
    } else {
        queries.push(
            tables.jamEventPublished.where((row) => row.slug.eq(cleanSlug))
        );
    }

    if (options.includeMyDrafts) {
        queries.push(tables.myJamEvents);
    }
    if (options.includeAdminDrafts) {
        queries.push(tables.adminJamEvents);
    }

    return queries;
}

export interface UseJamDetailOptions {
    previewDraft?: boolean;
}

export interface UseJamDetailResult {
    jam: JamEvent | undefined;
    isLoading: boolean;
    isPreviewingDraft: boolean;
    canEditThisJam: boolean;
    source: 'spacetimedb' | 'fallback' | 'cache' | null;
}

function getInitialSeed(slug?: string, edition?: string): {
    jam: JamEvent | undefined;
    source: UseJamDetailResult['source'];
} {
    if (!slug) return { jam: undefined, source: null };
    const cached = readCachedJamSummaries(MODULE_NAME);
    if (cached) {
        const found = resolveJamBySlugAndEdition(cached, slug, edition);
        if (found) return { jam: found, source: 'cache' };
    }
    const base = getJamBySlug(slug, edition);
    if (base) return { jam: base, source: 'fallback' };
    return { jam: undefined, source: null };
}

/**
 * Hook bajo demanda (Nivel 3) para `JamDetailPage`.
 * Suscribe solo la jam solicitada por `slug`/`slug_edition_key` desde `jam_event_published`
 * (y vistas de trabajo editorial si el usuario es organizador/moderador).
 */
export function useJamDetail(
    slug?: string,
    edition?: string,
    options?: UseJamDetailOptions
): UseJamDetailResult {
    const previewDraft = Boolean(options?.previewDraft);
    const {
        connection,
        isConnected,
        isAuthenticated,
        identity,
        myPermissions,
        myRoles,
    } = useSpacetimeDB();

    const canModerate = useMemo(
        () =>
            isAuthenticated &&
            (myPermissions.has(JAM_PERMISSIONS.JAM_MODERATE_PAGES) ||
                myPermissions.has(JAM_PERMISSIONS.JAM_EDIT_ANY_PAGE) ||
                myRoles.has('superadmin')),
        [isAuthenticated, myPermissions, myRoles]
    );

    const canUseStudio = useMemo(
        () =>
            isAuthenticated &&
            (canModerate || myPermissions.has(JAM_PERMISSIONS.JAM_CREATE_PAGE)),
        [isAuthenticated, canModerate, myPermissions]
    );

    const cleanSlug = (slug || '').trim().toLowerCase();
    const cleanEdition = edition?.trim().toLowerCase();

    const [jam, setJam] = useState<JamEvent | undefined>(
        () => getInitialSeed(cleanSlug, cleanEdition).jam
    );
    const [source, setSource] = useState<UseJamDetailResult['source']>(
        () => getInitialSeed(cleanSlug, cleanEdition).source
    );
    const [isPreviewingDraft, setIsPreviewingDraft] = useState(false);
    const [isInMyJams, setIsInMyJams] = useState(false);
    const [isLoading, setIsLoading] = useState(Boolean(cleanSlug));

    // Seed instantáneo al cambiar ruta (`slug`/`edition`)
    useEffect(() => {
        if (!cleanSlug) {
            setJam(undefined);
            setSource(null);
            setIsPreviewingDraft(false);
            setIsLoading(false);
            return;
        }
        const seed = getInitialSeed(cleanSlug, cleanEdition);
        setJam(seed.jam);
        setSource(seed.source);
        setIsPreviewingDraft(false);
        setIsInMyJams(false);
        setIsLoading(true);
    }, [cleanSlug, cleanEdition]);

    useEffect(() => {
        if (!cleanSlug) return;

        let cancelled = false;

        const runStaticFallback = async () => {
            try {
                const full = await loadJamFullContent(cleanSlug, cleanEdition);
                if (cancelled) return;
                if (full) {
                    setJam(full);
                    setSource('fallback');
                    setIsPreviewingDraft(false);
                }
            } finally {
                if (!cancelled) setIsLoading(false);
            }
        };

        // Sin conexión activa: usar fallback estático mientras conecta (sin borrar estado previo si reconecta)
        if (!connection || !isConnected) {
            void runStaticFallback();
            return () => {
                cancelled = true;
            };
        }

        let subHandle: SubscriptionHandle | null = null;
        let rafId: number | null = null;
        let detachListeners: (() => void) | null = null;

        const selectFromDb = (allowEmptyFallback: boolean) => {
            const db = connection.db as Record<string, any> | undefined;
            if (!db) return;

            const publishedRows: JamEvent[] = [];
            if (db.jamEventPublished) {
                for (const row of db.jamEventPublished.iter()) {
                    publishedRows.push(
                        mapSpacetimeJamRow(row as Record<string, unknown>, {
                            hasFullContent: true,
                            isDraftSource: false,
                        })
                    );
                }
            }

            const draftRows: JamEvent[] = [];
            if (canUseStudio && db.myJamEvents) {
                for (const row of db.myJamEvents.iter()) {
                    draftRows.push(
                        mapSpacetimeJamRow(row as Record<string, unknown>, {
                            hasFullContent: true,
                            isDraftSource: true,
                        })
                    );
                }
            }
            if (canModerate && db.adminJamEvents) {
                const seen = new Set(draftRows.map((r) => r.id ?? r.slugEditionKey));
                for (const row of db.adminJamEvents.iter()) {
                    const mapped = mapSpacetimeJamRow(row as Record<string, unknown>, {
                        hasFullContent: true,
                        isDraftSource: true,
                    });
                    const key = mapped.id ?? mapped.slugEditionKey;
                    if (!seen.has(key)) {
                        seen.add(key);
                        draftRows.push(mapped);
                    }
                }
            }

            const matchedPublished = resolveJamBySlugAndEdition(
                publishedRows,
                cleanSlug,
                cleanEdition
            );
            const matchedDraft = resolveJamBySlugAndEdition(
                draftRows,
                cleanSlug,
                cleanEdition
            );

            const matchedMyDraft = canUseStudio
                ? resolveJamBySlugAndEdition(
                      Array.from(db.myJamEvents ? db.myJamEvents.iter() : []).map((row: any) =>
                          mapSpacetimeJamRow(row as Record<string, unknown>, {
                              hasFullContent: true,
                              isDraftSource: true,
                          })
                      ),
                      cleanSlug,
                      cleanEdition
                  )
                : undefined;

            setIsInMyJams(Boolean(matchedMyDraft));

            if (previewDraft && matchedDraft) {
                setJam(matchedDraft);
                setSource('spacetimedb');
                setIsPreviewingDraft(true);
                setIsLoading(false);
                return;
            }

            if (matchedPublished) {
                setJam(matchedPublished);
                setSource('spacetimedb');
                setIsPreviewingDraft(false);
                setIsLoading(false);
                return;
            }

            if (matchedDraft) {
                setJam(matchedDraft);
                setSource('spacetimedb');
                setIsPreviewingDraft(true);
                setIsLoading(false);
                return;
            }

            if (allowEmptyFallback) {
                // Solo recurrir al fallback markdown si SpacetimeDB aún no tiene ninguna jam sembrada,
                // evitando enmascarar un 404 real una vez el backend está poblado.
                const totalSummaries = db.publicJamEventSummaries
                    ? Number(db.publicJamEventSummaries.count?.() ?? 0)
                    : 0;
                if (totalSummaries === 0) {
                    void runStaticFallback();
                } else {
                    setJam(undefined);
                    setSource('spacetimedb');
                    setIsPreviewingDraft(false);
                    setIsLoading(false);
                }
            }
        };

        const scheduleSelect = () => {
            if (cancelled) return;
            if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
                if (rafId === null) {
                    rafId = window.requestAnimationFrame(() => {
                        rafId = null;
                        if (!cancelled) selectFromDb(false);
                    });
                }
            } else {
                selectFromDb(false);
            }
        };

        void (async () => {
            let tablesMod: TablesModule;
            try {
                const bindings = await import('@/spacetimedb/module_bindings');
                tablesMod = bindings.tables;
            } catch {
                if (!cancelled) void runStaticFallback();
                return;
            }

            if (cancelled) return;

            const queries = buildJamDetailSubscriptionQueries(tablesMod, {
                slug: cleanSlug,
                edition: cleanEdition,
                includeMyDrafts: canUseStudio,
                includeAdminDrafts: canModerate,
            });
            if (queries.length === 0) {
                setIsLoading(false);
                return;
            }

            const db = connection.db as Record<string, any> | undefined;
            const trackedTables = [
                db?.jamEventPublished,
                canUseStudio ? db?.myJamEvents : null,
                canModerate ? db?.adminJamEvents : null,
            ].filter(Boolean);

            for (const tbl of trackedTables) {
                tbl.onInsert(scheduleSelect);
                tbl.onUpdate(scheduleSelect);
                tbl.onDelete(scheduleSelect);
            }
            detachListeners = () => {
                for (const tbl of trackedTables) {
                    try {
                        tbl.removeOnInsert(scheduleSelect);
                        tbl.removeOnUpdate(scheduleSelect);
                        tbl.removeOnDelete(scheduleSelect);
                    } catch {
                        /* ignore cleanup on closed connection */
                    }
                }
            };

            try {
                subHandle = connection
                    .subscriptionBuilder()
                    .onApplied(() => {
                        if (cancelled) return;
                        selectFromDb(true);
                    })
                    .onError(() => {
                        if (cancelled) return;
                        void runStaticFallback();
                    })
                    .subscribe(queries);
            } catch {
                if (!cancelled) void runStaticFallback();
            }
        })();

        return () => {
            cancelled = true;
            if (
                rafId !== null &&
                typeof window !== 'undefined' &&
                typeof window.cancelAnimationFrame === 'function'
            ) {
                window.cancelAnimationFrame(rafId);
                rafId = null;
            }
            detachListeners?.();
            if (subHandle && !subHandle.isEnded()) {
                try {
                    subHandle.unsubscribe();
                } catch {
                    /* ignore if socket already closed */
                }
            }
        };
    }, [connection, isConnected, cleanSlug, cleanEdition, previewDraft, canUseStudio, canModerate]);

    const canEditThisJam = useMemo(
        () =>
            Boolean(
                isAuthenticated &&
                    jam &&
                    (canModerate ||
                        isInMyJams ||
                        (identity && jam.ownerId && identity.toLowerCase() === jam.ownerId.toLowerCase()))
            ),
        [isAuthenticated, jam, canModerate, isInMyJams, identity]
    );

    return {
        jam,
        isLoading,
        isPreviewingDraft,
        canEditThisJam,
        source,
    };
}
