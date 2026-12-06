import { useCallback, useMemo, useState } from 'preact/hooks';
import { generateSlug } from '@/utils/gameUtils';
import {
    loadLocalPreviewStreams,
    PREVIEW_STREAMS,
    saveLocalPreviewStreams,
} from '../mockStreams';
import type { AddLocalStreamInput, StreamItem } from '../types';
import { parseStreamUrl } from '../urlParser';

function sortStreamsForFeed(items: StreamItem[]): StreamItem[] {
    const statusWeight: Record<StreamItem['status'], number> = {
        live: 0,
        scheduled: 1,
        vod: 2,
        offline: 3,
    };

    return [...items].sort((a, b) => {
        if (Boolean(a.isLocalCustom) !== Boolean(b.isLocalCustom)) {
            return a.isLocalCustom ? -1 : 1;
        }
        const weightDiff = statusWeight[a.status] - statusWeight[b.status];
        if (weightDiff !== 0) return weightDiff;
        if (a.highlightPriority !== b.highlightPriority) {
            return b.highlightPriority - a.highlightPriority;
        }
        return b.createdAt - a.createdAt;
    });
}

/**
 * Hook de datos para la sección de Streams.
 * Actualmente opera en modo vista previa frontend (`PREVIEW_STREAMS` + `localStorage`),
 * con una interfaz preparada para conectarse a tablas y suscripciones de SpacetimeDB.
 */
export function useStreamsFeed() {
    const [localStreams, setLocalStreams] = useState<StreamItem[]>(() => loadLocalPreviewStreams());

    const streams = useMemo(
        () => sortStreamsForFeed([...localStreams, ...PREVIEW_STREAMS]),
        [localStreams]
    );

    const highlightedStreams = useMemo(() => {
        const flagged = streams.filter((s) => s.isHighlighted);
        if (flagged.length === 0) return streams.slice(0, 1);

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

    const addLocalStream = useCallback((input: AddLocalStreamInput): StreamItem | null => {
        const parsed = parseStreamUrl(input.url);
        if (!parsed) return null;

        const now = Date.now();
        const rawTitle =
            input.title?.trim() ||
            `Stream de ${parsed.displayIdentifier}`;
        const rawStreamer = input.streamerName?.trim() || parsed.displayIdentifier;
        const baseSlug = generateSlug(rawTitle) || `stream-${now}`;
        const isHighlighted = Boolean(input.isHighlighted);

        const nextItem: StreamItem = {
            id: `local-${now}-${Math.random().toString(36).slice(2, 6)}`,
            slug: `${baseSlug}-${String(now).slice(-4)}`,
            title: rawTitle,
            description:
                input.description?.trim() ||
                `Transmisión cargada en modo vista previa desde ${parsed.canonicalUrl}.`,
            url: parsed.canonicalUrl,
            platform: parsed.platform,
            category: input.category ?? 'variety',
            status: parsed.kind === 'vod' || parsed.kind === 'clip' ? 'vod' : 'live',
            isHighlighted,
            highlightPriority: isHighlighted ? 95 : 50,
            highlightBadge: isHighlighted ? 'Destacado Local' : undefined,
            streamer: {
                handle: generateSlug(rawStreamer).replace(/-/g, '_') || 'streamer_ve',
                displayName: rawStreamer,
                roleLabel: 'Vista previa local',
            },
            tags: ['Vista previa', parsed.platform.toUpperCase()],
            gameSlug: input.gameSlug,
            gameTitle: input.gameTitle,
            thumbnailGradient:
                parsed.platform === 'youtube'
                    ? 'from-stream-youtube/30 via-brand-gold/15 to-surface-900'
                    : parsed.platform === 'twitch'
                    ? 'from-stream-twitch/30 via-accent-indigo/20 to-surface-900'
                    : 'from-stream-kick/25 via-accent-teal/20 to-surface-900',
            isDemoStub: false,
            isLocalCustom: true,
            createdAt: now,
        };

        setLocalStreams((prev) => {
            const next = [nextItem, ...prev];
            saveLocalPreviewStreams(next);
            return next;
        });

        return nextItem;
    }, []);

    const removeLocalStream = useCallback((id: string) => {
        setLocalStreams((prev) => {
            const next = prev.filter((item) => item.id !== id);
            saveLocalPreviewStreams(next);
            return next;
        });
    }, []);

    const toggleLocalHighlight = useCallback((id: string) => {
        setLocalStreams((prev) => {
            const next = prev.map((item) =>
                item.id === id
                    ? {
                          ...item,
                          isHighlighted: !item.isHighlighted,
                          highlightPriority: !item.isHighlighted ? 95 : 50,
                          highlightBadge: !item.isHighlighted ? 'Destacado Local' : undefined,
                      }
                    : item
            );
            saveLocalPreviewStreams(next);
            return next;
        });
    }, []);

    return {
        streams,
        highlightedStreams,
        liveCount,
        sourceMode: 'preview' as const,
        addLocalStream,
        removeLocalStream,
        toggleLocalHighlight,
    };
}
