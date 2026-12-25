import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Game, GameOrigin } from '@/types';
import { useSpacetimeDB } from '@/spacetimedb/connection';
import type { SubscriptionHandle } from '@/spacetimedb/module_bindings';
import {
    DEVELOPER_PERMISSIONS,
    microsToMs,
    type AssignedCatalogGameItem,
    type DeveloperAssignmentItem,
    type DeveloperCatalogRecord,
    type DeveloperClaimItem,
    type DeveloperEditRequestItem,
    type DeveloperGameAccess,
    type DeveloperProofLink,
    type DeveloperRoleInGame,
    type DeveloperSheetKind,
    type DeveloperStudioCreditRole,
    type DeveloperStudioGameItem,
    type DeveloperStudioItem,
    type DeveloperStudioKind,
    type DeveloperStudioMemberItem,
    type DeveloperStudioMemberRole,
    type DeveloperStudioSocialLink,
} from '../types';
import { parseDeveloperCatalogRecord, parseProofLinksJson } from '../catalogRecordMapper';

function idToHex(val: unknown): string {
    if (!val) return '';
    if (typeof val === 'string') return val;
    if (typeof (val as { toHexString?: () => string }).toHexString === 'function') {
        return (val as { toHexString: () => string }).toHexString();
    }
    return String(val);
}

function parseStringArray(raw: string | undefined): string[] {
    if (!raw || !raw.trim()) return [];
    try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
    } catch {
        return [];
    }
}

function parseStudioSocials(raw: string | undefined): DeveloperStudioSocialLink[] {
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

export function inferGameSheetKind(game: Game): DeveloperSheetKind {
    if (
        game.Jam_Org_UID ||
        game.Jam_Edition ||
        game.origin === GameOrigin.GAME_JAM ||
        game.origin === GameOrigin.GAME_JAM_PLUS_25_26
    ) {
        return 'jams';
    }
    return 'main';
}

function areByKeyEqual<T extends { updatedAtMs: number }>(
    a: readonly T[],
    b: readonly T[],
    keyFn: (item: T) => string
): boolean {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i += 1) {
        if (keyFn(a[i]) !== keyFn(b[i]) || a[i].updatedAtMs !== b[i].updatedAtMs) {
            return false;
        }
    }
    return true;
}

export interface EditableGameSummaryItem {
    key: string;
    gameUid: string;
    sheetKind: DeveloperSheetKind;
    gameSlug: string;
    gameTitle: string;
    source: 'assignment' | 'studio';
    roleLabel: string;
    studioName?: string;
    studioHandle?: string;
}

export const DEVELOPER_WORKSPACE_SUBSCRIPTION_SQL = [
    'SELECT * FROM my_developer_assignments',
    'SELECT * FROM my_developer_claims',
    'SELECT * FROM my_developer_edit_requests',
    'SELECT * FROM my_developer_studio_memberships',
    'SELECT * FROM my_developer_studios',
    'SELECT * FROM my_developer_studio_games',
] as const;

export interface UseDeveloperWorkspaceOptions {
    includeCatalogRecords?: boolean;
}

interface GenericTableHandle {
    iter(): Iterable<Record<string, unknown>>;
    onInsert(cb: () => void): void;
    onUpdate(cb: () => void): void;
    onDelete(cb: () => void): void;
    removeOnInsert(cb: () => void): void;
    removeOnUpdate(cb: () => void): void;
    removeOnDelete(cb: () => void): void;
}

export function useDeveloperWorkspace(options?: UseDeveloperWorkspaceOptions) {
    const includeCatalogRecords = Boolean(options?.includeCatalogRecords);
    const {
        connection,
        isConnected,
        isAuthenticated,
        myPermissions,
        myRoles,
        authUser,
    } = useSpacetimeDB();

    const [assignments, setAssignments] = useState<DeveloperAssignmentItem[]>([]);
    const [claims, setClaims] = useState<DeveloperClaimItem[]>([]);
    const [editRequests, setEditRequests] = useState<DeveloperEditRequestItem[]>([]);
    const [studioMemberships, setStudioMemberships] = useState<DeveloperStudioMemberItem[]>([]);
    const [studios, setStudios] = useState<DeveloperStudioItem[]>([]);
    const [studioGames, setStudioGames] = useState<DeveloperStudioGameItem[]>([]);
    const [assignedCatalogGames, setAssignedCatalogGames] = useState<AssignedCatalogGameItem[]>([]);
    const [catalogRecordsReady, setCatalogRecordsReady] = useState(false);
    const [claimedGameKeys, setClaimedGameKeys] = useState<string[]>([]);

    const lastSubRef = useRef<string | null>(null);
    const sessionKey = isAuthenticated ? (authUser?.sub ?? '__auth__') : null;

    const canEditAssignedGames = Boolean(
        myPermissions?.has?.(DEVELOPER_PERMISSIONS.EDIT_ASSIGNED_GAMES)
    );
    const hasDeveloperRole = Boolean(
        myRoles?.has?.('developer') ||
            authUser?.roles?.some?.((r) => r.trim().toLowerCase() === 'developer')
    );

    useEffect(() => {
        if (lastSubRef.current !== sessionKey) {
            lastSubRef.current = sessionKey;
            if (!sessionKey) {
                setAssignments([]);
                setClaims([]);
                setEditRequests([]);
                setStudioMemberships([]);
                setStudios([]);
                setStudioGames([]);
                setAssignedCatalogGames([]);
                setCatalogRecordsReady(false);
                setClaimedGameKeys([]);
            }
        }
    }, [sessionKey]);

    useEffect(() => {
        if (!isAuthenticated || !connection || !isConnected) {
            return;
        }

        const db = connection.db as unknown as {
            myDeveloperAssignments?: GenericTableHandle;
            myDeveloperClaims?: GenericTableHandle;
            myDeveloperEditRequests?: GenericTableHandle;
            myDeveloperStudioMemberships?: GenericTableHandle;
            myDeveloperStudios?: GenericTableHandle;
            myDeveloperStudioGames?: GenericTableHandle;
        };

        const readAssignments = () => {
            if (!db.myDeveloperAssignments) return;
            const next: DeveloperAssignmentItem[] = [];
            for (const row of db.myDeveloperAssignments.iter()) {
                const idBigInt = typeof row.id === 'bigint' ? row.id : BigInt(String(row.id ?? 0));
                next.push({
                    id: idBigInt.toString(),
                    idBigInt,
                    assignmentKey: String(row.assignmentKey ?? ''),
                    userId: idToHex(row.userId),
                    gameUid: String(row.gameUid ?? ''),
                    sheetKind: (String(row.sheetKind) === 'jams' ? 'jams' : 'main') as DeveloperSheetKind,
                    gameSlug: String(row.gameSlug ?? ''),
                    gameTitle: String(row.gameTitle ?? ''),
                    roleInGame: (String(row.roleInGame) === 'collaborator' ? 'collaborator' : 'owner') as DeveloperRoleInGame,
                    isActive: Boolean(row.isActive),
                    notes: String(row.notes ?? ''),
                    createdAtMs: microsToMs(row.createdAt),
                    updatedAtMs: microsToMs(row.updatedAt),
                });
            }
            next.sort((a, b) => a.gameTitle.localeCompare(b.gameTitle));
            setAssignments((prev) =>
                areByKeyEqual(prev, next, (r) => `${r.id}:${r.isActive}:${r.roleInGame}`) ? prev : next
            );
        };

        const readClaims = () => {
            if (!db.myDeveloperClaims) return;
            const next: DeveloperClaimItem[] = [];
            for (const row of db.myDeveloperClaims.iter()) {
                const idBigInt = typeof row.id === 'bigint' ? row.id : BigInt(String(row.id ?? 0));
                next.push({
                    id: idBigInt.toString(),
                    idBigInt,
                    requesterId: idToHex(row.requesterId),
                    requesterName: String(row.requesterName ?? ''),
                    requesterEmail: String(row.requesterEmail ?? ''),
                    gameUid: String(row.gameUid ?? ''),
                    sheetKind: (String(row.sheetKind) === 'jams' ? 'jams' : 'main') as DeveloperSheetKind,
                    gameSlug: String(row.gameSlug ?? ''),
                    gameTitle: String(row.gameTitle ?? ''),
                    claimedStudioName: String(row.claimedStudioName ?? ''),
                    claimedStudioUid: String(row.claimedStudioUid ?? ''),
                    linkedStudioUid: String(row.linkedStudioUid ?? ''),
                    claimRole: (String(row.claimRole) === 'collaborator' ? 'collaborator' : 'owner') as DeveloperRoleInGame,
                    proofLinks: parseProofLinksJson(String(row.proofLinksJson ?? '[]')),
                    message: String(row.message ?? ''),
                    status: String(row.status) as DeveloperClaimItem['status'],
                    reviewNotes: String(row.reviewNotes ?? ''),
                    assignedRoleGranted: Boolean(row.assignedRoleGranted),
                    createdAtMs: microsToMs(row.createdAt),
                    updatedAtMs: microsToMs(row.updatedAt),
                });
            }
            next.sort((a, b) => b.createdAtMs - a.createdAtMs);
            setClaims((prev) =>
                areByKeyEqual(prev, next, (r) => `${r.id}:${r.status}:${r.linkedStudioUid}`) ? prev : next
            );
        };

        const readEdits = () => {
            if (!db.myDeveloperEditRequests) return;
            const next: DeveloperEditRequestItem[] = [];
            for (const row of db.myDeveloperEditRequests.iter()) {
                const idBigInt = typeof row.id === 'bigint' ? row.id : BigInt(String(row.id ?? 0));
                const catalogGameIdBigInt =
                    typeof row.catalogGameId === 'bigint'
                        ? row.catalogGameId
                        : BigInt(String(row.catalogGameId ?? 0));
                next.push({
                    id: idBigInt.toString(),
                    idBigInt,
                    developerId: idToHex(row.developerId),
                    developerName: String(row.developerName ?? ''),
                    catalogGameId: catalogGameIdBigInt.toString(),
                    catalogGameIdBigInt,
                    gameUid: String(row.gameUid ?? ''),
                    sheetKind: (String(row.sheetKind) === 'jams' ? 'jams' : 'main') as DeveloperSheetKind,
                    gameSlug: String(row.gameSlug ?? ''),
                    gameTitle: String(row.gameTitle ?? ''),
                    baseRecord: parseDeveloperCatalogRecord(String(row.baseSnapshotJson ?? '{}')),
                    proposedRecord: parseDeveloperCatalogRecord(String(row.proposedRecordJson ?? '{}')),
                    changedFields: parseStringArray(String(row.changedFieldsJson ?? '[]')),
                    changeSummary: String(row.changeSummary ?? ''),
                    status: String(row.status) as DeveloperEditRequestItem['status'],
                    reviewNotes: String(row.reviewNotes ?? ''),
                    createdAtMs: microsToMs(row.createdAt),
                    updatedAtMs: microsToMs(row.updatedAt),
                });
            }
            next.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
            setEditRequests((prev) =>
                areByKeyEqual(prev, next, (r) => `${r.id}:${r.status}`) ? prev : next
            );
        };

        const readMemberships = () => {
            if (!db.myDeveloperStudioMemberships) return;
            const next: DeveloperStudioMemberItem[] = [];
            for (const row of db.myDeveloperStudioMemberships.iter()) {
                const idBigInt = typeof row.id === 'bigint' ? row.id : BigInt(String(row.id ?? 0));
                next.push({
                    id: idBigInt.toString(),
                    idBigInt,
                    membershipKey: String(row.membershipKey ?? ''),
                    studioUid: String(row.studioUid ?? ''),
                    userId: idToHex(row.userId),
                    memberRole: (String(row.memberRole) === 'member' ? 'member' : 'owner') as DeveloperStudioMemberRole,
                    isActive: Boolean(row.isActive),
                    notes: String(row.notes ?? ''),
                    createdAtMs: microsToMs(row.createdAt),
                    updatedAtMs: microsToMs(row.updatedAt),
                });
            }
            setStudioMemberships((prev) =>
                areByKeyEqual(prev, next, (r) => `${r.id}:${r.memberRole}:${r.isActive}`) ? prev : next
            );
        };

        const readStudios = () => {
            if (!db.myDeveloperStudios) return;
            const next: DeveloperStudioItem[] = [];
            for (const row of db.myDeveloperStudios.iter()) {
                const kindRaw = String(row.studioKind ?? 'studio');
                const studioKind: DeveloperStudioKind =
                    kindRaw === 'indie' || kindRaw === 'team' || kindRaw === 'collective'
                        ? kindRaw
                        : 'studio';
                next.push({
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
                    socials: parseStudioSocials(String(row.socialsJson ?? '[]')),
                    isVerified: Boolean(row.isVerified),
                    createdAtMs: microsToMs(row.createdAt),
                    updatedAtMs: microsToMs(row.updatedAt),
                });
            }
            next.sort((a, b) => a.name.localeCompare(b.name));
            setStudios((prev) =>
                areByKeyEqual(prev, next, (r) => `${r.uid}:${r.handle}:${r.isVerified}`) ? prev : next
            );
        };

        const readStudioGames = () => {
            if (!db.myDeveloperStudioGames) return;
            const next: DeveloperStudioGameItem[] = [];
            for (const row of db.myDeveloperStudioGames.iter()) {
                const idBigInt = typeof row.id === 'bigint' ? row.id : BigInt(String(row.id ?? 0));
                const roleRaw = String(row.creditRole ?? 'developer');
                const creditRole: DeveloperStudioCreditRole =
                    roleRaw === 'co_developer' || roleRaw === 'publisher' ? roleRaw : 'developer';
                next.push({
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
                });
            }
            next.sort((a, b) => a.gameTitle.localeCompare(b.gameTitle));
            setStudioGames((prev) =>
                areByKeyEqual(prev, next, (r) => `${r.id}:${r.studioUid}:${r.gameUid}`) ? prev : next
            );
        };

        let disposed = false;
        const rafs = new Map<string, number>();
        const readers: Array<{ key: string; handle?: GenericTableHandle; fn: () => void }> = [
            { key: 'assign', handle: db.myDeveloperAssignments, fn: readAssignments },
            { key: 'claim', handle: db.myDeveloperClaims, fn: readClaims },
            { key: 'edit', handle: db.myDeveloperEditRequests, fn: readEdits },
            { key: 'mem', handle: db.myDeveloperStudioMemberships, fn: readMemberships },
            { key: 'studio', handle: db.myDeveloperStudios, fn: readStudios },
            { key: 'sg', handle: db.myDeveloperStudioGames, fn: readStudioGames },
        ];

        const listeners = readers.map(({ key, handle, fn }) => {
            const cb = () => {
                if (disposed) return;
                if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
                    if (!rafs.has(key)) {
                        rafs.set(
                            key,
                            window.requestAnimationFrame(() => {
                                rafs.delete(key);
                                if (!disposed) fn();
                            })
                        );
                    }
                } else {
                    fn();
                }
            };
            fn();
            handle?.onInsert(cb);
            handle?.onUpdate(cb);
            handle?.onDelete(cb);
            return { handle, cb };
        });

        let subHandle: SubscriptionHandle | null = null;
        try {
            subHandle = connection
                .subscriptionBuilder()
                .onApplied(() => {
                    if (disposed) return;
                    for (const { fn } of readers) fn();
                })
                .onError(() => {
                    /* ignore transient subscription errors */
                })
                .subscribe([...DEVELOPER_WORKSPACE_SUBSCRIPTION_SQL]);
        } catch {
            /* ignore if connection closed before subscribing */
        }

        return () => {
            disposed = true;
            if (typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') {
                for (const id of rafs.values()) window.cancelAnimationFrame(id);
            }
            try {
                if (subHandle && !subHandle.isEnded()) {
                    subHandle.unsubscribe();
                }
            } catch {
                /* ignore if socket already closed */
            }
            for (const { handle, cb } of listeners) {
                try {
                    handle?.removeOnInsert(cb);
                    handle?.removeOnUpdate(cb);
                    handle?.removeOnDelete(cb);
                } catch {
                    /* ignore */
                }
            }
        };
    }, [connection, isConnected, isAuthenticated]);

    useEffect(() => {
        if (!isAuthenticated || !connection || !isConnected) {
            return;
        }

        const db = connection.db as unknown as {
            publicClaimedGames?: GenericTableHandle;
        };
        if (!db.publicClaimedGames) {
            return;
        }

        let disposed = false;
        let rafId: number | null = null;
        let subHandle: SubscriptionHandle | null = null;

        const readClaimedGames = () => {
            if (disposed || !db.publicClaimedGames) return;
            const keys = new Set<string>();
            for (const row of db.publicClaimedGames.iter()) {
                const uid = String(row.gameUid ?? '').trim().toLowerCase();
                const sheet = String(row.sheetKind ?? 'main').trim().toLowerCase() === 'jams' ? 'jams' : 'main';
                const slug = String(row.gameSlug ?? '').trim().toLowerCase();
                if (uid) keys.add(`uid:${uid}`);
                if (slug) keys.add(`slug:${sheet}:${slug}`);
            }
            const next = Array.from(keys).sort();
            setClaimedGameKeys((prev) => {
                if (prev.length === next.length && prev.every((v, i) => v === next[i])) {
                    return prev;
                }
                return next;
            });
        };

        const scheduleRead = () => {
            if (disposed) return;
            if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
                if (rafId === null) {
                    rafId = window.requestAnimationFrame(() => {
                        rafId = null;
                        readClaimedGames();
                    });
                }
            } else {
                readClaimedGames();
            }
        };

        readClaimedGames();
        db.publicClaimedGames.onInsert(scheduleRead);
        db.publicClaimedGames.onUpdate(scheduleRead);
        db.publicClaimedGames.onDelete(scheduleRead);

        try {
            subHandle = connection
                .subscriptionBuilder()
                .onApplied(() => {
                    if (!disposed) readClaimedGames();
                })
                .onError(() => {
                    /* ignore if view is not yet published on remote server */
                })
                .subscribe(['SELECT * FROM public_claimed_games']);
        } catch {
            /* ignore */
        }

        return () => {
            disposed = true;
            if (rafId !== null && typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') {
                window.cancelAnimationFrame(rafId);
            }
            try {
                subHandle?.unsubscribe?.();
            } catch {
                /* ignore */
            }
            try {
                db.publicClaimedGames?.removeOnInsert(scheduleRead);
                db.publicClaimedGames?.removeOnUpdate(scheduleRead);
                db.publicClaimedGames?.removeOnDelete(scheduleRead);
            } catch {
                /* ignore */
            }
        };
    }, [isAuthenticated, connection, isConnected]);

    useEffect(() => {
        if (!includeCatalogRecords || !isAuthenticated || !connection || !isConnected) {
            return;
        }
        if (!canEditAssignedGames && assignments.length === 0 && studioMemberships.length === 0) {
            setCatalogRecordsReady(true);
            return;
        }

        const db = connection.db as unknown as {
            myAssignedCatalogGames?: GenericTableHandle;
        };
        if (!db.myAssignedCatalogGames) {
            setCatalogRecordsReady(true);
            return;
        }

        let disposed = false;
        let rafId: number | null = null;
        let subHandle: SubscriptionHandle | null = null;

        const readCatalogRows = () => {
            if (disposed || !db.myAssignedCatalogGames) return;
            const next: AssignedCatalogGameItem[] = [];
            for (const row of db.myAssignedCatalogGames.iter()) {
                const idBigInt = typeof row.id === 'bigint' ? row.id : BigInt(String(row.id ?? 0));
                next.push({
                    id: idBigInt.toString(),
                    idBigInt,
                    sheetKind: (String(row.sheetKind) === 'jams' ? 'jams' : 'main') as DeveloperSheetKind,
                    sheetUid: String(row.sheetUid ?? ''),
                    slug: String(row.slug ?? ''),
                    title: String(row.title ?? ''),
                    syncState: String(row.syncState ?? 'synced'),
                    workingRecord: parseDeveloperCatalogRecord(String(row.workingCopyJson ?? '{}')),
                    updatedAtMs: microsToMs(row.updatedAt),
                });
            }
            setAssignedCatalogGames((prev) =>
                areByKeyEqual(prev, next, (r) => `${r.id}:${r.syncState}`) ? prev : next
            );
        };

        const scheduleCatalog = () => {
            if (disposed) return;
            if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
                if (rafId === null) {
                    rafId = window.requestAnimationFrame(() => {
                        rafId = null;
                        readCatalogRows();
                    });
                }
            } else {
                readCatalogRows();
            }
        };

        readCatalogRows();
        db.myAssignedCatalogGames.onInsert(scheduleCatalog);
        db.myAssignedCatalogGames.onUpdate(scheduleCatalog);
        db.myAssignedCatalogGames.onDelete(scheduleCatalog);

        try {
            subHandle = connection
                .subscriptionBuilder()
                .onApplied(() => {
                    if (disposed) return;
                    readCatalogRows();
                    setCatalogRecordsReady(true);
                })
                .onError(() => {
                    if (!disposed) setCatalogRecordsReady(true);
                })
                .subscribe(['SELECT * FROM my_assigned_catalog_games']);
        } catch {
            setCatalogRecordsReady(true);
        }

        return () => {
            disposed = true;
            if (rafId !== null && typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') {
                window.cancelAnimationFrame(rafId);
            }
            try {
                subHandle?.unsubscribe?.();
            } catch {
                /* ignore */
            }
            try {
                db.myAssignedCatalogGames?.removeOnInsert(scheduleCatalog);
                db.myAssignedCatalogGames?.removeOnUpdate(scheduleCatalog);
                db.myAssignedCatalogGames?.removeOnDelete(scheduleCatalog);
            } catch {
                /* ignore */
            }
        };
    }, [
        includeCatalogRecords,
        isAuthenticated,
        connection,
        isConnected,
        canEditAssignedGames,
        assignments.length,
        studioMemberships.length,
    ]);

    const studiosByUid = useMemo(() => {
        const map = new Map<string, DeveloperStudioItem>();
        for (const s of studios) map.set(s.uid, s);
        return map;
    }, [studios]);

    const membershipsByStudioUid = useMemo(() => {
        const map = new Map<string, DeveloperStudioMemberItem>();
        for (const m of studioMemberships) {
            if (m.isActive) map.set(m.studioUid, m);
        }
        return map;
    }, [studioMemberships]);

    const findAssignmentForGame = useCallback(
        (game: Game): DeveloperAssignmentItem | null => {
            const sheetKind = inferGameSheetKind(game);
            if (game.uid) {
                const byUid = assignments.find((a) => a.isActive && a.gameUid && a.gameUid === game.uid);
                if (byUid) return byUid;
            }
            return (
                assignments.find(
                    (a) => a.isActive && a.gameSlug === game.slug && a.sheetKind === sheetKind
                ) ??
                assignments.find((a) => a.isActive && a.gameSlug === game.slug) ??
                null
            );
        },
        [assignments]
    );

    const findEditAccessForGame = useCallback(
        (game: Game): DeveloperGameAccess | null => {
            const direct = findAssignmentForGame(game);
            if (direct) {
                return {
                    source: 'assignment',
                    roleLabel:
                        direct.roleInGame === 'collaborator'
                            ? 'Colaborador verificado'
                            : 'Desarrollador verificado',
                };
            }

            const sheetKind = inferGameSheetKind(game);
            for (const link of studioGames) {
                const uidMatch = Boolean(game.uid && link.gameUid && link.gameUid === game.uid);
                const slugMatch = link.gameSlug === game.slug && link.sheetKind === sheetKind;
                if (!uidMatch && !slugMatch) continue;
                const studio = studiosByUid.get(link.studioUid);
                const mem = membershipsByStudioUid.get(link.studioUid);
                if (!mem) continue;
                return {
                    source: 'studio',
                    roleLabel: studio ? `vía ${studio.name}` : 'vía estudio',
                    studioName: studio?.name,
                    studioHandle: studio?.handle,
                    studioUid: link.studioUid,
                };
            }

            return null;
        },
        [findAssignmentForGame, studioGames, studiosByUid, membershipsByStudioUid]
    );

    const claimedGameKeySet = useMemo(() => new Set(claimedGameKeys), [claimedGameKeys]);

    const isGameClaimedByAnyUser = useCallback(
        (game: Game): boolean => {
            if (findEditAccessForGame(game)) return true;
            const uid = game.uid?.trim().toLowerCase();
            if (uid && claimedGameKeySet.has(`uid:${uid}`)) return true;
            const sheetKind = inferGameSheetKind(game);
            const slug = game.slug.trim().toLowerCase();
            if (slug && claimedGameKeySet.has(`slug:${sheetKind}:${slug}`)) return true;
            return false;
        },
        [findEditAccessForGame, claimedGameKeySet]
    );

    const editableGamesSummary = useMemo<EditableGameSummaryItem[]>(() => {
        const map = new Map<string, EditableGameSummaryItem>();
        for (const a of assignments) {
            if (!a.isActive) continue;
            const key = a.gameUid || `${a.sheetKind}:${a.gameSlug}`;
            map.set(key, {
                key,
                gameUid: a.gameUid,
                sheetKind: a.sheetKind,
                gameSlug: a.gameSlug,
                gameTitle: a.gameTitle,
                source: 'assignment',
                roleLabel: a.roleInGame === 'collaborator' ? 'Colaborador' : 'Principal',
            });
        }
        for (const sg of studioGames) {
            const key = sg.gameUid || `${sg.sheetKind}:${sg.gameSlug}`;
            if (map.has(key)) continue;
            const studio = studiosByUid.get(sg.studioUid);
            map.set(key, {
                key,
                gameUid: sg.gameUid,
                sheetKind: sg.sheetKind,
                gameSlug: sg.gameSlug,
                gameTitle: sg.gameTitle,
                source: 'studio',
                roleLabel: studio ? `vía ${studio.name}` : 'Estudio',
                studioName: studio?.name,
                studioHandle: studio?.handle,
            });
        }
        return Array.from(map.values()).sort((a, b) => a.gameTitle.localeCompare(b.gameTitle));
    }, [assignments, studioGames, studiosByUid]);

    const findLatestClaimForGame = useCallback(
        (game: Game): DeveloperClaimItem | null => {
            const sheetKind = inferGameSheetKind(game);
            const matches = claims.filter((c) => {
                if (game.uid && c.gameUid && c.gameUid === game.uid) return true;
                return c.gameSlug === game.slug && c.sheetKind === sheetKind;
            });
            if (matches.length === 0) return null;
            return matches.find((c) => c.status === 'pending') ?? matches[0];
        },
        [claims]
    );

    const findPendingEditForGame = useCallback(
        (game: Game): DeveloperEditRequestItem | null => {
            const sheetKind = inferGameSheetKind(game);
            return (
                editRequests.find((e) => {
                    if (e.status !== 'pending_review') return false;
                    if (game.uid && e.gameUid && e.gameUid === game.uid) return true;
                    return e.gameSlug === game.slug && e.sheetKind === sheetKind;
                }) ?? null
            );
        },
        [editRequests]
    );

    const findAssignedCatalogRowForGame = useCallback(
        (game: Game): AssignedCatalogGameItem | null => {
            const sheetKind = inferGameSheetKind(game);
            if (game.uid) {
                const byUid = assignedCatalogGames.find((r) => r.sheetUid && r.sheetUid === game.uid);
                if (byUid) return byUid;
            }
            return (
                assignedCatalogGames.find((r) => r.slug === game.slug && r.sheetKind === sheetKind) ??
                assignedCatalogGames.find((r) => r.slug === game.slug) ??
                null
            );
        },
        [assignedCatalogGames]
    );

    const submitAuthorshipClaim = useCallback(
        async (input: {
            game: Game;
            claimedStudioName?: string;
            claimedStudioUid?: string;
            claimRole: DeveloperRoleInGame;
            proofLinks: DeveloperProofLink[];
            message: string;
        }) => {
            if (!connection) {
                throw new Error('No hay conexión activa con el servidor.');
            }
            await connection.reducers.submitDeveloperAuthorshipClaim({
                gameUid: input.game.uid || '',
                sheetKind: inferGameSheetKind(input.game),
                gameSlug: input.game.slug,
                gameTitle: input.game.title,
                claimedStudioName: input.claimedStudioName?.trim() || '',
                claimedStudioUid: input.claimedStudioUid?.trim() || '',
                claimRole: input.claimRole,
                proofLinksJson: JSON.stringify(input.proofLinks),
                message: input.message,
            });
        },
        [connection]
    );

    const cancelAuthorshipClaim = useCallback(
        async (claimId: bigint) => {
            if (!connection) throw new Error('No hay conexión activa con el servidor.');
            await connection.reducers.cancelDeveloperAuthorshipClaim({ claimId });
        },
        [connection]
    );

    const submitGameEdit = useCallback(
        async (input: {
            game: Game;
            proposedRecord: DeveloperCatalogRecord;
            changeSummary: string;
            existingRequestId?: bigint;
        }) => {
            if (!connection) throw new Error('No hay conexión activa con el servidor.');
            await connection.reducers.submitDeveloperGameEdit({
                gameUid: input.game.uid || '',
                sheetKind: inferGameSheetKind(input.game),
                gameSlug: input.game.slug,
                proposedRecordJson: JSON.stringify(input.proposedRecord),
                changeSummary: input.changeSummary,
                existingRequestId: input.existingRequestId ?? 0n,
            });
        },
        [connection]
    );

    const cancelGameEdit = useCallback(
        async (requestId: bigint) => {
            if (!connection) throw new Error('No hay conexión activa con el servidor.');
            await connection.reducers.cancelDeveloperGameEdit({ requestId });
        },
        [connection]
    );

    const updateStudioProfile = useCallback(
        async (input: {
            studioUid: string;
            name: string;
            handle: string;
            studioKind: DeveloperStudioKind;
            bio: string;
            logoUrl: string;
            bannerUrl: string;
            websiteUrl: string;
            country: string;
            socials: DeveloperStudioSocialLink[];
        }) => {
            if (!connection) throw new Error('No hay conexión activa con el servidor.');
            await connection.reducers.updateMyDeveloperStudioProfile({
                studioUid: input.studioUid,
                name: input.name,
                handle: input.handle,
                studioKind: input.studioKind,
                bio: input.bio,
                logoUrl: input.logoUrl,
                bannerUrl: input.bannerUrl,
                websiteUrl: input.websiteUrl,
                country: input.country,
                socialsJson: JSON.stringify(input.socials),
            });
        },
        [connection]
    );

    const pendingClaimsCount = useMemo(
        () => claims.filter((c) => c.status === 'pending').length,
        [claims]
    );
    const pendingEditsCount = useMemo(
        () => editRequests.filter((e) => e.status === 'pending_review').length,
        [editRequests]
    );

    return {
        assignments,
        claims,
        editRequests,
        studioMemberships,
        studios,
        studioGames,
        studiosByUid,
        membershipsByStudioUid,
        editableGamesSummary,
        assignedCatalogGames,
        catalogRecordsReady,
        canEditAssignedGames,
        hasDeveloperRole,
        pendingClaimsCount,
        pendingEditsCount,
        findAssignmentForGame,
        findEditAccessForGame,
        isGameClaimedByAnyUser,
        findLatestClaimForGame,
        findPendingEditForGame,
        findAssignedCatalogRowForGame,
        submitAuthorshipClaim,
        cancelAuthorshipClaim,
        submitGameEdit,
        cancelGameEdit,
        updateStudioProfile,
    };
}
