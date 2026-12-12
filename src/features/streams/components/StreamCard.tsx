import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { route } from 'preact-router';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faCalendarDays,
    faCircleCheck,
    faEye,
    faGamepad,
    faLayerGroup,
    faPlay,
    faStar,
    faTrash,
    faTrophy,
} from '@fortawesome/free-solid-svg-icons';
import type { Game } from '@/types';
import { getStreamCategoryMeta, type StreamItem } from '../types';
import { parseStreamUrl } from '../urlParser';
import StreamPlatformBadge from './StreamPlatformBadge';

interface StreamCardProps {
    stream: StreamItem;
    isActive: boolean;
    isCoStreamActive?: boolean;
    linkedGame?: Game;
    onSelect: (stream: StreamItem) => void;
    onAddToCoStream?: (stream: StreamItem) => void;
    onGameClick?: (game: Game) => void;
    onToggleHighlight?: (stream: StreamItem) => void;
    onDeleteStream?: (stream: StreamItem) => void;
    canToggleHighlight?: boolean;
    canDelete?: boolean;
}

const HOVER_PREVIEW_DELAY_MS = 320;

const STATUS_LABELS: Record<StreamItem['status'], { label: string; classes: string }> = {
    live: { label: 'EN VIVO', classes: 'bg-brand-red text-white' },
    scheduled: { label: 'PRÓXIMO', classes: 'bg-brand-gold text-surface-950' },
    vod: { label: 'VOD', classes: 'bg-brand-blue text-white' },
    offline: { label: 'OFFLINE', classes: 'bg-base-300 text-base-content/75' },
};

const StreamCard = ({
    stream,
    isActive,
    isCoStreamActive = false,
    linkedGame,
    onSelect,
    onAddToCoStream,
    onGameClick,
    onToggleHighlight,
    onDeleteStream,
    canToggleHighlight = false,
    canDelete = false,
}: StreamCardProps) => {
    const [isHoverPreview, setIsHoverPreview] = useState(false);
    const [coverImgError, setCoverImgError] = useState(false);
    const [avatarImgError, setAvatarImgError] = useState(false);
    const hoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const categoryMeta = getStreamCategoryMeta(stream.category);
    const statusInfo = STATUS_LABELS[stream.status];

    const parsedPreview = useMemo(
        () => parseStreamUrl(stream.url, { autoplay: true, muted: true }),
        [stream.url]
    );

    const coverImageUrl = useMemo(() => {
        if (linkedGame?.imageUrl) return linkedGame.imageUrl;
        if (
            parsedPreview?.platform === 'youtube' &&
            (parsedPreview.kind === 'live-video' || parsedPreview.kind === 'vod') &&
            parsedPreview.channelOrId
        ) {
            return `https://i.ytimg.com/vi/${parsedPreview.channelOrId}/hqdefault.jpg`;
        }
        return '';
    }, [linkedGame?.imageUrl, parsedPreview]);

    useEffect(() => {
        setCoverImgError(false);
    }, [coverImageUrl]);

    useEffect(() => {
        setAvatarImgError(false);
    }, [stream.streamer.avatarUrl]);

    useEffect(() => {
        return () => {
            if (hoverTimerRef.current !== null) {
                clearTimeout(hoverTimerRef.current);
                hoverTimerRef.current = null;
            }
        };
    }, []);

    const canMountHoverPreview = Boolean(
        !isActive && parsedPreview?.embeddable && parsedPreview.embedUrl
    );

    const handlePreviewEnter = () => {
        if (!canMountHoverPreview) return;
        if (hoverTimerRef.current !== null) clearTimeout(hoverTimerRef.current);
        hoverTimerRef.current = setTimeout(() => {
            hoverTimerRef.current = null;
            setIsHoverPreview(true);
        }, HOVER_PREVIEW_DELAY_MS);
    };

    const handlePreviewLeave = () => {
        if (hoverTimerRef.current !== null) {
            clearTimeout(hoverTimerRef.current);
            hoverTimerRef.current = null;
        }
        setIsHoverPreview(false);
    };

    const streamerInitial = (stream.streamer.displayName || stream.streamer.handle || 'S')
        .trim()
        .charAt(0)
        .toUpperCase();

    return (
        <article
            className={`group rounded-vj border overflow-hidden flex flex-col bg-base-200/85 transition-all shadow-lg ${
                isActive
                    ? 'border-accent-teal ring-1 ring-accent-teal/40'
                    : 'border-surface-700 hover:border-surface-400/60'
            }`}
        >
            {/* 16:9 Card Header: Game Cover + Hover Live Preview (unmounts iframe on leave, zero overlays while playing) */}
            <div
                data-testid={`stream-card-media-${stream.id}`}
                onMouseEnter={handlePreviewEnter}
                onMouseLeave={handlePreviewLeave}
                className={`relative aspect-video w-full overflow-hidden bg-gradient-to-br ${
                    stream.thumbnailGradient || 'from-base-300 via-base-200 to-base-100'
                }`}
            >
                {isHoverPreview && parsedPreview?.embedUrl ? (
                    <iframe
                        key={parsedPreview.embedUrl}
                        data-testid={`stream-card-preview-iframe-${stream.id}`}
                        src={parsedPreview.embedUrl}
                        title={`Vista previa de ${stream.title}`}
                        className="w-full h-full border-0"
                        allow="autoplay; encrypted-media; picture-in-picture"
                        referrerPolicy="strict-origin-when-cross-origin"
                    />
                ) : (
                    <>
                        {coverImageUrl && !coverImgError && (
                            <img
                                src={coverImageUrl}
                                alt={linkedGame?.title || stream.gameTitle || stream.title}
                                loading="lazy"
                                decoding="async"
                                onError={() => setCoverImgError(true)}
                                className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                            />
                        )}
                        <div
                            className="absolute inset-0 bg-gradient-to-t from-base-100/90 via-base-100/20 to-base-100/65"
                            aria-hidden="true"
                        />

                        <button
                            type="button"
                            aria-label={`Ver transmisión: ${stream.title}`}
                            onClick={() => onSelect(stream)}
                            className="relative z-10 h-full w-full p-3.5 flex flex-col justify-between text-left bg-transparent border-0 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent-teal"
                        >
                            <div className="flex items-start justify-between gap-2">
                                <span
                                    className={`px-2 py-0.5 rounded-md text-xs font-black tracking-wide shadow ${statusInfo.classes}`}
                                >
                                    {statusInfo.label}
                                </span>
                                <StreamPlatformBadge platform={stream.platform} size="sm" />
                            </div>

                            <div className="flex items-end justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-1.5">
                                    {stream.isHighlighted && (
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-brand-gold/25 backdrop-blur-sm border border-brand-gold/45 text-brand-gold text-xs font-bold">
                                            <FontAwesomeIcon icon={faStar} className="text-xs" aria-hidden="true" />
                                            Destacado
                                        </span>
                                    )}
                                    <span className="px-2 py-0.5 rounded-md bg-base-100/80 backdrop-blur-sm border border-surface-700 text-xs font-bold text-base-content/90">
                                        {categoryMeta.shortLabel}
                                    </span>
                                </div>

                                {stream.status === 'live' && typeof stream.viewerCount === 'number' && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-base-100/85 backdrop-blur-sm text-xs font-mono font-bold text-white">
                                        <FontAwesomeIcon icon={faEye} className="text-xs text-brand-red" aria-hidden="true" />
                                        {stream.viewerCount}
                                    </span>
                                )}
                            </div>
                        </button>
                    </>
                )}
            </div>

            {/* Card Body */}
            <div className="p-4 flex-1 flex flex-col gap-3">
                {stream.tournament && (
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-gold">
                        <FontAwesomeIcon icon={faTrophy} className="text-xs" aria-hidden="true" />
                        <span className="truncate">
                            {stream.tournament.name} · {stream.tournament.stage}
                        </span>
                    </div>
                )}

                {/* Streamer Avatar + Title/Handle */}
                <div className="flex items-start gap-3">
                    <div className="relative flex-shrink-0">
                        <div
                            data-testid={`stream-card-avatar-${stream.id}`}
                            className={`w-10 h-10 rounded-full overflow-hidden bg-base-300 flex items-center justify-center text-sm font-black text-accent-teal shadow ${
                                stream.status === 'live'
                                    ? 'ring-2 ring-brand-red/80 ring-offset-2 ring-offset-base-200'
                                    : 'border border-surface-700'
                            }`}
                        >
                            {stream.streamer.avatarUrl && !avatarImgError ? (
                                <img
                                    src={stream.streamer.avatarUrl}
                                    alt={stream.streamer.displayName}
                                    loading="lazy"
                                    onError={() => setAvatarImgError(true)}
                                    className="w-full h-full object-cover"
                                />
                            ) : (
                                <span>{streamerInitial}</span>
                            )}
                        </div>
                        {stream.status === 'live' && (
                            <span
                                className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-brand-red border-2 border-base-200"
                                aria-hidden="true"
                            />
                        )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-0.5">
                        <h3 className="text-sm sm:text-base font-black text-white leading-snug line-clamp-2">
                            {stream.title}
                        </h3>
                        <p className="text-xs text-base-content/70 flex items-center gap-1 flex-wrap">
                            <span className="font-semibold text-base-content/90 truncate">
                                {stream.streamer.displayName}
                            </span>
                            {stream.streamer.isVerified && (
                                <FontAwesomeIcon
                                    icon={faCircleCheck}
                                    className="text-accent-teal text-xs flex-shrink-0"
                                    aria-label="Verificado"
                                />
                            )}
                            <span className="font-mono text-accent-teal truncate">
                                @{stream.streamer.handle}
                            </span>
                        </p>
                    </div>
                </div>

                <p className="text-xs text-base-content/70 line-clamp-2 leading-relaxed">
                    {stream.description}
                </p>

                {stream.scheduledStartAt && stream.status === 'scheduled' && (
                    <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-gold">
                        <FontAwesomeIcon icon={faCalendarDays} aria-hidden="true" />
                        <span>
                            {new Date(stream.scheduledStartAt).toLocaleString('es-VE', {
                                dateStyle: 'medium',
                                timeStyle: 'short',
                            })}
                        </span>
                    </p>
                )}

                {(linkedGame || stream.gameSlug) && (
                    <div>
                        <button
                            type="button"
                            onClick={() =>
                                linkedGame && onGameClick
                                    ? onGameClick(linkedGame)
                                    : route(`/game/${linkedGame?.slug ?? stream.gameSlug}`)
                            }
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 min-h-11 rounded-vj-sm bg-base-300/60 hover:bg-base-300 border border-surface-700 text-xs font-bold text-accent-teal transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal"
                        >
                            <FontAwesomeIcon icon={faGamepad} aria-hidden="true" />
                            <span>{linkedGame?.title || stream.gameTitle || stream.gameSlug}</span>
                        </button>
                    </div>
                )}

                <div className="mt-auto pt-3 border-t border-surface-700/70 flex flex-wrap items-center justify-between gap-2">
                    <button
                        type="button"
                        onClick={() => onSelect(stream)}
                        className={`flex-1 inline-flex items-center justify-center gap-2 min-h-11 px-3 rounded-vj-sm text-xs font-bold transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal ${
                            isActive
                                ? 'bg-accent-teal text-surface-950'
                                : 'bg-base-300/75 hover:bg-accent-teal hover:text-surface-950 text-white'
                        }`}
                    >
                        <FontAwesomeIcon icon={faPlay} className="text-xs" aria-hidden="true" />
                        <span>{isActive ? 'En escenario' : 'Ver en escenario'}</span>
                    </button>

                    {!isActive && onAddToCoStream && (
                        <button
                            type="button"
                            aria-pressed={isCoStreamActive}
                            onClick={() => onAddToCoStream(stream)}
                            className={`inline-flex items-center justify-center gap-1.5 min-h-11 px-3 rounded-vj-sm border text-xs font-bold transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal ${
                                isCoStreamActive
                                    ? 'border-accent-teal/55 bg-accent-teal/15 text-accent-teal'
                                    : 'border-surface-700 bg-base-100/70 hover:border-accent-teal/50 text-base-content/85 hover:text-white'
                            }`}
                        >
                            <FontAwesomeIcon icon={faLayerGroup} className="text-xs" aria-hidden="true" />
                            <span>{isCoStreamActive ? 'En Co-Stream' : '+ Co-Stream'}</span>
                        </button>
                    )}

                    {canToggleHighlight && onToggleHighlight && (
                        <button
                            type="button"
                            onClick={() => onToggleHighlight(stream)}
                            aria-label={stream.isHighlighted ? 'Quitar de destacados' : 'Destacar stream'}
                            title={stream.isHighlighted ? 'Quitar de destacados' : 'Destacar stream'}
                            className={`min-w-11 min-h-11 rounded-vj-sm border flex items-center justify-center transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal ${
                                stream.isHighlighted
                                    ? 'border-brand-gold/50 bg-brand-gold/15 text-brand-gold'
                                    : 'border-surface-700 bg-base-300/50 text-base-content/60 hover:text-white'
                            }`}
                        >
                            <FontAwesomeIcon icon={faStar} className="text-xs" aria-hidden="true" />
                        </button>
                    )}

                    {canDelete && onDeleteStream && (
                        <button
                            type="button"
                            onClick={() => onDeleteStream(stream)}
                            aria-label={`Eliminar ${stream.title}`}
                            title="Eliminar transmisión"
                            className="min-w-11 min-h-11 rounded-vj-sm border border-surface-700 bg-base-300/50 text-base-content/60 hover:text-brand-red hover:border-brand-red/40 flex items-center justify-center transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal"
                        >
                            <FontAwesomeIcon icon={faTrash} className="text-xs" aria-hidden="true" />
                        </button>
                    )}
                </div>
            </div>
        </article>
    );
};

export default StreamCard;
