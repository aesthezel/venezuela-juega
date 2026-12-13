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
            className={`group text-left rounded-vj border border-vj-border-soft hover:border-vj-red/50 bg-vj-surface/85 backdrop-blur-md overflow-hidden transition-all duration-300 cursor-pointer shadow-lg hover:-translate-y-0.5 ${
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
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                ) : (
                    <div
                        className={`w-full h-full flex items-center justify-center bg-gradient-to-br ${
                            stream.thumbnailGradient || 'from-vj-red/25 via-vj-surface to-vj-bg-deep'
                        }`}
                    >
                        <FontAwesomeIcon
                            icon={faTowerBroadcast}
                            className="text-3xl text-vj-muted"
                            aria-hidden="true"
                        />
                    </div>
                )}

                <div
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-vj-bg-deep/90 via-transparent to-vj-bg-deep/35"
                    aria-hidden="true"
                />

                <div className="absolute top-3 left-3 flex items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-vj-sm bg-vj-red text-vj-ink text-xs font-black uppercase tracking-wider shadow">
                        <span className="w-1.5 h-1.5 rounded-full bg-vj-ink animate-pulse motion-reduce:animate-none" aria-hidden="true" />
                        EN VIVO
                    </span>
                    <StreamPlatformBadge platform={stream.platform} variant="pill" size="sm" />
                </div>

                {viewers > 0 && (
                    <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-vj-sm bg-vj-bg-deep/85 border border-vj-border text-xs font-bold text-vj-text backdrop-blur-md">
                        <FontAwesomeIcon icon={faEye} className="text-xs text-vj-red" aria-hidden="true" />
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
                        <span className="font-bold text-vj-text truncate">
                            {stream.streamer.displayName || stream.streamer.handle}
                        </span>
                        <span className="px-2 py-0.5 rounded-vj-sm bg-vj-bg-deep/60 border border-vj-border-soft text-xs font-semibold text-vj-text-soft shrink-0">
                            {categoryMeta.shortLabel}
                        </span>
                    </div>

                    <h3
                        className={`font-black text-vj-text group-hover:text-vj-red transition-colors line-clamp-2 ${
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
            className="rounded-vj border border-vj-red/35 bg-gradient-to-br from-vj-red/[0.09] via-vj-surface to-vj-bg-deep/90 p-5 sm:p-7 shadow-[0_20px_60px_-24px_rgba(255,59,78,0.3)]"
        >
            <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
                <div>
                    <div className="flex items-center gap-2.5 mb-2">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-vj-sm bg-vj-red/20 border border-vj-red/40 text-vj-red text-xs font-black uppercase tracking-wider tabular-nums">
                            <span
                                className="w-1.5 h-1.5 rounded-full bg-vj-red animate-pulse motion-reduce:animate-none"
                                aria-hidden="true"
                            />
                            {liveStreams.length} en vivo
                        </span>
                    </div>
                    <h2
                        id="home-live-streams-heading"
                        className="text-[length:var(--vj-text-h2)] font-black text-vj-text tracking-tight leading-[1.1] text-balance"
                    >
                        En vivo ahora
                    </h2>
                    <p className="text-sm sm:text-base text-vj-text-soft mt-2">
                        Creadores y desarrolladores transmitiendo en tiempo real
                    </p>
                </div>

                <button
                    type="button"
                    onClick={() => onNavigate('/streams')}
                    className="min-h-[44px] px-4 py-2 rounded-vj-sm bg-vj-bg-deep/30 hover:bg-vj-red hover:text-vj-ink border border-vj-border hover:border-vj-red text-xs font-bold text-vj-text flex items-center gap-2 transition-colors cursor-pointer"
                >
                    <span>Ir a Streams</span>
                    <FontAwesomeIcon icon={faArrowRight} className="text-xs" aria-hidden="true" />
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
