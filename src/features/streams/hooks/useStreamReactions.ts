import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { useSpacetimeDB } from '@/spacetimedb/connection';
import { tables } from '@/spacetimedb/module_bindings';
import type { SubscriptionHandle } from '@/spacetimedb/module_bindings';
import {
    STREAM_REACTIONS,
    type FloatingReactionEvent,
    type ReactionEmojiKey,
    type StreamItem,
    type StreamPoll,
    type StreamPollOption,
    type StreamQuestionItem,
} from '../types';

const REACTION_TTL_MS = 2300;
const MAX_ACTIVE_BUBBLES = 24;
const BURST_WINDOW_MS = 2000;
const MAX_CLICKS_PER_WINDOW = 14;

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
 * - Suscribe a `stream_reaction_event`, `stream_poll_vote` y `stream_question` para el stream activo.
 * - Delega reacciones, votos de encuestas y preguntas Q&A a reducers de SpacetimeDB.
 * - Mantiene fallback efímero local únicamente para URLs probadas al vuelo sin `sessionIdBigInt`.
 */
export function useStreamReactions(activeStreamIdBigInt: bigint | null = null) {
    const { connection, identity, isConnected } = useSpacetimeDB();

    const [localCountsByStream, setLocalCountsByStream] = useState<
        Record<string, Partial<Record<ReactionEmojiKey, number>>>
    >({});
    const [floatingReactions, setFloatingReactions] = useState<FloatingReactionEvent[]>([]);
    const [hypeByStream, setHypeByStream] = useState<Record<string, number>>({});
    const [votedOptionByPollId, setVotedOptionByPollId] = useState<Record<string, string>>({});
    const [questions, setQuestions] = useState<StreamQuestionItem[]>([]);

    const timersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
    const recentClicksRef = useRef<number[]>([]);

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

    // Suscripción acotada al stream activo (eventos de reacción, votos y preguntas Q&A)
    useEffect(() => {
        if (!connection || !isConnected || activeStreamIdBigInt === null) {
            setQuestions([]);
            return;
        }

        let cancelled = false;
        const activeStreamStr = activeStreamIdBigInt.toString();

        const syncVotesAndQuestions = () => {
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
        };

        const handleReactionEvent = (_ctx: unknown, row: any) => {
            if (cancelled) return;
            const sId = (typeof row.streamId === 'bigint' ? row.streamId : BigInt(row.streamId ?? 0)).toString();
            if (sId !== activeStreamStr) return;
            const key = String(row.emojiKey ?? '') as ReactionEmojiKey;
            spawnBubble(sId, key);
        };

        const queries: any[] = [
            tables.streamReactionEvent,
            tables.streamQuestion.where((r) => r.streamId.eq(activeStreamIdBigInt)),
        ];
        if (connection.identity) {
            const currentId = connection.identity;
            queries.push(tables.streamPollVote.where((r) => r.voterId.eq(currentId)));
        }

        const sub: SubscriptionHandle = connection
            .subscriptionBuilder()
            .onApplied(() => {
                if (!cancelled) syncVotesAndQuestions();
            })
            .subscribe(queries);

        connection.db.streamReactionEvent.onInsert(handleReactionEvent);
        connection.db.streamPollVote.onInsert(syncVotesAndQuestions);
        connection.db.streamPollVote.onDelete(syncVotesAndQuestions);
        connection.db.streamQuestion.onInsert(syncVotesAndQuestions);
        connection.db.streamQuestion.onUpdate(syncVotesAndQuestions);
        connection.db.streamQuestion.onDelete(syncVotesAndQuestions);

        syncVotesAndQuestions();

        return () => {
            cancelled = true;
            connection.db.streamReactionEvent.removeOnInsert(handleReactionEvent);
            connection.db.streamPollVote.removeOnInsert(syncVotesAndQuestions);
            connection.db.streamPollVote.removeOnDelete(syncVotesAndQuestions);
            connection.db.streamQuestion.removeOnInsert(syncVotesAndQuestions);
            connection.db.streamQuestion.removeOnUpdate(syncVotesAndQuestions);
            connection.db.streamQuestion.removeOnDelete(syncVotesAndQuestions);
            try {
                if (!sub.isEnded()) sub.unsubscribe();
            } catch {
                /* ignore */
            }
        };
    }, [connection, isConnected, activeStreamIdBigInt, identity, spawnBubble]);

    const sendReaction = useCallback(
        (stream: StreamItem, key: ReactionEmojiKey): boolean => {
            const meta = REACTION_BY_KEY.get(key);
            if (!meta || !stream.id) return false;

            const now = Date.now();
            recentClicksRef.current = recentClicksRef.current.filter(
                (ts) => now - ts < BURST_WINDOW_MS
            );
            if (recentClicksRef.current.length >= MAX_CLICKS_PER_WINDOW) {
                return false;
            }
            recentClicksRef.current.push(now);

            if (connection && isConnected && stream.sessionIdBigInt !== undefined) {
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

            // Fallback efímero para streams cargados vía probador de URLs
            setLocalCountsByStream((prev) => {
                const currentStreamCounts = prev[stream.id] ?? {};
                return {
                    ...prev,
                    [stream.id]: {
                        ...currentStreamCounts,
                        [key]: (currentStreamCounts[key] ?? 0) + 1,
                    },
                };
            });
            spawnBubble(stream.id, key);
            return true;
        },
        [connection, isConnected, spawnBubble]
    );

    const getReactionCounts = useCallback(
        (stream: StreamItem): Record<ReactionEmojiKey, number> => {
            const extra = localCountsByStream[stream.id] ?? {};
            const persisted = stream.initialReactions ?? {};
            const out = {} as Record<ReactionEmojiKey, number>;
            for (const item of STREAM_REACTIONS) {
                out[item.key] = (persisted[item.key] ?? 0) + (extra[item.key] ?? 0);
            }
            return out;
        },
        [localCountsByStream]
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
            await connection.reducers.voteStreamPoll({
                pollId: BigInt(pollId),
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
    };
}
