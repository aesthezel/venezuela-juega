import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { useSpacetimeDB } from '@/spacetimedb/connection';
import { tables } from '@/spacetimedb/module_bindings';
import type { DbConnection, SubscriptionHandle } from '@/spacetimedb/module_bindings';
import {
    STREAM_PERMISSIONS,
    type ReactionEmojiKey,
    type StreamCategory,
    type StreamCostreamMemberView,
    type StreamCostreamRoomView,
    type StreamItem,
    type StreamPlatform,
    type StreamPoll,
    type StreamPollOption,
    type StreamStatus,
    type StreamTournamentMeta,
    type StreamerChannelItem,
} from '../types';

function identityHex(id: unknown): string {
    if (!id) return '';
    if (typeof id === 'string') return id;
    if (typeof (id as { toHexString?: () => string }).toHexString === 'function') {
        return (id as { toHexString: () => string }).toHexString();
    }
    return String(id);
}

function microsToMs(val: unknown): number {
    if (typeof val === 'bigint') return Number(val / 1000n);
    if (typeof val === 'number' && Number.isFinite(val)) return Math.floor(val / 1000);
    return 0;
}

function safeParseJson<T>(raw: string | undefined, fallback: T): T {
    if (!raw || !raw.trim()) return fallback;
    try {
        return JSON.parse(raw) as T;
    } catch {
        return fallback;
    }
}

function normalizePlatform(raw: string): StreamPlatform {
    if (raw === 'youtube' || raw === 'twitch' || raw === 'kick') return raw;
    return 'twitch';
}

function normalizeCategory(raw: string): StreamCategory {
    if (
        raw === 'esports' ||
        raw === 'venezuelan-games' ||
        raw === 'gamedev' ||
        raw === 'game-jam' ||
        raw === 'variety' ||
        raw === 'podcast'
    ) {
        return raw;
    }
    return 'variety';
}

function normalizeStatus(raw: string): StreamStatus {
    if (raw === 'live' || raw === 'scheduled' || raw === 'vod' || raw === 'offline') return raw;
    return 'offline';
}

function platformGradient(platform: StreamPlatform): string {
    if (platform === 'youtube') return 'from-stream-youtube/30 via-brand-gold/15 to-surface-900';
    if (platform === 'twitch') return 'from-stream-twitch/30 via-accent-indigo/20 to-surface-900';
    return 'from-stream-kick/25 via-accent-teal/20 to-surface-900';
}

function sortStreamsForFeed(items: StreamItem[]): StreamItem[] {
    const statusWeight: Record<StreamItem['status'], number> = {
        live: 0,
        scheduled: 1,
        vod: 2,
        offline: 3,
    };

    return [...items].sort((a, b) => {
        const weightDiff = statusWeight[a.status] - statusWeight[b.status];
        if (weightDiff !== 0) return weightDiff;
        if (a.highlightPriority !== b.highlightPriority) {
            return b.highlightPriority - a.highlightPriority;
        }
        return b.createdAt - a.createdAt;
    });
}

interface StreamsFeedSnapshot {
    sessions: StreamItem[];
    channels: StreamerChannelItem[];
    costreamRooms: StreamCostreamRoomView[];
}

const EMPTY_SNAPSHOT: StreamsFeedSnapshot = {
    sessions: [],
    channels: [],
    costreamRooms: [],
};

function readStreamsSnapshot(conn: DbConnection): StreamsFeedSnapshot {
    const profilesById = new Map<
        string,
        { handle: string; displayName: string; avatarUrl: string; roleLabel: string }
    >();
    for (const row of conn.db.userPublicProfile.iter()) {
        const id = identityHex(row.id);
        if (!id) continue;
        profilesById.set(id, {
            handle: String(row.handle ?? ''),
            displayName: String(row.displayName ?? ''),
            avatarUrl: String(row.avatarUrl ?? ''),
            roleLabel: String(row.roleLabel ?? ''),
        });
    }

    const channels: StreamerChannelItem[] = [];
    const channelsById = new Map<string, StreamerChannelItem>();
    for (const row of conn.db.streamerChannel.iter()) {
        const idBigInt = typeof row.id === 'bigint' ? row.id : BigInt(row.id ?? 0);
        const item: StreamerChannelItem = {
            id: idBigInt.toString(),
            idBigInt,
            ownerId: identityHex(row.ownerId),
            platform: normalizePlatform(String(row.platform ?? '')),
            rawUrl: String(row.rawUrl ?? ''),
            canonicalUrl: String(row.canonicalUrl ?? ''),
            resolvedChannelId: String(row.resolvedChannelId ?? ''),
            displayName: String(row.displayName ?? ''),
            defaultCategory: normalizeCategory(String(row.defaultCategory ?? '')),
            isVerified: Boolean(row.isVerified),
            createdAt: microsToMs(row.createdAt),
            updatedAt: microsToMs(row.updatedAt),
        };
        channels.push(item);
        channelsById.set(item.id, item);
    }
    channels.sort((a, b) => b.updatedAt - a.updatedAt);

    const activePollByStreamId = new Map<string, StreamPoll>();
    for (const row of conn.db.streamPoll.iter()) {
        const streamId = (typeof row.streamId === 'bigint' ? row.streamId : BigInt(row.streamId ?? 0)).toString();
        const pollId = (typeof row.id === 'bigint' ? row.id : BigInt(row.id ?? 0)).toString();
        const options = safeParseJson<StreamPollOption[]>(String(row.optionsJson ?? '[]'), []);
        const poll: StreamPoll = {
            id: pollId,
            question: String(row.question ?? ''),
            options,
            isActive: Boolean(row.isActive),
        };
        const existing = activePollByStreamId.get(streamId);
        if (!existing || (poll.isActive && !existing.isActive)) {
            activePollByStreamId.set(streamId, poll);
        }
    }

    const reactionCountsByStreamId = new Map<string, Partial<Record<ReactionEmojiKey, number>>>();
    for (const row of conn.db.streamReactionStats.iter()) {
        const streamId = (typeof row.streamId === 'bigint' ? row.streamId : BigInt(row.streamId ?? 0)).toString();
        const parsed = safeParseJson<Partial<Record<ReactionEmojiKey, number>>>(
            String(row.countsJson ?? '{}'),
            {}
        );
        reactionCountsByStreamId.set(streamId, parsed);
    }

    const siteViewersByStreamId = new Map<string, number>();
    if (conn.db.streamViewerPresence) {
        for (const row of conn.db.streamViewerPresence.iter()) {
            const roomKey = String(row.roomKey ?? '');
            if (!roomKey.startsWith('stream:')) continue;
            const streamId = roomKey.slice('stream:'.length);
            if (!streamId) continue;
            siteViewersByStreamId.set(streamId, (siteViewersByStreamId.get(streamId) ?? 0) + 1);
        }
    }

    const sessions: StreamItem[] = [];
    for (const row of conn.db.streamSession.iter()) {
        const idBigInt = typeof row.id === 'bigint' ? row.id : BigInt(row.id ?? 0);
        const idStr = idBigInt.toString();
        const ownerId = identityHex(row.ownerId);
        const channelIdBigInt = typeof row.channelId === 'bigint' ? row.channelId : BigInt(row.channelId ?? 0);
        const channel = channelIdBigInt > 0n ? channelsById.get(channelIdBigInt.toString()) : undefined;
        const profile = profilesById.get(ownerId);
        const platform = normalizePlatform(String(row.platform ?? ''));
        const category = normalizeCategory(String(row.category ?? ''));
        const status = normalizeStatus(String(row.status ?? ''));
        const tags = safeParseJson<string[]>(String(row.tagsJson ?? '[]'), []);
        const tournament = safeParseJson<StreamTournamentMeta | undefined>(
            String(row.tournamentJson ?? ''),
            undefined
        );
        const scheduledMs = Number(row.scheduledStartAtMs ?? 0n);

        sessions.push({
            id: idStr,
            sessionIdBigInt: idBigInt,
            channelId: channelIdBigInt > 0n ? channelIdBigInt.toString() : undefined,
            ownerId,
            slug: String(row.slug ?? ''),
            title: String(row.title ?? ''),
            description: String(row.description ?? ''),
            url: String(row.streamUrl ?? ''),
            platform,
            category,
            status,
            isHighlighted: Boolean(row.isHighlighted),
            highlightPriority: Number(row.highlightPriority ?? 50),
            highlightBadge: String(row.highlightBadge ?? '') || undefined,
            streamer: {
                handle: profile?.handle || channel?.resolvedChannelId || ownerId.slice(0, 10),
                displayName:
                    profile?.displayName ||
                    channel?.displayName ||
                    profile?.handle ||
                    'Streamer VE',
                avatarUrl: profile?.avatarUrl || undefined,
                roleLabel: profile?.roleLabel || 'Streamer',
                isVerified: channel?.isVerified ?? false,
            },
            tags: Array.isArray(tags) ? tags : [],
            gameSlug: String(row.gameSlug ?? '') || undefined,
            gameTitle: String(row.gameTitle ?? '') || undefined,
            jamSlug: String(row.jamSlug ?? '') || undefined,
            scheduledStartAt: scheduledMs > 0 ? new Date(scheduledMs).toISOString() : undefined,
            viewerCount: Number(row.viewerCount ?? 0) > 0 ? Number(row.viewerCount) : undefined,
            siteViewerCount: siteViewersByStreamId.get(idStr) ?? 0,
            thumbnailGradient: platformGradient(platform),
            tournament,
            poll: activePollByStreamId.get(idStr),
            initialReactions: reactionCountsByStreamId.get(idStr),
            isDemoStub: false,
            isLocalCustom: false,
            createdAt: microsToMs(row.createdAt),
        });
    }

    const membersByRoomId = new Map<string, StreamCostreamMemberView[]>();
    for (const row of conn.db.streamCostreamMember.iter()) {
        const roomIdBigInt = typeof row.roomId === 'bigint' ? row.roomId : BigInt(row.roomId ?? 0);
        const roomId = roomIdBigInt.toString();
        const sessionIdBigInt =
            typeof row.streamSessionId === 'bigint' ? row.streamSessionId : BigInt(row.streamSessionId ?? 0);
        const rawInvite = String(row.inviteStatus ?? 'pending');
        const inviteStatus =
            rawInvite === 'accepted' || rawInvite === 'declined' ? rawInvite : 'pending';
        const member: StreamCostreamMemberView = {
            memberKey: String(row.memberKey ?? ''),
            roomId,
            roomIdBigInt,
            streamSessionId: sessionIdBigInt.toString(),
            streamSessionIdBigInt: sessionIdBigInt,
            ownerId: identityHex(row.ownerId),
            inviteStatus,
            slotOrder: Number(row.slotOrder ?? 0),
            updatedAt: microsToMs(row.updatedAt),
        };
        const list = membersByRoomId.get(roomId) ?? [];
        list.push(member);
        membersByRoomId.set(roomId, list);
    }

    const costreamRooms: StreamCostreamRoomView[] = [];
    for (const row of conn.db.streamCostreamRoom.iter()) {
        const idBigInt = typeof row.id === 'bigint' ? row.id : BigInt(row.id ?? 0);
        const idStr = idBigInt.toString();
        const members = (membersByRoomId.get(idStr) ?? []).sort((a, b) => a.slotOrder - b.slotOrder);
        costreamRooms.push({
            id: idStr,
            idBigInt,
            slug: String(row.slug ?? ''),
            hostOwnerId: identityHex(row.hostOwnerId),
            title: String(row.title ?? ''),
            description: String(row.description ?? ''),
            gameSlug: String(row.gameSlug ?? '') || undefined,
            gameTitle: String(row.gameTitle ?? '') || undefined,
            status: String(row.status ?? 'active') === 'ended' ? 'ended' : 'active',
            maxMembers: Number(row.maxMembers ?? 2),
            members,
            createdAt: microsToMs(row.createdAt),
        });
    }
    costreamRooms.sort((a, b) => b.createdAt - a.createdAt);

    return {
        sessions: sortStreamsForFeed(sessions),
        channels,
        costreamRooms,
    };
}

export interface UpsertStreamerChannelInput {
    channelId?: bigint;
    rawUrl: string;
    displayName: string;
    defaultCategory: StreamCategory;
}

export interface UpsertStreamSessionInput {
    sessionId?: bigint;
    channelId?: bigint;
    slug?: string;
    title: string;
    description: string;
    streamUrl: string;
    category: StreamCategory;
    status: StreamStatus;
    tags?: string[];
    gameSlug?: string;
    gameTitle?: string;
    jamSlug?: string;
    tournament?: StreamTournamentMeta | null;
    scheduledStartAtMs?: number;
}

export interface CreateCostreamRoomInput {
    slug?: string;
    title: string;
    description?: string;
    gameSlug?: string;
    gameTitle?: string;
    hostStreamSessionId: bigint;
}

/**
 * Hook principal de Streams acoplado en tiempo real a SpacetimeDB.
 * Suscribe bajo demanda usando índices (`status`, `is_highlighted`, `owner_id`)
 * y expone mutaciones transaccionales para canales, sesiones, destacados y Co-Streams.
 */
export interface UseStreamsFeedOptions {
    /** Suscripción liviana solo a streams en vivo (ideal para HomeHub). */
    liveOnly?: boolean;
}

export interface LiveSessionEnrichmentRef {
    id: bigint | number | string;
    channelId?: bigint | number | string;
    ownerId?: unknown;
    status?: string;
}

/**
 * Construye consultas puntuales (PK / índice) únicamente para los streams actualmente
 * en vivo en modo `liveOnly`. Cuando no hay streams en vivo retorna `[]`, evitando
 * descargar la tabla completa de `user_public_profile`, `streamer_channel` o presencia.
 */
export function buildLiveStreamEnrichmentQueries(
    tablesMod: Pick<typeof tables, 'streamerChannel' | 'userPublicProfile' | 'streamViewerPresence'>,
    liveRows: Iterable<LiveSessionEnrichmentRef>
) {
    type SdbIdentityValue = NonNullable<DbConnection['identity']>;
    const channelIds = new Map<string, bigint>();
    const ownerIds = new Map<string, SdbIdentityValue>();
    const roomKeys = new Set<string>();

    for (const row of liveRows) {
        if (row.status !== undefined && String(row.status) !== 'live') continue;
        const idBigInt = typeof row.id === 'bigint' ? row.id : BigInt(row.id ?? 0);
        if (idBigInt > 0n) {
            roomKeys.add(`stream:${idBigInt.toString()}`);
        }
        if (row.channelId !== undefined && row.channelId !== null) {
            const chBigInt = typeof row.channelId === 'bigint' ? row.channelId : BigInt(row.channelId);
            if (chBigInt > 0n) {
                channelIds.set(chBigInt.toString(), chBigInt);
            }
        }
        const ownerHex = identityHex(row.ownerId);
        if (ownerHex && row.ownerId && typeof row.ownerId !== 'string') {
            ownerIds.set(ownerHex, row.ownerId as SdbIdentityValue);
        }
    }

    const queries: any[] = [];
    for (const key of Array.from(channelIds.keys()).sort()) {
        const chId = channelIds.get(key)!;
        queries.push(tablesMod.streamerChannel.where((r) => r.id.eq(chId)));
    }
    for (const hex of Array.from(ownerIds.keys()).sort()) {
        const ownerId = ownerIds.get(hex)!;
        queries.push(tablesMod.userPublicProfile.where((r) => r.id.eq(ownerId)));
    }
    for (const roomKey of Array.from(roomKeys).sort()) {
        queries.push(tablesMod.streamViewerPresence.where((r) => r.roomKey.eq(roomKey)));
    }
    return queries;
}

export function useStreamsFeed(options?: UseStreamsFeedOptions) {
    const liveOnly = Boolean(options?.liveOnly);
    const { connection, identity, isConnected, isAuthenticated, myPermissions } = useSpacetimeDB();
    const [snapshot, setSnapshot] = useState<StreamsFeedSnapshot>(EMPTY_SNAPSHOT);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const hasSyncedOnceRef = useRef<boolean>(false);
    const rafRef = useRef<number | null>(null);

    const canPublishStream =
        myPermissions.has(STREAM_PERMISSIONS.STREAMS_PUBLISH_CHANNEL) ||
        myPermissions.has(STREAM_PERMISSIONS.STREAMS_MANAGE_ANY);
    const canHighlightStream =
        myPermissions.has(STREAM_PERMISSIONS.STREAMS_HIGHLIGHT_SESSION) ||
        myPermissions.has(STREAM_PERMISSIONS.STREAMS_MANAGE_ANY);
    const canManageAnyStream = myPermissions.has(STREAM_PERMISSIONS.STREAMS_MANAGE_ANY);
    const canModerateInteractions =
        myPermissions.has(STREAM_PERMISSIONS.STREAMS_MODERATE_INTERACTIONS) ||
        myPermissions.has(STREAM_PERMISSIONS.STREAMS_MANAGE_ANY);

    useEffect(() => {
        if (!connection || !isConnected) {
            // Stale-While-Reconnecting: preserve last known snapshot on transient disconnects,
            // while ensuring initial offline/disconnected mounts don't stay stuck loading forever.
            if (!hasSyncedOnceRef.current) {
                setIsLoading(false);
            }
            return;
        }

        let cancelled = false;
        if (!hasSyncedOnceRef.current) {
            setIsLoading(true);
        }

        const flush = () => {
            if (cancelled) return;
            setSnapshot(readStreamsSnapshot(connection));
        };

        let sub: SubscriptionHandle | null = null;
        let liveEnrichmentSub: SubscriptionHandle | null = null;
        let lastLiveEnrichmentSig = '';

        const syncLiveEnrichmentSubscription = () => {
            if (!liveOnly || cancelled) return;
            const liveRows: LiveSessionEnrichmentRef[] = [];
            const sigParts: string[] = [];
            for (const row of connection.db.streamSession.iter()) {
                if (String(row.status ?? '') !== 'live') continue;
                liveRows.push(row);
                sigParts.push(
                    `${String(row.id ?? '')}:${String(row.channelId ?? '')}:${identityHex(row.ownerId)}`
                );
            }
            sigParts.sort();
            const nextSig = sigParts.join('|');
            if (nextSig === lastLiveEnrichmentSig) return;
            lastLiveEnrichmentSig = nextSig;

            if (liveEnrichmentSub && !liveEnrichmentSub.isEnded()) {
                try {
                    liveEnrichmentSub.unsubscribe();
                } catch {
                    /* ignore */
                }
            }
            liveEnrichmentSub = null;

            const enrichmentQueries = buildLiveStreamEnrichmentQueries(tables, liveRows);
            if (enrichmentQueries.length === 0) return;

            try {
                liveEnrichmentSub = connection
                    .subscriptionBuilder()
                    .onApplied(() => {
                        if (!cancelled) flush();
                    })
                    .onError(() => {
                        /* non-fatal: stream cards still render with fallback display info */
                    })
                    .subscribe(enrichmentQueries);
            } catch {
                /* ignore if connection closed before subscribing */
            }
        };

        const flushWithLiveSync = () => {
            if (cancelled) return;
            if (liveOnly) syncLiveEnrichmentSubscription();
            flush();
        };

        const scheduleFlushWithLiveSync = () => {
            if (cancelled) return;
            if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
                if (rafRef.current !== null) return;
                rafRef.current = window.requestAnimationFrame(() => {
                    rafRef.current = null;
                    flushWithLiveSync();
                });
            } else {
                flushWithLiveSync();
            }
        };

        const queries: any[] = liveOnly
            ? [tables.streamSession.where((r) => r.status.eq('live'))]
            : [
                  tables.streamSession.where((r) => r.status.eq('live')),
                  tables.streamSession.where((r) => r.status.eq('scheduled')),
                  tables.streamSession.where((r) => r.status.eq('vod')),
                  tables.streamSession.where((r) => r.isHighlighted.eq(true)),
                  tables.streamerChannel,
                  tables.userPublicProfile,
                  tables.streamCostreamRoom.where((r) => r.status.eq('active')),
                  tables.streamCostreamMember,
                  tables.streamPoll,
                  tables.streamReactionStats,
                  tables.streamViewerPresence,
              ];

        if (!liveOnly && isAuthenticated && connection.identity) {
            const currentId = connection.identity;
            queries.push(tables.streamSession.where((r) => r.ownerId.eq(currentId)));
        }

        try {
            sub = connection
                .subscriptionBuilder()
                .onApplied(() => {
                    if (cancelled) return;
                    hasSyncedOnceRef.current = true;
                    flushWithLiveSync();
                    setIsLoading(false);
                })
                .onError(() => {
                    if (!cancelled) setIsLoading(false);
                })
                .subscribe(queries);
        } catch {
            if (!cancelled) setIsLoading(false);
        }

        const watchedTables = liveOnly
            ? [
                  connection.db.streamSession,
                  connection.db.streamerChannel,
                  connection.db.userPublicProfile,
                  ...(connection.db.streamViewerPresence ? [connection.db.streamViewerPresence] : []),
              ]
            : [
                  connection.db.streamSession,
                  connection.db.streamerChannel,
                  connection.db.userPublicProfile,
                  connection.db.streamCostreamRoom,
                  connection.db.streamCostreamMember,
                  connection.db.streamPoll,
                  connection.db.streamReactionStats,
                  ...(connection.db.streamViewerPresence ? [connection.db.streamViewerPresence] : []),
              ];

        for (const tbl of watchedTables) {
            tbl.onInsert(scheduleFlushWithLiveSync);
            tbl.onUpdate(scheduleFlushWithLiveSync);
            tbl.onDelete(scheduleFlushWithLiveSync);
        }

        // Lectura inmediata del caché actual mientras llega onApplied
        flushWithLiveSync();

        return () => {
            cancelled = true;
            if (rafRef.current !== null && typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') {
                window.cancelAnimationFrame(rafRef.current);
                rafRef.current = null;
            }
            for (const tbl of watchedTables) {
                tbl.removeOnInsert(scheduleFlushWithLiveSync);
                tbl.removeOnUpdate(scheduleFlushWithLiveSync);
                tbl.removeOnDelete(scheduleFlushWithLiveSync);
            }
            try {
                if (liveEnrichmentSub && !liveEnrichmentSub.isEnded()) liveEnrichmentSub.unsubscribe();
            } catch {
                /* ignore */
            }
            try {
                if (sub && !sub.isEnded()) sub.unsubscribe();
            } catch {
                /* ignore */
            }
        };
    }, [connection, isConnected, isAuthenticated, liveOnly]);

    const streams = useMemo(
        () => snapshot.sessions.filter((s) => s.status !== 'offline'),
        [snapshot.sessions]
    );

    const myStreams = useMemo(
        () => (identity ? snapshot.sessions.filter((s) => s.ownerId === identity) : []),
        [snapshot.sessions, identity]
    );

    const myChannels = useMemo(
        () => (identity ? snapshot.channels.filter((c) => c.ownerId === identity) : []),
        [snapshot.channels, identity]
    );

    const highlightedStreams = useMemo(() => {
        const flagged = streams.filter((s) => s.isHighlighted);
        if (flagged.length === 0) return [];

        return [...flagged].sort((a, b) => {
            const aLive = a.status === 'live' ? 1 : 0;
            const bLive = b.status === 'live' ? 1 : 0;
            if (aLive !== bLive) return bLive - aLive;
            if (a.highlightPriority !== b.highlightPriority) {
                return b.highlightPriority - a.highlightPriority;
            }
            return b.createdAt - a.createdAt;
        });
    }, [streams]);

    const liveCount = useMemo(
        () => streams.filter((s) => s.status === 'live').length,
        [streams]
    );

    const myPendingCostreamInvites = useMemo(() => {
        if (!identity) return [];
        const out: Array<{ room: StreamCostreamRoomView; member: StreamCostreamMemberView }> = [];
        for (const room of snapshot.costreamRooms) {
            if (room.status !== 'active') continue;
            const pending = room.members.find(
                (m) => m.ownerId === identity && m.inviteStatus === 'pending'
            );
            if (pending) out.push({ room, member: pending });
        }
        return out;
    }, [snapshot.costreamRooms, identity]);

    // ─── Mutaciones SpacetimeDB ───

    const upsertChannel = useCallback(
        async (input: UpsertStreamerChannelInput) => {
            if (!connection) throw new Error('No hay conexión activa con SpacetimeDB.');
            await connection.reducers.upsertStreamerChannel({
                channelId: input.channelId ?? 0n,
                rawUrl: input.rawUrl.trim(),
                displayName: input.displayName.trim(),
                defaultCategory: input.defaultCategory,
            });
        },
        [connection]
    );

    const deleteChannel = useCallback(
        async (channelId: bigint) => {
            if (!connection) throw new Error('No hay conexión activa con SpacetimeDB.');
            await connection.reducers.deleteStreamerChannel({ channelId });
        },
        [connection]
    );

    const upsertSession = useCallback(
        async (input: UpsertStreamSessionInput) => {
            if (!connection) throw new Error('No hay conexión activa con SpacetimeDB.');
            await connection.reducers.upsertStreamSession({
                sessionId: input.sessionId ?? 0n,
                channelId: input.channelId ?? 0n,
                slug: input.slug?.trim() ?? '',
                title: input.title.trim(),
                description: input.description.trim(),
                streamUrl: input.streamUrl.trim(),
                category: input.category,
                status: input.status,
                tagsJson: JSON.stringify(input.tags ?? []),
                gameSlug: input.gameSlug?.trim() ?? '',
                gameTitle: input.gameTitle?.trim() ?? '',
                jamSlug: input.jamSlug?.trim() ?? '',
                tournamentJson: input.tournament ? JSON.stringify(input.tournament) : '',
                scheduledStartAtMs: BigInt(
                    Number.isFinite(input.scheduledStartAtMs)
                        ? Math.max(0, Math.floor(input.scheduledStartAtMs!))
                        : 0
                ),
            });
        },
        [connection]
    );

    const updateSessionStatus = useCallback(
        async (sessionId: bigint, status: StreamStatus) => {
            if (!connection) throw new Error('No hay conexión activa con SpacetimeDB.');
            await connection.reducers.updateStreamSessionStatus({ sessionId, status });
        },
        [connection]
    );

    const deleteSession = useCallback(
        async (sessionId: bigint) => {
            if (!connection) throw new Error('No hay conexión activa con SpacetimeDB.');
            await connection.reducers.deleteStreamSession({ sessionId });
        },
        [connection]
    );

    const setHighlight = useCallback(
        async (
            sessionId: bigint,
            isHighlighted: boolean,
            highlightPriority = 90,
            highlightBadge = 'Destacado'
        ) => {
            if (!connection) throw new Error('No hay conexión activa con SpacetimeDB.');
            await connection.reducers.setStreamHighlight({
                sessionId,
                isHighlighted,
                highlightPriority,
                highlightBadge,
            });
        },
        [connection]
    );

    const createCostreamRoom = useCallback(
        async (input: CreateCostreamRoomInput) => {
            if (!connection) throw new Error('No hay conexión activa con SpacetimeDB.');
            await connection.reducers.createCostreamRoom({
                slug: input.slug?.trim() ?? '',
                title: input.title.trim(),
                description: input.description?.trim() ?? '',
                gameSlug: input.gameSlug?.trim() ?? '',
                gameTitle: input.gameTitle?.trim() ?? '',
                hostStreamSessionId: input.hostStreamSessionId,
            });
        },
        [connection]
    );

    const inviteToCostream = useCallback(
        async (roomId: bigint, targetStreamSessionId: bigint) => {
            if (!connection) throw new Error('No hay conexión activa con SpacetimeDB.');
            await connection.reducers.inviteToCostream({ roomId, targetStreamSessionId });
        },
        [connection]
    );

    const respondCostreamInvite = useCallback(
        async (roomId: bigint, accept: boolean) => {
            if (!connection) throw new Error('No hay conexión activa con SpacetimeDB.');
            await connection.reducers.respondCostreamInvite({ roomId, accept });
        },
        [connection]
    );

    const leaveCostreamRoom = useCallback(
        async (roomId: bigint) => {
            if (!connection) throw new Error('No hay conexión activa con SpacetimeDB.');
            await connection.reducers.leaveCostreamRoom({ roomId });
        },
        [connection]
    );

    return {
        streams,
        allSessions: snapshot.sessions,
        myStreams,
        myChannels,
        allChannels: snapshot.channels,
        highlightedStreams,
        costreamRooms: snapshot.costreamRooms,
        myPendingCostreamInvites,
        liveCount,
        isLoading,
        sourceMode: 'spacetimedb' as const,
        canPublishStream,
        canHighlightStream,
        canManageAnyStream,
        canModerateInteractions,
        upsertChannel,
        deleteChannel,
        upsertSession,
        updateSessionStatus,
        deleteSession,
        setHighlight,
        createCostreamRoom,
        inviteToCostream,
        respondCostreamInvite,
        leaveCostreamRoom,
    };
}
