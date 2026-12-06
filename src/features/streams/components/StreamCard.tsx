import { route } from 'preact-router';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faCalendarDays,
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
    const categoryMeta = getStreamCategoryMeta(stream.category);
    const statusInfo = STATUS_LABELS[stream.status];

    return (
        <article
            className={`group rounded-2xl border overflow-hidden flex flex-col bg-base-200/85 transition-all shadow-lg ${
                isActive
                    ? 'border-accent-teal ring-1 ring-accent-teal/40'
                    : 'border-surface-700 hover:border-surface-400/60'
            }`}
        >
            {/* 16:9 Card Header */}
            <div
                className={`relative aspect-video w-full p-3.5 flex flex-col justify-between bg-gradient-to-br ${
                    stream.thumbnailGradient || 'from-base-300 via-base-200 to-base-100'
                }`}
            >
                <div className="flex items-start justify-between gap-2">
                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-black tracking-wide ${statusInfo.classes}`}>
                        {statusInfo.label}
                    </span>
                    <StreamPlatformBadge platform={stream.platform} size="sm" />
                </div>

                <div className="flex items-end justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                        {stream.isHighlighted && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-brand-gold/20 border border-brand-gold/40 text-brand-gold text-[10px] font-bold">
                                <FontAwesomeIcon icon={faStar} className="text-[9px]" aria-hidden="true" />
                                Destacado
                            </span>
                        )}
                        <span className="px-2 py-0.5 rounded-md bg-base-100/75 border border-surface-700 text-[10px] font-bold text-base-content/85">
                            {categoryMeta.shortLabel}
                        </span>
                    </div>

                    {stream.status === 'live' && typeof stream.viewerCount === 'number' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-base-100/80 text-[11px] font-mono font-bold text-white">
                            <FontAwesomeIcon icon={faEye} className="text-[10px] text-brand-red" aria-hidden="true" />
                            {stream.viewerCount}
                        </span>
                    )}
                </div>
            </div>

            {/* Card Body */}
            <div className="p-4 flex-1 flex flex-col gap-3">
                {stream.tournament && (
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-brand-gold">
                        <FontAwesomeIcon icon={faTrophy} className="text-[10px]" aria-hidden="true" />
                        <span className="truncate">
                            {stream.tournament.name} · {stream.tournament.stage}
                        </span>
                    </div>
                )}

                <div className="space-y-1">
                    <h3 className="text-base font-black text-white leading-snug line-clamp-2">
                        {stream.title}
                    </h3>
                    <p className="text-xs text-base-content/65">
                        {stream.streamer.displayName}{' '}
                        <span className="font-mono text-accent-teal">@{stream.streamer.handle}</span>
                    </p>
                </div>

                <p className="text-xs text-base-content/70 line-clamp-2 leading-relaxed">
                    {stream.description}
                </p>

                {stream.scheduledStartAt && stream.status === 'scheduled' && (
                    <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-brand-gold">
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
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-base-300/60 hover:bg-base-300 border border-surface-700 text-[11px] font-bold text-accent-teal transition-colors cursor-pointer"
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
                        className={`flex-1 inline-flex items-center justify-center gap-2 min-h-9 px-3 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                            isActive
                                ? 'bg-accent-teal text-surface-950'
                                : 'bg-base-300/75 hover:bg-accent-teal hover:text-surface-950 text-white'
                        }`}
                    >
                        <FontAwesomeIcon icon={faPlay} className="text-[10px]" aria-hidden="true" />
                        <span>{isActive ? 'En escenario' : 'Ver en escenario'}</span>
                    </button>

                    {!isActive && onAddToCoStream && (
                        <button
                            type="button"
                            aria-pressed={isCoStreamActive}
                            onClick={() => onAddToCoStream(stream)}
                            className={`inline-flex items-center justify-center gap-1.5 min-h-9 px-3 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                                isCoStreamActive
                                    ? 'border-accent-teal/55 bg-accent-teal/15 text-accent-teal'
                                    : 'border-surface-700 bg-base-100/70 hover:border-accent-teal/50 text-base-content/85 hover:text-white'
                            }`}
                        >
                            <FontAwesomeIcon icon={faLayerGroup} className="text-[10px]" aria-hidden="true" />
                            <span>{isCoStreamActive ? 'En Co-Stream' : '+ Co-Stream'}</span>
                        </button>
                    )}

                    {canToggleHighlight && onToggleHighlight && (
                        <button
                            type="button"
                            onClick={() => onToggleHighlight(stream)}
                            aria-label={stream.isHighlighted ? 'Quitar de destacados' : 'Destacar stream'}
                            title={stream.isHighlighted ? 'Quitar de destacados' : 'Destacar stream'}
                            className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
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
                            className="w-9 h-9 rounded-xl border border-surface-700 bg-base-300/50 text-base-content/60 hover:text-brand-red hover:border-brand-red/40 flex items-center justify-center transition-colors cursor-pointer"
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
