import { useEffect, useMemo, useState } from 'preact/hooks';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faArrowRight,
    faEye,
    faGamepad,
    faRadio,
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
            className={`group text-left rounded-2xl border border-white/10 hover:border-brand-red/50 bg-base-200/80 backdrop-blur-md overflow-hidden transition-all duration-300 cursor-pointer shadow-lg hover:-translate-y-0.5 ${
                singleLayout ? 'grid grid-cols-1 md:grid-cols-12' : 'flex flex-col'
            }`}
        >
            <div
                className={`relative overflow-hidden bg-surface-950 ${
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
                            stream.thumbnailGradient || 'from-brand-red/25 via-surface-900 to-surface-950'
                        }`}
                    >
                        <FontAwesomeIcon
                            icon={faTowerBroadcast}
                            className="text-3xl text-white/40"
                            aria-hidden="true"
                        />
                    </div>
                )}

                <div
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-surface-950/90 via-transparent to-surface-950/35"
                    aria-hidden="true"
                />

                <div className="absolute top-3 left-3 flex items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-brand-red text-white text-[10px] font-black uppercase tracking-wider shadow">
                        <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse motion-reduce:animate-none" aria-hidden="true" />
                        EN VIVO
                    </span>
                    <StreamPlatformBadge platform={stream.platform} variant="pill" size="sm" />
                </div>

                {viewers > 0 && (
                    <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-950/80 border border-white/10 text-[11px] font-bold text-white backdrop-blur-md">
                        <FontAwesomeIcon icon={faEye} className="text-[10px] text-brand-red" aria-hidden="true" />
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
                    <div className="flex items-center justify-between gap-2 text-xs text-base-content/60">
                        <span className="font-bold text-white/90 truncate">
                            {stream.streamer.displayName || stream.streamer.handle}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/10 text-[10px] font-semibold shrink-0">
                            {categoryMeta.shortLabel}
                        </span>
                    </div>

                    <h3
                        className={`font-black text-white group-hover:text-brand-red transition-colors line-clamp-2 ${
                            singleLayout ? 'text-xl' : 'text-base'
                        }`}
                    >
                        {stream.title}
                    </h3>

                    {singleLayout && stream.description && (
                        <p className="text-sm text-base-content/65 line-clamp-2">
                            {stream.description}
                        </p>
                    )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.07]">
                    {stream.gameTitle ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent-teal truncate">
                            <FontAwesomeIcon icon={faGamepad} className="text-[11px]" aria-hidden="true" />
                            <span className="truncate">{stream.gameTitle}</span>
                        </span>
                    ) : (
                        <span className="text-xs text-base-content/50">Transmisión en directo</span>
                    )}

                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-white group-hover:text-brand-red shrink-0">
                        <span>Ver directo</span>
                        <FontAwesomeIcon
                            icon={faArrowRight}
                            className="text-[10px] group-hover:translate-x-0.5 transition-transform"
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
            className="rounded-3xl border border-brand-red/30 bg-gradient-to-br from-brand-red/[0.09] via-base-200/80 to-surface-950/90 p-5 sm:p-7 shadow-[0_20px_60px_-24px_rgba(227,66,98,0.35)]"
        >
            <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
                <div className="flex items-center gap-3">
                    <span className="w-10 h-10 rounded-xl bg-brand-red/20 border border-brand-red/35 text-brand-red flex items-center justify-center shrink-0">
                        <FontAwesomeIcon icon={faRadio} aria-hidden="true" />
                    </span>
                    <div>
                        <div className="flex items-center gap-2.5">
                            <h2
                                id="home-live-streams-heading"
                                className="text-xl sm:text-2xl font-black text-white tracking-tight"
                            >
                                En Vivo Ahora
                            </h2>
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-brand-red/20 border border-brand-red/40 text-brand-red text-xs font-black">
                                <span
                                    className="w-1.5 h-1.5 rounded-full bg-brand-red animate-pulse motion-reduce:animate-none"
                                    aria-hidden="true"
                                />
                                {liveStreams.length} en vivo
                            </span>
                        </div>
                        <p className="text-xs sm:text-sm text-base-content/65">
                            Creadores y desarrolladores transmitiendo en tiempo real
                        </p>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={() => onNavigate('/streams')}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-brand-red hover:text-white border border-white/10 hover:border-brand-red text-xs font-bold text-white flex items-center gap-2 transition-colors cursor-pointer"
                >
                    <span>Ir a Streams</span>
                    <FontAwesomeIcon icon={faArrowRight} className="text-[11px]" aria-hidden="true" />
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
