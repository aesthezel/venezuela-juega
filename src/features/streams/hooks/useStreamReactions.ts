import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import {
    STREAM_REACTIONS,
    type FloatingReactionEvent,
    type ReactionEmojiKey,
    type StreamItem,
    type StreamPoll,
    type StreamPollOption,
} from '../types';

const REACTION_TTL_MS = 2300;
const MAX_ACTIVE_BUBBLES = 24;
const BURST_WINDOW_MS = 2000;
const MAX_CLICKS_PER_WINDOW = 14;

const REACTION_BY_KEY = new Map(STREAM_REACTIONS.map((item) => [item.key, item]));

/**
 * Prototipo de interactividad en tiempo real para reacciones con emojis y encuestas.
 * Mantiene contadores locales + medidor de hype con decaimiento suave, diseñado para
 * delegar mañana a reducers (`sendStreamReaction`, `voteStreamPoll`) en SpacetimeDB.
 */
export function useStreamReactions() {
    const [extraCountsByStream, setExtraCountsByStream] = useState<
        Record<string, Partial<Record<ReactionEmojiKey, number>>>
    >({});
    const [floatingReactions, setFloatingReactions] = useState<FloatingReactionEvent[]>([]);
    const [hypeByStream, setHypeByStream] = useState<Record<string, number>>({});
    const [votedOptionByPollId, setVotedOptionByPollId] = useState<Record<string, string>>({});

    const timersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
    const recentClicksRef = useRef<number[]>([]);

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

    const sendReaction = useCallback((streamId: string, key: ReactionEmojiKey): boolean => {
        const meta = REACTION_BY_KEY.get(key);
        if (!meta || !streamId) return false;

        const now = Date.now();
        recentClicksRef.current = recentClicksRef.current.filter(
            (ts) => now - ts < BURST_WINDOW_MS
        );
        if (recentClicksRef.current.length >= MAX_CLICKS_PER_WINDOW) {
            return false;
        }
        recentClicksRef.current.push(now);

        setExtraCountsByStream((prev) => {
            const currentStreamCounts = prev[streamId] ?? {};
            return {
                ...prev,
                [streamId]: {
                    ...currentStreamCounts,
                    [key]: (currentStreamCounts[key] ?? 0) + 1,
                },
            };
        });

        setHypeByStream((prev) => ({
            ...prev,
            [streamId]: Math.min(100, (prev[streamId] ?? 18) + 9),
        }));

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

        const timerId = setTimeout(() => {
            timersRef.current.delete(timerId);
            setFloatingReactions((prev) => prev.filter((item) => item.id !== bubbleId));
        }, REACTION_TTL_MS);
        timersRef.current.add(timerId);

        return true;
    }, []);

    const getReactionCounts = useCallback(
        (stream: StreamItem): Record<ReactionEmojiKey, number> => {
            const extra = extraCountsByStream[stream.id] ?? {};
            const initial = stream.initialReactions ?? {};
            const out = {} as Record<ReactionEmojiKey, number>;
            for (const item of STREAM_REACTIONS) {
                out[item.key] = (initial[item.key] ?? 0) + (extra[item.key] ?? 0);
            }
            return out;
        },
        [extraCountsByStream]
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

    const votePoll = useCallback((pollId: string, optionId: string) => {
        setVotedOptionByPollId((prev) => {
            if (prev[pollId]) return prev;
            return {
                ...prev,
                [pollId]: optionId,
            };
        });
    }, []);

    const getPollOptions = useCallback(
        (poll: StreamPoll): StreamPollOption[] => {
            const votedId = votedOptionByPollId[poll.id];
            return poll.options.map((opt) => ({
                ...opt,
                votes: opt.votes + (votedId === opt.id ? 1 : 0),
            }));
        },
        [votedOptionByPollId]
    );

    return {
        sendReaction,
        getReactionCounts,
        getFloatingForStream,
        getHypeLevel,
        votePoll,
        votedOptionByPollId,
        getPollOptions,
    };
}
