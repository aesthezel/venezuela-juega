import { useCallback, useEffect, useMemo, useState } from 'preact/hooks';
import { Identity } from 'spacetimedb';
import { useSpacetimeDB } from '@/spacetimedb/connection';
import type { SubscriptionHandle } from '@/spacetimedb/module_bindings';
import type { PublicProfileView } from '@/features/blog/types';
import { microsToMs, parseMetadataJson, parseSocialsJson } from '@/features/blog/types';
import { mapSpacetimeJamRow, sortJamEvents } from '../jamMapper';
import type { JamMutationInput, JamOrganizerView } from '../jamTemplates';
import { JAM_PERMISSIONS, type JamEvent } from '../types';

type TablesModule = typeof import('@/spacetimedb/module_bindings').tables;

const HEX_IDENTITY_RE = /^[0-9a-f]{64}$/i;

function getIdentityHex(val: unknown): string {
    if (!val) return '';
    if (typeof val === 'string') return val;
    if (typeof (val as { toHexString?: () => string }).toHexString === 'function') {
        return (val as { toHexString: () => string }).toHexString();
    }
    return String(val);
}

/**
 * Construye las consultas Nivel 3 (bajo demanda) del Estudio de Game Jams.
 * Solo incluye `admin_jam_events` / `admin_jam_organizers` cuando el usuario tiene rol/permiso administrativo.
 */
export function buildJamWorkspaceSubscriptionQueries(
    tables: TablesModule,
    options?: { includeAdmin?: boolean }
) {
    return [
        tables.myJamEvents,
        tables.myJamOrganizerMemberships,
        ...(options?.includeAdmin ? [tables.adminJamEvents, tables.adminJamOrganizers] : []),
    ];
}

/**
 * Enriquecimiento Etapa 2 (Regla 8): consulta `user_public_profile` únicamente por PK
 * para los `owner_id` y co-organizadores presentes en las jams visibles.
 */
export function buildJamProfileEnrichmentQueries(
    tables: TablesModule,
    identityHexes: Iterable<string>
) {
    const uniqueSorted = Array.from(
        new Set(
            Array.from(identityHexes, (hex) => hex.trim().toLowerCase()).filter((hex) =>
                HEX_IDENTITY_RE.test(hex)
            )
        )
    ).sort();

    return uniqueSorted.map((hex) =>
        tables.userPublicProfile.where((row) => row.id.eq(Identity.fromString(hex)))
    );
}

function mapOrganizerRow(row: Record<string, unknown>): JamOrganizerView {
    const rawJamId = row.jamId ?? row.jam_id ?? 0n;
    const jamIdBigInt = typeof rawJamId === 'bigint' ? rawJamId : BigInt(String(rawJamId));
    const roleRaw = String(row.role ?? 'co_organizer').toLowerCase();
    const rawCreatedAt = row.createdAt ?? row.created_at;
    const createdAtValue: bigint | number =
        rawCreatedAt && typeof rawCreatedAt === 'object' && 'microsSinceUnixEpoch' in rawCreatedAt
            ? Number((rawCreatedAt as { microsSinceUnixEpoch: bigint }).microsSinceUnixEpoch)
            : ((rawCreatedAt as bigint | number | undefined) ?? 0);
    return {
        id: String(row.id ?? ''),
        jamId: jamIdBigInt.toString(),
        jamIdBigInt,
        userId: getIdentityHex(row.userId ?? row.user_id),
        role: roleRaw === 'editor' ? 'editor' : 'co_organizer',
        addedBy: getIdentityHex(row.addedBy ?? row.added_by),
        createdAtMs: microsToMs(createdAtValue),
    };
}

function mapPublicProfile(row: Record<string, unknown>): PublicProfileView {
    return {
        id: getIdentityHex(row.id),
        handle: String(row.handle ?? ''),
        displayName: String(row.displayName ?? row.display_name ?? ''),
        avatarUrl: String(row.avatarUrl ?? row.avatar_url ?? ''),
        bio: String(row.bio ?? ''),
        roleLabel: String(row.roleLabel ?? row.role_label ?? ''),
        socials: parseSocialsJson(String(row.socialsJson ?? row.socials_json ?? '[]')),
        metadata: parseMetadataJson(String(row.metadataJson ?? row.metadata_json ?? '{}')),
        createdAt: microsToMs((row.createdAt ?? row.created_at) as bigint | number | undefined),
        updatedAt: microsToMs((row.updatedAt ?? row.updated_at) as bigint | number | undefined),
    };
}

/**
 * Hook Nivel 3 (bajo demanda) para `JamStudioPage` y `JamEditorPage`.
 * Mantiene el estado ante reconexiones transitorias (*Stale-While-Reconnecting*).
 */
export function useJamWorkspace() {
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
            Boolean(
                myPermissions?.has(JAM_PERMISSIONS.JAM_MODERATE_PAGES) ||
                    myPermissions?.has(JAM_PERMISSIONS.JAM_EDIT_ANY_PAGE) ||
                    myRoles?.has('superadmin')
            ),
        [isAuthenticated, myPermissions, myRoles]
    );

    const canCreateJam = useMemo(
        () =>
            isAuthenticated &&
            Boolean(canModerate || myPermissions?.has(JAM_PERMISSIONS.JAM_CREATE_PAGE)),
        [isAuthenticated, canModerate, myPermissions]
    );

    const canManageOrganizersGlobal = useMemo(
        () =>
            isAuthenticated &&
            Boolean(
                myPermissions?.has(JAM_PERMISSIONS.JAM_MANAGE_ORGANIZERS) ||
                    myPermissions?.has(JAM_PERMISSIONS.JAM_MODERATE_PAGES) ||
                    myRoles?.has('superadmin')
            ),
        [isAuthenticated, myPermissions, myRoles]
    );

    const includeAdmin = useMemo(
        () =>
            isAuthenticated &&
            Boolean(
                canModerate ||
                    canManageOrganizersGlobal ||
                    myPermissions?.has(JAM_PERMISSIONS.JAM_DELETE_ANY_PAGE)
            ),
        [isAuthenticated, canModerate, canManageOrganizersGlobal, myPermissions]
    );

    const [myJams, setMyJams] = useState<JamEvent[]>([]);
    const [allManagedJams, setAllManagedJams] = useState<JamEvent[]>([]);
    const [organizersByJamId, setOrganizersByJamId] = useState<
        Record<string, JamOrganizerView[]>
    >({});
    const [profilesById, setProfilesById] = useState<Record<string, PublicProfileView>>({});
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Suscripción principal a vistas de trabajo editorial
    useEffect(() => {
        if (!isAuthenticated) {
            setMyJams([]);
            setAllManagedJams([]);
            setOrganizersByJamId({});
            setIsLoading(false);
            setError(null);
            return;
        }

        if (!connection || !isConnected) {
            return;
        }

        let cancelled = false;
        let subHandle: SubscriptionHandle | null = null;
        let rafId: number | null = null;
        let detachListeners: (() => void) | null = null;

        const readFromDb = () => {
            const db = connection.db as Record<string, any> | undefined;
            if (!db) return;

            const mineById = new Map<string, JamEvent>();
            if (db.myJamEvents) {
                for (const row of db.myJamEvents.iter()) {
                    const mapped = mapSpacetimeJamRow(row as Record<string, unknown>, {
                        hasFullContent: true,
                        isDraftSource: true,
                    });
                    if (mapped.id) mineById.set(mapped.id, mapped);
                }
            }

            const managedById = new Map<string, JamEvent>(mineById);
            if (includeAdmin && db.adminJamEvents) {
                for (const row of db.adminJamEvents.iter()) {
                    const mapped = mapSpacetimeJamRow(row as Record<string, unknown>, {
                        hasFullContent: true,
                        isDraftSource: true,
                    });
                    if (mapped.id && !managedById.has(mapped.id)) {
                        managedById.set(mapped.id, mapped);
                    }
                }
            }

            const orgsByKey = new Map<string, JamOrganizerView>();
            if (db.myJamOrganizerMemberships) {
                for (const row of db.myJamOrganizerMemberships.iter()) {
                    const mapped = mapOrganizerRow(row as Record<string, unknown>);
                    orgsByKey.set(`${mapped.jamId}:${mapped.userId}`, mapped);
                }
            }
            if (includeAdmin && db.adminJamOrganizers) {
                for (const row of db.adminJamOrganizers.iter()) {
                    const mapped = mapOrganizerRow(row as Record<string, unknown>);
                    orgsByKey.set(`${mapped.jamId}:${mapped.userId}`, mapped);
                }
            }

            const groupedOrgs: Record<string, JamOrganizerView[]> = {};
            for (const org of orgsByKey.values()) {
                if (!groupedOrgs[org.jamId]) groupedOrgs[org.jamId] = [];
                groupedOrgs[org.jamId].push(org);
            }
            for (const list of Object.values(groupedOrgs)) {
                list.sort((a, b) => a.role.localeCompare(b.role) || a.createdAtMs - b.createdAtMs);
            }

            setMyJams(sortJamEvents(Array.from(mineById.values())));
            setAllManagedJams(sortJamEvents(Array.from(managedById.values())));
            setOrganizersByJamId(groupedOrgs);
            setIsLoading(false);
            setError(null);
        };

        const scheduleRead = () => {
            if (cancelled) return;
            if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
                if (rafId === null) {
                    rafId = window.requestAnimationFrame(() => {
                        rafId = null;
                        if (!cancelled) readFromDb();
                    });
                }
            } else {
                readFromDb();
            }
        };

        void (async () => {
            let tablesMod: TablesModule;
            try {
                const bindings = await import('@/spacetimedb/module_bindings');
                tablesMod = bindings.tables;
            } catch (err) {
                if (!cancelled) {
                    setError(err instanceof Error ? err.message : 'No se pudo cargar SpacetimeDB.');
                    setIsLoading(false);
                }
                return;
            }

            if (cancelled) return;

            const queries = buildJamWorkspaceSubscriptionQueries(tablesMod, { includeAdmin });
            const db = connection.db as Record<string, any> | undefined;
            const tracked = [
                db?.myJamEvents,
                db?.myJamOrganizerMemberships,
                includeAdmin ? db?.adminJamEvents : null,
                includeAdmin ? db?.adminJamOrganizers : null,
            ].filter(Boolean);

            for (const tbl of tracked) {
                tbl.onInsert(scheduleRead);
                tbl.onUpdate(scheduleRead);
                tbl.onDelete(scheduleRead);
            }
            detachListeners = () => {
                for (const tbl of tracked) {
                    try {
                        tbl.removeOnInsert(scheduleRead);
                        tbl.removeOnUpdate(scheduleRead);
                        tbl.removeOnDelete(scheduleRead);
                    } catch {
                        /* ignore cleanup on closed connection */
                    }
                }
            };

            try {
                subHandle = connection
                    .subscriptionBuilder()
                    .onApplied(() => {
                        if (!cancelled) readFromDb();
                    })
                    .onError((ctx) => {
                        if (cancelled) return;
                        const ev = ctx.event;
                        setError(
                            ev instanceof Error
                                ? ev.message
                                : 'No se pudieron sincronizar tus Game Jams desde SpacetimeDB.'
                        );
                        setIsLoading(false);
                    })
                    .subscribe(queries);
            } catch (err) {
                if (!cancelled) {
                    setError(err instanceof Error ? err.message : 'Error al suscribir Game Jams.');
                    setIsLoading(false);
                }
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
                    /* ignore */
                }
            }
        };
    }, [connection, isConnected, isAuthenticated, includeAdmin]);

    // Etapa 2: enriquecimiento puntual de perfiles para owners y co-organizadores
    const profileIdsKey = useMemo(() => {
        const ids = new Set<string>();
        for (const jam of allManagedJams) {
            if (jam.ownerId) ids.add(jam.ownerId.toLowerCase());
        }
        for (const list of Object.values(organizersByJamId)) {
            for (const org of list) {
                if (org.userId) ids.add(org.userId.toLowerCase());
            }
        }
        return Array.from(ids).sort().join('\0');
    }, [allManagedJams, organizersByJamId]);

    useEffect(() => {
        if (!connection || !isConnected || !profileIdsKey) return;
        const hexList = profileIdsKey.split('\0').filter(Boolean);
        if (hexList.length === 0) return;

        let cancelled = false;
        let subHandle: SubscriptionHandle | null = null;

        const syncProfiles = () => {
            const db = connection.db as Record<string, any> | undefined;
            const table = db?.userPublicProfile;
            if (!table) return;
            const next: Record<string, PublicProfileView> = {};
            for (const row of table.iter()) {
                const mapped = mapPublicProfile(row as Record<string, unknown>);
                if (mapped.id) next[mapped.id.toLowerCase()] = mapped;
            }
            setProfilesById((prev) => ({ ...prev, ...next }));
        };

        void (async () => {
            let tablesMod: TablesModule;
            try {
                const bindings = await import('@/spacetimedb/module_bindings');
                tablesMod = bindings.tables;
            } catch {
                return;
            }
            if (cancelled) return;
            const queries = buildJamProfileEnrichmentQueries(tablesMod, hexList);
            if (queries.length === 0) return;

            const profileTable = (connection.db as Record<string, any> | undefined)?.userPublicProfile;
            profileTable?.onInsert(syncProfiles);
            profileTable?.onUpdate(syncProfiles);

            try {
                subHandle = connection
                    .subscriptionBuilder()
                    .onApplied(() => {
                        if (!cancelled) syncProfiles();
                    })
                    .subscribe(queries);
            } catch {
                /* ignore non-critical profile enrichment error */
            }
        })();

        return () => {
            cancelled = true;
            const profileTable = (connection.db as Record<string, any> | undefined)?.userPublicProfile;
            try {
                profileTable?.removeOnInsert(syncProfiles);
                profileTable?.removeOnUpdate(syncProfiles);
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
    }, [connection, isConnected, profileIdsKey]);

    const isOwnerOfJam = useCallback(
        (jam: JamEvent): boolean =>
            Boolean(identity && jam.ownerId && identity.toLowerCase() === jam.ownerId.toLowerCase()),
        [identity]
    );

    const canEditJam = useCallback(
        (jam: JamEvent): boolean => {
            if (!isAuthenticated) return false;
            if (canModerate) return true;
            if (isOwnerOfJam(jam)) return true;
            if (!jam.id || !identity) return false;
            const members = organizersByJamId[jam.id] ?? [];
            return members.some((m) => m.userId.toLowerCase() === identity.toLowerCase());
        },
        [isAuthenticated, canModerate, isOwnerOfJam, identity, organizersByJamId]
    );

    const canManageOrganizersForJam = useCallback(
        (jam: JamEvent): boolean =>
            isAuthenticated && (isOwnerOfJam(jam) || canManageOrganizersGlobal),
        [isAuthenticated, isOwnerOfJam, canManageOrganizersGlobal]
    );

    const requireConn = useCallback(() => {
        if (!connection || !isConnected) {
            throw new Error('No hay conexión activa con SpacetimeDB. Espera unos segundos e intenta de nuevo.');
        }
        return connection;
    }, [connection, isConnected]);

    const createJam = useCallback(
        async (input: JamMutationInput) => {
            const conn = requireConn();
            await conn.reducers.createJamEvent(input);
        },
        [requireConn]
    );

    const updateJam = useCallback(
        async (jamId: bigint, input: JamMutationInput) => {
            const conn = requireConn();
            await conn.reducers.updateJamEvent({ jamId, ...input });
        },
        [requireConn]
    );

    const submitForReview = useCallback(
        async (jamId: bigint, changeSummary: string) => {
            const conn = requireConn();
            await conn.reducers.submitJamForReview({ jamId, changeSummary });
        },
        [requireConn]
    );

    const withdrawSubmission = useCallback(
        async (jamId: bigint) => {
            const conn = requireConn();
            await conn.reducers.withdrawJamSubmission({ jamId });
        },
        [requireConn]
    );

    const discardWorkingChanges = useCallback(
        async (jamId: bigint) => {
            const conn = requireConn();
            await conn.reducers.discardJamWorkingChanges({ jamId });
        },
        [requireConn]
    );

    const deleteOwnDraft = useCallback(
        async (jamId: bigint) => {
            const conn = requireConn();
            await conn.reducers.deleteOwnDraftJam({ jamId });
        },
        [requireConn]
    );

    const addOrganizer = useCallback(
        async (jamId: bigint, userIdHex: string, role: 'co_organizer' | 'editor') => {
            const conn = requireConn();
            const cleanHex = userIdHex.trim();
            if (!HEX_IDENTITY_RE.test(cleanHex)) {
                throw new Error('El Identity hex debe tener exactamente 64 caracteres hexadecimales.');
            }
            await conn.reducers.addJamOrganizer({
                jamId,
                userId: Identity.fromString(cleanHex),
                role,
            });
        },
        [requireConn]
    );

    const removeOrganizer = useCallback(
        async (jamId: bigint, userIdHex: string) => {
            const conn = requireConn();
            const cleanHex = userIdHex.trim();
            if (!HEX_IDENTITY_RE.test(cleanHex)) {
                throw new Error('Identity hex inválido.');
            }
            await conn.reducers.removeJamOrganizer({
                jamId,
                userId: Identity.fromString(cleanHex),
            });
        },
        [requireConn]
    );

    return {
        identity,
        isAuthenticated,
        isConnected,
        isLoading,
        error,
        canCreateJam,
        canModerate,
        canManageOrganizersGlobal,
        includeAdmin,
        myJams,
        allManagedJams,
        organizersByJamId,
        profilesById,
        isOwnerOfJam,
        canEditJam,
        canManageOrganizersForJam,
        createJam,
        updateJam,
        submitForReview,
        withdrawSubmission,
        discardWorkingChanges,
        deleteOwnDraft,
        addOrganizer,
        removeOrganizer,
    };
}
