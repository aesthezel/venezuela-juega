import { useEffect, useMemo, useState } from 'preact/hooks';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faArrowRight,
    faEye,
    faGamepad,
    faTowerBroadcast,
} from '@fortawesome/free-solid-svg-icons';
import type { Game } from '@/types';
import { useStreamsFeed } from '@/features/streams/hooks/useStreamsFeed';
import StreamPlatformBadge from '@/features/streams/components/StreamPlatformBadge';
import { parseStreamUrl } from '@/features/streams/urlParser';
import { getStreamCategoryMeta, type StreamItem } from '@/features/streams/types';
import { selectHomeLiveStreams } from '../homeData';

interface HomeLiveStreamsSectionProps {
    games: Game[];
    onNavigate: (path: string) => void;
}

function resolveStreamCover(stream: StreamItem, gamesBySlug: Map<string, Game>): string {
    if (stream.gameSlug) {
        const linked = gamesBySlug.get(stream.gameSlug.toLowerCase());
        const linkedCover = linked?.imageHero || linked?.imageCover || linked?.imageUrl;
        if (linkedCover) return linkedCover;
    }
    const parsed = parseStreamUrl(stream.url);
    if (
        parsed?.platform === 'youtube' &&
        (parsed.kind === 'live-video' || parsed.kind === 'vod') &&
        parsed.channelOrId
    ) {
        return `https://i.ytimg.com/vi/${parsed.channelOrId}/hqdefault.jpg`;
    }
    return '';
}

const LiveStreamTile = ({
    stream,
    coverSrc,
    singleLayout,
    onNavigate,
}: {
    stream: StreamItem;
    coverSrc: string;
    singleLayout: boolean;
    onNavigate: (path: string) => void;
}) => {
    const [imgError, setImgError] = useState(false);
    const categoryMeta = getStreamCategoryMeta(stream.category);
    const viewers = stream.viewerCount ?? stream.siteViewerCount ?? 0;

    useEffect(() => {
        setImgError(false);
    }, [coverSrc]);

    return (
        <button
            type="button"
            onClick={() => onNavigate(`/streams/${stream.slug}`)}
            className={`group text-left rounded-vj border border-vj-hairline hover:border-vj-border bg-vj-surface overflow-hidden transition-colors duration-150 cursor-pointer ${
                singleLayout ? 'grid grid-cols-1 md:grid-cols-12' : 'flex flex-col'
            }`}
        >
            <div
                className={`relative overflow-hidden bg-vj-bg-deep ${
                    singleLayout ? 'md:col-span-6 aspect-[16/9] md:aspect-auto md:min-h-[220px]' : 'aspect-[16/9] w-full'
                }`}
            >
                {coverSrc && !imgError ? (
                    <img
                        src={coverSrc}
                        alt={stream.title}
                        loading="lazy"
                        decoding="async"
                        onError={() => setImgError(true)}
                        className="w-full h-full object-cover"
                    />
                ) : (
                    <div className="w-full h-full flex items-center justify-center bg-vj-surface-2">
                        <FontAwesomeIcon
                            icon={faTowerBroadcast}
                            className="text-3xl text-vj-muted"
                            aria-hidden="true"
                        />
                    </div>
                )}

                <div
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-vj-bg-deep/85 via-transparent to-transparent"
                    aria-hidden="true"
                />

                <div className="absolute top-3 left-3 flex items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-vj-red text-vj-ink text-xs font-semibold">
                        <span className="w-1.5 h-1.5 rounded-full bg-vj-ink animate-pulse motion-reduce:animate-none" aria-hidden="true" />
                        En vivo
                    </span>
                    <StreamPlatformBadge platform={stream.platform} variant="pill" size="sm" />
                </div>

                {viewers > 0 && (
                    <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-vj-bg-deep/90 border border-vj-hairline text-xs font-mono font-medium text-vj-text tabular-nums">
                        <FontAwesomeIcon icon={faEye} className="text-xs text-vj-muted" aria-hidden="true" />
                        <span>{viewers.toLocaleString('es-VE')}</span>
                    </span>
                )}
            </div>

            <div
                className={`p-5 flex flex-col justify-between gap-3 ${
                    singleLayout ? 'md:col-span-6 md:p-6' : 'flex-1'
                }`}
            >
                <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs text-vj-muted">
                        <span className="font-medium text-vj-text truncate">
                            {stream.streamer.displayName || stream.streamer.handle}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-vj-bg-deep border border-vj-hairline text-xs font-medium text-vj-text-soft shrink-0">
                            {categoryMeta.shortLabel}
                        </span>
                    </div>

                    <h3
                        className={`font-semibold text-vj-text group-hover:text-vj-yellow transition-colors line-clamp-2 ${
                            singleLayout ? 'text-xl' : 'text-base'
                        }`}
                    >
                        {stream.title}
                    </h3>

                    {singleLayout && stream.description && (
                        <p className="text-sm text-vj-text-soft line-clamp-2">
                            {stream.description}
                        </p>
                    )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-vj-hairline">
                    {stream.gameTitle ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-vj-cyan truncate">
                            <FontAwesomeIcon icon={faGamepad} className="text-xs" aria-hidden="true" />
                            <span className="truncate">{stream.gameTitle}</span>
                        </span>
                    ) : (
                        <span className="text-xs text-vj-muted">Transmisión en directo</span>
                    )}

                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-vj-text group-hover:text-vj-red shrink-0">
                        <span>Ver directo</span>
                        <FontAwesomeIcon
                            icon={faArrowRight}
                            className="text-xs group-hover:translate-x-0.5 transition-transform"
                            aria-hidden="true"
                        />
                    </span>
                </div>
            </div>
        </button>
    );
};

export const HomeLiveStreamsSection = ({
    games,
    onNavigate,
}: HomeLiveStreamsSectionProps) => {
    const { streams, isLoading } = useStreamsFeed({ liveOnly: true });

    const liveStreams = useMemo(() => selectHomeLiveStreams(streams, 3), [streams]);

    const gamesBySlug = useMemo(() => {
        const map = new Map<string, Game>();
        for (const g of games) {
            if (g.slug) map.set(g.slug.toLowerCase(), g);
        }
        return map;
    }, [games]);

    if (isLoading || liveStreams.length === 0) {
        return null;
    }

    const isSingle = liveStreams.length === 1;

    return (
        <section
            aria-labelledby="home-live-streams-heading"
            data-testid="home-live-streams-section"
            className="rounded-vj border border-vj-hairline bg-vj-surface p-5 sm:p-6"
        >
            <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
                <div>
                    <div className="flex items-center gap-2 mb-2">
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-vj-bg-deep border border-vj-hairline text-vj-red text-xs font-mono font-medium tabular-nums">
                            <span
                                className="w-1.5 h-1.5 rounded-full bg-vj-red animate-pulse motion-reduce:animate-none"
                                aria-hidden="true"
                            />
                            {liveStreams.length} en vivo
                        </span>
                    </div>
                    <h2
                        id="home-live-streams-heading"
                        className="text-[length:var(--vj-text-h2)] font-semibold text-vj-text tracking-tight leading-[1.1] text-balance"
                    >
                        En vivo ahora
                    </h2>
                    <p className="text-sm sm:text-base text-vj-text-soft mt-1">
                        Creadores y desarrolladores transmitiendo en tiempo real
                    </p>
                </div>

                <button
                    type="button"
                    onClick={() => onNavigate('/streams')}
                    className="min-h-[40px] px-4 py-2 rounded-vj-sm bg-vj-surface-2 hover:bg-[#2b2e37] border border-vj-border text-sm font-medium text-vj-text flex items-center gap-2 transition-colors cursor-pointer"
                >
                    <span>Ir a Streams</span>
                    <FontAwesomeIcon icon={faArrowRight} className="text-xs text-vj-muted" aria-hidden="true" />
                </button>
            </div>

            <div
                className={
                    isSingle
                        ? 'grid grid-cols-1 gap-4'
                        : 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4'
                }
            >
                {liveStreams.map((stream) => (
                    <LiveStreamTile
                        key={stream.id}
                        stream={stream}
                        coverSrc={resolveStreamCover(stream, gamesBySlug)}
                        singleLayout={isSingle}
                        onNavigate={onNavigate}
                    />
                ))}
            </div>
        </section>
    );
};

export default HomeLiveStreamsSection;
