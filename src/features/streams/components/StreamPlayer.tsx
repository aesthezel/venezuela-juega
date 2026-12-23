import { useEffect, useState } from 'preact/hooks';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faArrowUpRightFromSquare,
    faCheck,
    faCompress,
    faCopy,
    faExpand,
    faPlay,
    faTriangleExclamation,
    faVolumeXmark,
} from '@fortawesome/free-solid-svg-icons';
import type { ParsedStreamUrl, StreamItem } from '../types';
import { getStreamKindLabel, getStreamPlatformMeta } from '../urlParser';
import StreamPlatformBadge from './StreamPlatformBadge';

interface StreamPlayerProps {
    stream: StreamItem;
    parsed: ParsedStreamUrl | null;
    isTheater: boolean;
    onToggleTheater: () => void;
    autoEmbed?: boolean;
    slotLabel?: string;
    isMutedByDefault?: boolean;
    minFrameClass?: string;
    shareUrlOverride?: string;
    hideTheaterButton?: boolean;
}

const STATUS_BADGE_MAP: Record<StreamItem['status'], { label: string; classes: string; pulse?: boolean }> = {
    live: {
        label: 'En vivo',
        classes: 'bg-brand-red/20 text-brand-red border-brand-red/40',
        pulse: true,
    },
    scheduled: {
        label: 'Programado',
        classes: 'bg-brand-gold/15 text-brand-gold border-brand-gold/40',
    },
    vod: {
        label: 'VOD',
        classes: 'bg-brand-blue/20 text-brand-blue border-brand-blue/40',
    },
    offline: {
        label: 'Offline',
        classes: 'bg-base-300 text-base-content/60 border-surface-700',
    },
};

const StreamPlayer = ({
    stream,
    parsed,
    isTheater,
    onToggleTheater,
    autoEmbed = false,
    slotLabel,
    isMutedByDefault = false,
    minFrameClass = '',
    shareUrlOverride,
    hideTheaterButton = false,
}: StreamPlayerProps) => {
    const [isEmbedMounted, setIsEmbedMounted] = useState<boolean>(() =>
        Boolean(autoEmbed || (!stream.isDemoStub && parsed?.embeddable))
    );
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        setIsEmbedMounted(Boolean(autoEmbed || (!stream.isDemoStub && parsed?.embeddable)));
    }, [stream.id, stream.url, autoEmbed, stream.isDemoStub, parsed?.embeddable]);

    const platformMeta = getStreamPlatformMeta(stream.platform);
    const statusInfo = STATUS_BADGE_MAP[stream.status];
    const externalUrl = parsed?.canonicalUrl ?? stream.url;

    const handleCopyShareLink = async () => {
        if (typeof window === 'undefined') return;
        const shareUrl =
            shareUrlOverride ||
            `${window.location.origin}/streams/${encodeURIComponent(stream.slug)}`;
        try {
            if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(shareUrl);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
            }
        } catch {
            /* ignore clipboard restrictions */
        }
    };

    return (
        <div className="space-y-3">
            {/* Control Strip (always outside the iframe) */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <div className="flex flex-wrap items-center gap-2">
                    {slotLabel && (
                        <span className="px-2.5 py-0.5 rounded-full border border-accent-teal/40 bg-accent-teal/15 text-accent-teal text-xs font-semibold">
                            {slotLabel}
                        </span>
                    )}
                    <StreamPlatformBadge platform={stream.platform} size="sm" />
                    <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-xs font-bold ${statusInfo.classes}`}
                    >
                        {statusInfo.pulse && (
                            <span className="relative flex h-2 w-2" aria-hidden="true">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-brand-red opacity-75" />
                                <span className="relative inline-flex rounded-full h-2 w-2 bg-brand-red" />
                            </span>
                        )}
                        {statusInfo.label}
                    </span>
                    {isMutedByDefault && (
                        <span
                            title="Silenciado inicialmente para evitar eco entre streams"
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-surface-700 bg-base-200 text-xs font-semibold text-base-content/75"
                        >
                            <FontAwesomeIcon icon={faVolumeXmark} className="text-xs text-brand-gold" aria-hidden="true" />
                            <span>Silenciado</span>
                        </span>
                    )}
                    {parsed && (
                        <span className="text-xs text-base-content/60 font-medium">
                            {getStreamKindLabel(parsed.kind)} · <span className="font-mono text-base-content/80">{parsed.displayIdentifier}</span>
                        </span>
                    )}
                </div>

                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={handleCopyShareLink}
                        className="inline-flex items-center gap-1.5 min-h-11 px-3 rounded-vj-sm border border-surface-700 bg-base-200/80 hover:bg-base-300 text-xs font-bold text-base-content/85 hover:text-white transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal"
                    >
                        <FontAwesomeIcon icon={copied ? faCheck : faCopy} className={copied ? 'text-accent-teal' : ''} aria-hidden="true" />
                        <span>{copied ? 'Copiado' : 'Compartir enlace'}</span>
                    </button>

                    <a
                        href={externalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 min-h-11 px-3 rounded-vj-sm border border-surface-700 bg-base-200/80 hover:bg-base-300 text-xs font-bold text-base-content/85 hover:text-white transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal"
                    >
                        <span>Abrir en {platformMeta.label}</span>
                        <FontAwesomeIcon icon={faArrowUpRightFromSquare} className="text-xs" aria-hidden="true" />
                    </a>

                    {!hideTheaterButton && (
                        <button
                            type="button"
                            onClick={onToggleTheater}
                            aria-pressed={isTheater}
                            className={`inline-flex items-center gap-1.5 min-h-11 px-3 rounded-vj-sm border text-xs font-bold transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal ${
                                isTheater
                                    ? 'border-accent-teal/50 bg-accent-teal/15 text-accent-teal'
                                    : 'border-surface-700 bg-base-200/80 hover:bg-base-300 text-base-content/85 hover:text-white'
                            }`}
                        >
                            <FontAwesomeIcon icon={isTheater ? faCompress : faExpand} aria-hidden="true" />
                            <span className="hidden sm:inline">{isTheater ? 'Salir de teatro' : 'Modo teatro'}</span>
                        </button>
                    )}
                </div>
            </div>

            {/* 16:9 Stage Frame (zero overlays on top of embedded iframes) */}
            <div
                data-testid="stream-player-frame"
                className={`relative aspect-video w-full rounded-vj overflow-hidden border border-surface-700 bg-base-100 shadow-2xl ${minFrameClass}`}
            >
                {!parsed ? (
                    <div className="w-full h-full flex flex-col items-center justify-center text-center p-6 gap-4 bg-base-200">
                        <FontAwesomeIcon icon={faTriangleExclamation} className="text-3xl text-brand-gold" aria-hidden="true" />
                        <div className="space-y-1 max-w-md">
                            <h3 className="text-lg font-semibold text-white">No pudimos interpretar la URL del stream</h3>
                            <p className="text-xs sm:text-sm text-base-content/70">
                                Verifica que el enlace pertenezca a YouTube, Twitch o Kick.
                            </p>
                        </div>
                    </div>
                ) : !parsed.embeddable ? (
                    <div className="w-full h-full flex flex-col items-center justify-center text-center p-6 sm:p-10 gap-4 bg-gradient-to-br from-base-200 via-base-100 to-base-300">
                        <StreamPlatformBadge platform={parsed.platform} size="md" />
                        <div className="space-y-2 max-w-lg">
                            <h3 className="text-lg sm:text-xl font-semibold text-white">
                                Esta URL requiere resolución o reproducción externa
                            </h3>
                            <p className="text-xs sm:text-sm text-base-content/75 leading-relaxed">
                                {parsed.unavailableReason}
                            </p>
                        </div>
                        <div className="flex flex-wrap items-center justify-center gap-3">
                            <a
                                href={parsed.canonicalUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="btn btn-primary btn-sm rounded-vj-sm font-bold gap-2 min-h-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal"
                            >
                                <span>Abrir en {platformMeta.label}</span>
                                <FontAwesomeIcon icon={faArrowUpRightFromSquare} className="text-xs" aria-hidden="true" />
                            </a>
                        </div>
                    </div>
                ) : isEmbedMounted && parsed.embedUrl ? (
                    <iframe
                        key={parsed.embedUrl}
                        src={parsed.embedUrl}
                        title={`Reproductor de ${stream.title}`}
                        className="w-full h-full border-0"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                        allowFullScreen
                        referrerPolicy="strict-origin-when-cross-origin"
                    />
                ) : (
                    <div
                        className={`w-full h-full flex flex-col justify-between p-5 sm:p-8 bg-gradient-to-br ${
                            stream.thumbnailGradient || 'from-base-300 via-base-200 to-base-100'
                        }`}
                    >
                        <div className="flex items-start justify-between gap-4">
                            <div className="space-y-2 max-w-2xl">
                                <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-base-100/75 border border-surface-700 text-xs font-bold text-base-content/85">
                                    Vista previa del escenario · Embed bajo demanda
                                </span>
                                <h3 className="text-xl sm:text-3xl font-semibold text-white leading-tight text-balance">
                                    {stream.title}
                                </h3>
                                <p className="text-xs sm:text-sm text-base-content/80 max-w-xl line-clamp-2">
                                    {stream.description}
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-white/10">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-vj-sm bg-base-100/80 border border-surface-700 flex items-center justify-center font-semibold text-accent-teal">
                                    {stream.streamer.displayName.charAt(0).toUpperCase()}
                                </div>
                                <div>
                                    <p className="text-sm font-bold text-white leading-tight">
                                        {stream.streamer.displayName}
                                    </p>
                                    <p className="text-xs text-base-content/65 font-mono">
                                        @{stream.streamer.handle}
                                    </p>
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2.5">
                                <button
                                    type="button"
                                    onClick={() => setIsEmbedMounted(true)}
                                    className="inline-flex items-center gap-2 min-h-11 px-5 rounded-vj-sm bg-accent-teal text-surface-950 font-semibold text-sm hover:brightness-110 shadow-lg transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal"
                                >
                                    <FontAwesomeIcon icon={faPlay} aria-hidden="true" />
                                    <span>Cargar reproductor embed</span>
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default StreamPlayer;
