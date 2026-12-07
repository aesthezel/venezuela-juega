import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { useSpacetimeDB } from '@/spacetimedb/connection';
import { tables } from '@/spacetimedb/module_bindings';
import type { SubscriptionHandle } from '@/spacetimedb/module_bindings';
import {
    STREAM_REACTIONS,
    type FloatingReactionEvent,
    type ReactionEmojiKey,
    type StreamChatMessageItem,
    type StreamItem,
    type StreamPoll,
    type StreamPollOption,
    type StreamQuestionItem,
} from '../types';

const REACTION_TTL_MS = 2300;
const MAX_ACTIVE_BUBBLES = 24;
const BURST_WINDOW_MS = 2000;
const MAX_CLICKS_PER_WINDOW = 14;
export const STREAM_CHAT_RATE_LIMIT_SECONDS = 15;

const REACTION_BY_KEY = new Map(STREAM_REACTIONS.map((item) => [item.key, item]));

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

/**
 * Hook de interactividad en tiempo real acoplado a SpacetimeDB:
 * - Suscribe a `stream_reaction_event`, `stream_poll_vote`, `stream_question` y `stream_chat_message`.
 * - Delega reacciones, votos de encuestas, preguntas Q&A y chat temporal (rate-limit 15s) a reducers de SpacetimeDB.
 */
export function useStreamReactions(
    activeStreamIdBigInt: bigint | null = null,
    chatRoomKey: string | null = null,
    isChatPrivileged = false
) {
    const { connection, identity, isConnected } = useSpacetimeDB();

    const [floatingReactions, setFloatingReactions] = useState<FloatingReactionEvent[]>([]);
    const [hypeByStream, setHypeByStream] = useState<Record<string, number>>({});
    const [votedOptionByPollId, setVotedOptionByPollId] = useState<Record<string, string>>({});
    const [questions, setQuestions] = useState<StreamQuestionItem[]>([]);
    const [chatMessages, setChatMessages] = useState<StreamChatMessageItem[]>([]);
    const [activeViewerCount, setActiveViewerCount] = useState<number>(1);
    const [chatCooldownUntilMs, setChatCooldownUntilMs] = useState<number>(0);
    const [chatCooldownSeconds, setChatCooldownSeconds] = useState<number>(0);

    const timersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
    const recentClicksRef = useRef<number[]>([]);
    const lastStreamIdRef = useRef<bigint | null>(activeStreamIdBigInt);
    const lastIdentityRef = useRef<string | null>(identity);

    const spawnBubble = useCallback((streamId: string, key: ReactionEmojiKey) => {
        const meta = REACTION_BY_KEY.get(key);
        if (!meta) return;

        const now = Date.now();
        const bubbleId = `rx-${now}-${Math.random().toString(36).slice(2, 7)}`;
        const driftMidPx = Math.round((Math.random() - 0.5) * 28);
        const driftEndPx = Math.round((Math.random() - 0.5) * 44);
        const xOffsetPercent = Math.round(12 + Math.random() * 68);

        const bubble: FloatingReactionEvent = {
            id: bubbleId,
            streamId,
            key,
            emoji: meta.emoji,
            label: meta.label,
            driftMidPx,
            driftEndPx,
            xOffsetPercent,
            createdAt: now,
        };

        setFloatingReactions((prev) => [...prev.slice(-(MAX_ACTIVE_BUBBLES - 1)), bubble]);
        setHypeByStream((prev) => ({
            ...prev,
            [streamId]: Math.min(100, (prev[streamId] ?? 18) + 9),
        }));

        const timerId = setTimeout(() => {
            timersRef.current.delete(timerId);
            setFloatingReactions((prev) => prev.filter((item) => item.id !== bubbleId));
        }, REACTION_TTL_MS);
        timersRef.current.add(timerId);
    }, []);

    // Limpieza determinista de timers al desmontar
    useEffect(() => {
        return () => {
            timersRef.current.forEach((timerId) => clearTimeout(timerId));
            timersRef.current.clear();
        };
    }, []);

    // Contador regresivo visual del modo lento (15s) en chat temporal
    useEffect(() => {
        if (chatCooldownUntilMs <= Date.now()) {
            setChatCooldownSeconds(0);
            return;
        }
        const tick = () => {
            const remaining = Math.ceil((chatCooldownUntilMs - Date.now()) / 1000);
            if (remaining <= 0) {
                setChatCooldownSeconds(0);
                setChatCooldownUntilMs(0);
            } else {
                setChatCooldownSeconds(remaining);
            }
        };
        tick();
        const interval = setInterval(tick, 500);
        return () => clearInterval(interval);
    }, [chatCooldownUntilMs]);

    // Decaimiento suave del medidor de Hype
    useEffect(() => {
        const interval = setInterval(() => {
            setHypeByStream((prev) => {
                const keys = Object.keys(prev);
                if (keys.length === 0) return prev;
                let changed = false;
                const next: Record<string, number> = {};
                for (const key of keys) {
                    const value = prev[key];
                    if (value > 0) {
                        next[key] = Math.max(0, value - 3);
                        changed = true;
                    }
                }
                return changed ? next : prev;
            });
        }, 1000);

        return () => clearInterval(interval);
    }, []);

    // Suscripción acotada al stream activo y sala de chat temporal
    useEffect(() => {
        if (activeStreamIdBigInt !== lastStreamIdRef.current) {
            lastStreamIdRef.current = activeStreamIdBigInt;
            setQuestions([]);
            setChatMessages([]);
            setActiveViewerCount(1);
            setVotedOptionByPollId({});
        }
        if (identity !== lastIdentityRef.current) {
            lastIdentityRef.current = identity;
            setVotedOptionByPollId({});
        }
        if (activeStreamIdBigInt === null) {
            setQuestions([]);
            setChatMessages([]);
            setActiveViewerCount(1);
            setVotedOptionByPollId({});
            return;
        }
        if (!connection || !isConnected) {
            // Stale-While-Reconnecting: preserve live chat & Q&A during transient disconnects.
            return;
        }

        let cancelled = false;
        const activeStreamStr = activeStreamIdBigInt.toString();
        const resolvedRoomKey = chatRoomKey || `stream:${activeStreamStr}`;

        const syncInteractiveState = () => {
            if (cancelled) return;

            const profilesById = new Map<string, string>();
            for (const p of connection.db.userPublicProfile.iter()) {
                const id = identityHex(p.id);
                if (id) profilesById.set(id, String(p.displayName || p.handle || id.slice(0, 8)));
            }

            if (identity) {
                const votesMap: Record<string, string> = {};
                for (const v of connection.db.streamPollVote.iter()) {
                    if (identityHex(v.voterId) === identity) {
                        const pId = (typeof v.pollId === 'bigint' ? v.pollId : BigInt(v.pollId ?? 0)).toString();
                        votesMap[pId] = String(v.optionId ?? '');
                    }
                }
                setVotedOptionByPollId(votesMap);
            }

            const qList: StreamQuestionItem[] = [];
            for (const q of connection.db.streamQuestion.iter()) {
                const sId = (typeof q.streamId === 'bigint' ? q.streamId : BigInt(q.streamId ?? 0)).toString();
                if (sId !== activeStreamStr) continue;
                const qIdBigInt = typeof q.id === 'bigint' ? q.id : BigInt(q.id ?? 0);
                const authorId = identityHex(q.authorId);
                const rawStatus = String(q.status ?? 'pending');
                const status =
                    rawStatus === 'highlighted' || rawStatus === 'answered' || rawStatus === 'hidden'
                        ? rawStatus
                        : 'pending';
                qList.push({
                    id: qIdBigInt.toString(),
                    idBigInt: qIdBigInt,
                    streamId: sId,
                    authorId,
                    authorName: profilesById.get(authorId) ?? `Visitante ${authorId.slice(0, 6)}`,
                    body: String(q.body ?? ''),
                    upvotes: Number(q.upvotes ?? 0),
                    status,
                    createdAt: microsToMs(q.createdAt),
                });
            }
            qList.sort((a, b) => {
                if (a.status === 'highlighted' && b.status !== 'highlighted') return -1;
                if (b.status === 'highlighted' && a.status !== 'highlighted') return 1;
                return b.createdAt - a.createdAt;
            });
            setQuestions(qList);

            const msgList: StreamChatMessageItem[] = [];
            if (connection.db.streamChatMessage) {
                for (const m of connection.db.streamChatMessage.iter()) {
                    if (String(m.roomKey ?? '') !== resolvedRoomKey) continue;
                    const mIdBigInt = typeof m.id === 'bigint' ? m.id : BigInt(m.id ?? 0);
                    msgList.push({
                        id: mIdBigInt.toString(),
                        idBigInt: mIdBigInt,
                        roomKey: String(m.roomKey ?? ''),
                        senderId: identityHex(m.senderId),
                        senderName: String(m.senderName ?? 'Visitante'),
                        body: String(m.body ?? ''),
                        createdAt: microsToMs(m.createdAt),
                    });
                }
                msgList.sort((a, b) => a.createdAt - b.createdAt);
            }
            setChatMessages(msgList);

            let viewers = 0;
            if (connection.db.streamViewerPresence) {
                for (const v of connection.db.streamViewerPresence.iter()) {
                    if (String(v.roomKey ?? '') === resolvedRoomKey) {
                        viewers += 1;
                    }
                }
            }
            setActiveViewerCount(Math.max(1, viewers));
        };

        const handleReactionEvent = (_ctx: unknown, row: any) => {
            if (cancelled) return;
            const sId = (typeof row.streamId === 'bigint' ? row.streamId : BigInt(row.streamId ?? 0)).toString();
            if (sId !== activeStreamStr) return;
            const key = String(row.emojiKey ?? '') as ReactionEmojiKey;
            spawnBubble(sId, key);
        };

        let initialSyncDone = false;
        let rafId: number | null = null;

        const scheduleInteractiveSync = () => {
            if (cancelled || !initialSyncDone) return;
            if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
                if (rafId !== null) return;
                rafId = window.requestAnimationFrame(() => {
                    rafId = null;
                    syncInteractiveState();
                });
            } else {
                syncInteractiveState();
            }
        };

        const queries: any[] = [
            tables.streamReactionEvent,
            tables.streamQuestion.where((r) => r.streamId.eq(activeStreamIdBigInt)),
            tables.streamChatMessage.where((r) => r.roomKey.eq(resolvedRoomKey)),
            tables.streamViewerPresence.where((r) => r.roomKey.eq(resolvedRoomKey)),
        ];
        if (connection.identity) {
            const currentId = connection.identity;
            queries.push(tables.streamPollVote.where((r) => r.voterId.eq(currentId)));
        }

        let sub: SubscriptionHandle | null = null;
        try {
            sub = connection
                .subscriptionBuilder()
                .onApplied(() => {
                    if (cancelled) return;
                    initialSyncDone = true;
                    syncInteractiveState();
                })
                .subscribe(queries);
        } catch {
            /* ignore closed socket during subscribe */
        }

        connection.db.streamReactionEvent.onInsert(handleReactionEvent);
        connection.db.streamPollVote.onInsert(scheduleInteractiveSync);
        connection.db.streamPollVote.onDelete(scheduleInteractiveSync);
        connection.db.streamQuestion.onInsert(scheduleInteractiveSync);
        connection.db.streamQuestion.onUpdate(scheduleInteractiveSync);
        connection.db.streamQuestion.onDelete(scheduleInteractiveSync);
        connection.db.streamChatMessage?.onInsert(scheduleInteractiveSync);
        connection.db.streamChatMessage?.onDelete(scheduleInteractiveSync);
        connection.db.streamViewerPresence?.onInsert(scheduleInteractiveSync);
        connection.db.streamViewerPresence?.onUpdate(scheduleInteractiveSync);
        connection.db.streamViewerPresence?.onDelete(scheduleInteractiveSync);

        // Registrar presencia independiente de Luciérnagas + heartbeat periódico
        const sendPresence = () => {
            if (cancelled) return;
            void connection.reducers.joinStreamPresence?.({ roomKey: resolvedRoomKey }).catch(() => {
                /* ignore transient presence errors */
            });
        };
        sendPresence();
        const presenceInterval = setInterval(sendPresence, 45_000);

        syncInteractiveState();

        return () => {
            cancelled = true;
            if (rafId !== null && typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') {
                window.cancelAnimationFrame(rafId);
                rafId = null;
            }
            clearInterval(presenceInterval);
            void connection.reducers.leaveStreamPresence?.({}).catch(() => {
                /* ignore disconnect cleanup */
            });
            connection.db.streamReactionEvent.removeOnInsert(handleReactionEvent);
            connection.db.streamPollVote.removeOnInsert(scheduleInteractiveSync);
            connection.db.streamPollVote.removeOnDelete(scheduleInteractiveSync);
            connection.db.streamQuestion.removeOnInsert(scheduleInteractiveSync);
            connection.db.streamQuestion.removeOnUpdate(scheduleInteractiveSync);
            connection.db.streamQuestion.removeOnDelete(scheduleInteractiveSync);
            connection.db.streamChatMessage?.removeOnInsert(scheduleInteractiveSync);
            connection.db.streamChatMessage?.removeOnDelete(scheduleInteractiveSync);
            connection.db.streamViewerPresence?.removeOnInsert(scheduleInteractiveSync);
            connection.db.streamViewerPresence?.removeOnUpdate(scheduleInteractiveSync);
            connection.db.streamViewerPresence?.removeOnDelete(scheduleInteractiveSync);
            try {
                if (sub && !sub.isEnded()) sub.unsubscribe();
            } catch {
                /* ignore */
            }
        };
    }, [connection, isConnected, activeStreamIdBigInt, chatRoomKey, identity, spawnBubble]);

    const sendReaction = useCallback(
        (stream: StreamItem, key: ReactionEmojiKey): boolean => {
            const meta = REACTION_BY_KEY.get(key);
            if (!meta || !stream.id || stream.sessionIdBigInt === undefined) return false;

            const now = Date.now();
            recentClicksRef.current = recentClicksRef.current.filter(
                (ts) => now - ts < BURST_WINDOW_MS
            );
            if (recentClicksRef.current.length >= MAX_CLICKS_PER_WINDOW) {
                return false;
            }
            recentClicksRef.current.push(now);

            if (connection && isConnected) {
                void connection.reducers
                    .sendStreamReaction({
                        streamId: stream.sessionIdBigInt,
                        emojiKey: key,
                    })
                    .catch(() => {
                        /* rate-limit o error de red */
                    });
                return true;
            }
            return false;
        },
        [connection, isConnected]
    );

    const getReactionCounts = useCallback(
        (stream: StreamItem): Record<ReactionEmojiKey, number> => {
            const persisted = stream.initialReactions ?? {};
            const out = {} as Record<ReactionEmojiKey, number>;
            for (const item of STREAM_REACTIONS) {
                out[item.key] = persisted[item.key] ?? 0;
            }
            return out;
        },
        []
    );

    const getFloatingForStream = useCallback(
        (streamId: string): FloatingReactionEvent[] =>
            floatingReactions.filter((item) => item.streamId === streamId),
        [floatingReactions]
    );

    const getHypeLevel = useCallback(
        (stream: StreamItem): number => {
            const dynamicHype = hypeByStream[stream.id];
            if (typeof dynamicHype === 'number') return dynamicHype;
            return stream.status === 'live' ? 28 : 8;
        },
        [hypeByStream]
    );

    const votePoll = useCallback(
        async (pollId: string, optionId: string) => {
            if (!connection || !isConnected) return;
            let parsedPollId: bigint;
            try {
                parsedPollId = BigInt(pollId);
            } catch {
                return;
            }
            await connection.reducers.voteStreamPoll({
                pollId: parsedPollId,
                optionId,
            });
        },
        [connection, isConnected]
    );

    const createPoll = useCallback(
        async (streamId: bigint, question: string, labels: string[]) => {
            if (!connection || !isConnected) throw new Error('No hay conexión activa con SpacetimeDB.');
            const options = labels
                .map((l) => l.trim())
                .filter(Boolean)
                .map((label, idx) => ({ id: `opt-${idx + 1}`, label, votes: 0 }));
            await connection.reducers.createStreamPoll({
                streamId,
                question: question.trim(),
                optionsJson: JSON.stringify(options),
            });
        },
        [connection, isConnected]
    );

    const closePoll = useCallback(
        async (pollId: bigint) => {
            if (!connection || !isConnected) return;
            await connection.reducers.closeStreamPoll({ pollId });
        },
        [connection, isConnected]
    );

    const submitQuestion = useCallback(
        async (streamId: bigint, body: string) => {
            if (!connection || !isConnected) throw new Error('No hay conexión activa con SpacetimeDB.');
            await connection.reducers.submitStreamQuestion({
                streamId,
                body: body.trim(),
            });
        },
        [connection, isConnected]
    );

    const moderateQuestion = useCallback(
        async (questionId: bigint, status: 'pending' | 'highlighted' | 'answered' | 'hidden') => {
            if (!connection || !isConnected) return;
            await connection.reducers.moderateStreamQuestion({
                questionId,
                status,
            });
        },
        [connection, isConnected]
    );

    const sendChatMessage = useCallback(
        async (roomKey: string, body: string) => {
            if (!connection || !isConnected) throw new Error('No hay conexión activa con SpacetimeDB.');
            await connection.reducers.sendStreamChatMessage({
                roomKey,
                body: body.trim(),
            });
            if (!isChatPrivileged) {
                setChatCooldownUntilMs(Date.now() + STREAM_CHAT_RATE_LIMIT_SECONDS * 1000);
            }
        },
        [connection, isConnected, isChatPrivileged]
    );

    const deleteChatMessage = useCallback(
        async (messageId: bigint) => {
            if (!connection || !isConnected) return;
            await connection.reducers.deleteStreamChatMessage({ messageId });
        },
        [connection, isConnected]
    );

    const getPollOptions = useCallback(
        (poll: StreamPoll): StreamPollOption[] => poll.options,
        []
    );

    return {
        sendReaction,
        getReactionCounts,
        getFloatingForStream,
        getHypeLevel,
        votePoll,
        createPoll,
        closePoll,
        votedOptionByPollId,
        getPollOptions,
        questions,
        submitQuestion,
        moderateQuestion,
        chatMessages,
        chatCooldownSeconds,
        activeViewerCount,
        sendChatMessage,
        deleteChatMessage,
    };
}
