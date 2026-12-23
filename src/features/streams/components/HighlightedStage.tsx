import { useEffect, useMemo, useState } from 'preact/hooks';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faArrowRightArrowLeft,
    faArrowUpRightFromSquare,
    faCheck,
    faCircleCheck,
    faCopy,
    faEye,
    faLayerGroup,
    faShieldHalved,
    faStar,
    faTrophy,
    faXmark,
} from '@fortawesome/free-solid-svg-icons';
import type { Game } from '@/types';
import {
    getStreamCategoryMeta,
    type CoStreamLayoutMode,
    type FloatingReactionEvent,
    type ParsedStreamUrl,
    type ReactionEmojiKey,
    type StreamChatMessageItem,
    type StreamCoStreamPreset,
    type StreamItem,
    type StreamPollOption,
    type StreamQuestionItem,
} from '../types';
import StreamParticipationPanel from './StreamParticipationPanel';
import StreamPlatformBadge from './StreamPlatformBadge';
import StreamPlayer from './StreamPlayer';

interface HighlightedStageProps {
    stream: StreamItem;
    highlightedStreams: StreamItem[];
    parsed: ParsedStreamUrl | null;
    isTheater: boolean;
    onToggleTheater: () => void;
    autoEmbed?: boolean;
    coStream?: StreamItem | null;
    coParsed?: ParsedStreamUrl | null;
    coAutoEmbed?: boolean;
    coStreamPresets?: Array<{ preset: StreamCoStreamPreset; primary: StreamItem; secondary: StreamItem }>;
    onSwapCoStream?: () => void;
    onClearCoStream?: () => void;
    onActivateCoStreamPreset?: (primary: StreamItem, secondary: StreamItem, roomId?: string) => void;
    linkedGame?: Game;
    onGameClick?: (game: Game) => void;
    onSelectStream: (stream: StreamItem) => void;
    reactionCounts: Record<ReactionEmojiKey, number>;
    floatingReactions: FloatingReactionEvent[];
    hypeLevel: number;
    onReact: (key: ReactionEmojiKey) => void;
    pollOptions: StreamPollOption[];
    votedOptionId?: string;
    onVotePoll: (pollId: string, optionId: string) => void;
    questions?: StreamQuestionItem[];
    chatMessages?: StreamChatMessageItem[];
    chatCooldownSeconds?: number;
    activeViewerCount?: number;
    chatRoomLabel?: string;
    currentIdentity?: string | null;
    canModerate?: boolean;
    onSendChatMessage?: (body: string) => Promise<void>;
    onDeleteChatMessage?: (messageId: bigint) => Promise<void>;
    onSubmitQuestion?: (body: string) => Promise<void>;
    onModerateQuestion?: (questionId: bigint, status: 'pending' | 'highlighted' | 'answered' | 'hidden') => Promise<void>;
}

const HighlightedStage = ({
    stream,
    highlightedStreams,
    parsed,
    isTheater,
    onToggleTheater,
    autoEmbed,
    coStream = null,
    coParsed = null,
    coAutoEmbed = false,
    coStreamPresets = [],
    onSwapCoStream,
    onClearCoStream,
    onActivateCoStreamPreset,
    linkedGame,
    onGameClick,
    onSelectStream,
    reactionCounts,
    floatingReactions,
    hypeLevel,
    onReact,
    pollOptions,
    votedOptionId,
    onVotePoll,
    questions = [],
    chatMessages = [],
    chatCooldownSeconds = 0,
    activeViewerCount = 1,
    chatRoomLabel,
    currentIdentity = null,
    canModerate = false,
    onSendChatMessage,
    onDeleteChatMessage,
    onSubmitQuestion,
    onModerateQuestion,
}: HighlightedStageProps) => {
    const [isDesktopViewport, setIsDesktopViewport] = useState<boolean>(() =>
        typeof window !== 'undefined' && typeof window.matchMedia === 'function'
            ? window.matchMedia('(min-width: 1024px)').matches
            : true
    );
    const [desktopLayout, setDesktopLayout] = useState<CoStreamLayoutMode>('side-by-side');
    const [mobileCoMode, setMobileCoMode] = useState<'tabs' | 'stack'>('tabs');
    const [mobileActivePov, setMobileActivePov] = useState<'primary' | 'secondary'>('primary');
    const [coShareCopied, setCoShareCopied] = useState(false);

    useEffect(() => {
        if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
        const mq = window.matchMedia('(min-width: 1024px)');
        setIsDesktopViewport(mq.matches);
        const handleChange = (e: MediaQueryListEvent) => setIsDesktopViewport(e.matches);
        if (typeof mq.addEventListener === 'function') {
            mq.addEventListener('change', handleChange);
            return () => mq.removeEventListener('change', handleChange);
        }
        return undefined;
    }, []);

    useEffect(() => {
        if (!coStream) {
            setMobileActivePov('primary');
        }
    }, [coStream]);

    const coShareUrl = useMemo(() => {
        if (!coStream || typeof window === 'undefined') return undefined;
        const primaryUrl = parsed?.canonicalUrl ?? stream.url;
        const secondaryUrl = coParsed?.canonicalUrl ?? coStream.url;
        return `${window.location.origin}/streams?url=${encodeURIComponent(primaryUrl)}&coUrl=${encodeURIComponent(secondaryUrl)}`;
    }, [coStream, parsed?.canonicalUrl, coParsed?.canonicalUrl, stream.url]);

    const handleCopyCoShareLink = async () => {
        if (!coShareUrl) return;
        try {
            if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(coShareUrl);
                setCoShareCopied(true);
                setTimeout(() => setCoShareCopied(false), 2000);
            }
        } catch {
            /* ignore clipboard restrictions */
        }
    };

    const categoryMeta = getStreamCategoryMeta(stream.category);
    const isCoStreamMode = Boolean(coStream);

    const coGridClasses =
        isDesktopViewport && desktopLayout === 'focus'
            ? 'grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-[minmax(0,1.45fr)_minmax(420px,1fr)] gap-4 items-start'
            : 'grid grid-cols-1 lg:grid-cols-2 gap-4 items-start';

    return (
        <section aria-label="Escenario destacado de streams" className="space-y-5">
            {/* Esports Tournament HUD */}
            {stream.tournament && (
                <div className="rounded-vj border border-brand-gold/35 bg-gradient-to-r from-brand-gold/10 via-base-200 to-brand-blue/10 px-4 py-3.5 flex flex-wrap items-center justify-between gap-4 shadow-lg">
                    <div className="flex items-center gap-3 min-w-0">
                        <span className="w-10 h-10 rounded-vj-sm bg-brand-gold/20 border border-brand-gold/40 flex items-center justify-center text-brand-gold flex-shrink-0">
                            <FontAwesomeIcon icon={faTrophy} aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-brand-gold">
                                <span>{stream.tournament.name}</span>
                                <span className="text-base-content/50">·</span>
                                <span className="text-white">{stream.tournament.gameTitle}</span>
                                <span className="px-2 py-0.5 rounded-full bg-brand-gold/15 border border-brand-gold/30 text-xs">
                                    {stream.tournament.stage}
                                </span>
                            </div>
                            <p className="text-sm sm:text-base font-semibold text-white truncate">
                                {stream.tournament.matchLabel || stream.title}
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs">
                        {stream.tournament.prizePool && (
                            <span className="px-3 py-1 rounded-vj-sm bg-base-100/80 border border-surface-700 font-bold text-brand-gold">
                                Premio: {stream.tournament.prizePool}
                            </span>
                        )}
                        <span className="text-base-content/70 font-medium">
                            Organiza: <strong className="text-white">{stream.tournament.organizer}</strong>
                        </span>
                        {stream.tournament.bracketUrl && (
                            <a
                                href={stream.tournament.bracketUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex min-h-11 items-center gap-1.5 px-3 py-1.5 rounded-vj-sm bg-accent-teal/15 border border-accent-teal/40 text-accent-teal font-bold hover:bg-accent-teal/25 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal"
                            >
                                <span>Ver bracket</span>
                                <FontAwesomeIcon icon={faArrowUpRightFromSquare} className="text-xs" aria-hidden="true" />
                            </a>
                        )}
                    </div>
                </div>
            )}

            {isCoStreamMode && coStream ? (
                /* ─── Co-Stream Dual Stage (2 POVs) ─── */
                <div className="space-y-5" data-testid="costream-stage">
                    {/* Co-Stream Control & Compliance Bar */}
                    <div className="rounded-vj border border-accent-teal/40 bg-gradient-to-r from-accent-teal-dark/15 via-base-200 to-base-200 p-4 space-y-3 shadow-lg">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-accent-teal/15 border border-accent-teal/45 text-accent-teal text-xs font-semibold">
                                    <FontAwesomeIcon icon={faLayerGroup} aria-hidden="true" />
                                    Co-Stream activo · 2 POVs
                                </span>
                                <span className="px-2.5 py-0.5 rounded-full bg-base-100/80 border border-surface-700 text-xs font-semibold text-base-content/75">
                                    Consentimiento mutuo verificado
                                </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                                {onSwapCoStream && (
                                    <button
                                        type="button"
                                        onClick={onSwapCoStream}
                                        className="inline-flex items-center gap-1.5 min-h-11 px-3 rounded-vj-sm border border-surface-700 bg-base-100/80 hover:border-accent-teal/50 text-xs font-bold text-white transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal"
                                    >
                                        <FontAwesomeIcon icon={faArrowRightArrowLeft} className="text-accent-teal" aria-hidden="true" />
                                        <span>Intercambiar principal</span>
                                    </button>
                                )}

                                {isDesktopViewport ? (
                                    <div className="inline-flex rounded-vj-sm border border-surface-700 bg-base-100/70 p-0.5" role="group" aria-label="Disposición Co-Stream">
                                        <button
                                            type="button"
                                            aria-pressed={desktopLayout === 'side-by-side'}
                                            onClick={() => setDesktopLayout('side-by-side')}
                                            className={`min-h-11 px-2.5 py-1.5 rounded-vj-sm text-xs font-bold transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal ${
                                                desktopLayout === 'side-by-side'
                                                    ? 'bg-accent-teal text-surface-950'
                                                    : 'text-base-content/75 hover:text-white'
                                            }`}
                                        >
                                            50 / 50
                                        </button>
                                        <button
                                            type="button"
                                            aria-pressed={desktopLayout === 'focus'}
                                            onClick={() => setDesktopLayout('focus')}
                                            className={`min-h-11 px-2.5 py-1.5 rounded-vj-sm text-xs font-bold transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal ${
                                                desktopLayout === 'focus'
                                                    ? 'bg-accent-teal text-surface-950'
                                                    : 'text-base-content/75 hover:text-white'
                                            }`}
                                        >
                                            Enfoque
                                        </button>
                                    </div>
                                ) : (
                                    <div className="inline-flex rounded-vj-sm border border-surface-700 bg-base-100/70 p-0.5" role="group" aria-label="Vista móvil Co-Stream">
                                        <button
                                            type="button"
                                            aria-pressed={mobileCoMode === 'tabs'}
                                            onClick={() => setMobileCoMode('tabs')}
                                            className={`min-h-11 px-2.5 py-1.5 rounded-vj-sm text-xs font-bold transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal ${
                                                mobileCoMode === 'tabs'
                                                    ? 'bg-accent-teal text-surface-950'
                                                    : 'text-base-content/75 hover:text-white'
                                            }`}
                                        >
                                            1 POV por vez
                                        </button>
                                        <button
                                            type="button"
                                            aria-pressed={mobileCoMode === 'stack'}
                                            onClick={() => setMobileCoMode('stack')}
                                            className={`min-h-11 px-2.5 py-1.5 rounded-vj-sm text-xs font-bold transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal ${
                                                mobileCoMode === 'stack'
                                                    ? 'bg-accent-teal text-surface-950'
                                                    : 'text-base-content/75 hover:text-white'
                                            }`}
                                        >
                                            Apilar ambos
                                        </button>
                                    </div>
                                )}

                                {coShareUrl && (
                                    <button
                                        type="button"
                                        onClick={handleCopyCoShareLink}
                                        className="inline-flex items-center gap-1.5 min-h-11 px-3 rounded-vj-sm border border-surface-700 bg-base-100/80 hover:border-accent-teal/50 text-xs font-bold text-white transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal"
                                    >
                                        <FontAwesomeIcon
                                            icon={coShareCopied ? faCheck : faCopy}
                                            className={coShareCopied ? 'text-accent-teal' : ''}
                                            aria-hidden="true"
                                        />
                                        <span>{coShareCopied ? 'Enlace copiado' : 'Copiar enlace Co-Stream'}</span>
                                    </button>
                                )}

                                {onClearCoStream && (
                                    <button
                                        type="button"
                                        onClick={onClearCoStream}
                                        className="inline-flex items-center gap-1.5 min-h-11 px-3 rounded-vj-sm border border-brand-red/40 bg-brand-red/15 hover:bg-brand-red/25 text-xs font-bold text-brand-red transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal"
                                    >
                                        <FontAwesomeIcon icon={faXmark} aria-hidden="true" />
                                        <span>Salir de Co-Stream</span>
                                    </button>
                                )}
                            </div>
                        </div>

                        <p className="text-xs text-base-content/70 flex items-start gap-2 leading-relaxed">
                            <FontAwesomeIcon icon={faShieldHalved} className="text-accent-teal mt-0.5 flex-shrink-0" aria-hidden="true" />
                            <span>
                                El 2.º stream inicia silenciado para evitar eco. Si transmites en Twitch, comparte este enlace fuera de tu chat/overlay de Twitch (guías de simulcasting).
                            </span>
                        </p>
                    </div>

                    {/* Mobile POV Switcher (unmounts inactive iframe to comply with Twitch/YouTube rules) */}
                    {!isDesktopViewport && mobileCoMode === 'tabs' && (
                        <div className="grid grid-cols-2 gap-2" role="tablist" aria-label="Cambiar perspectiva de stream">
                            <button
                                type="button"
                                role="tab"
                                aria-selected={mobileActivePov === 'primary'}
                                onClick={() => setMobileActivePov('primary')}
                                className={`min-h-11 px-3 py-2.5 rounded-vj-sm border text-xs font-bold truncate transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal ${
                                    mobileActivePov === 'primary'
                                        ? 'border-accent-teal bg-accent-teal/15 text-accent-teal'
                                        : 'border-surface-700 bg-base-200 text-base-content/75'
                                }`}
                            >
                                POV 1 · {stream.streamer.displayName}
                            </button>
                            <button
                                type="button"
                                role="tab"
                                aria-selected={mobileActivePov === 'secondary'}
                                onClick={() => setMobileActivePov('secondary')}
                                className={`min-h-11 px-3 py-2.5 rounded-vj-sm border text-xs font-bold truncate transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal ${
                                    mobileActivePov === 'secondary'
                                        ? 'border-accent-teal bg-accent-teal/15 text-accent-teal'
                                        : 'border-surface-700 bg-base-200 text-base-content/75'
                                }`}
                            >
                                POV 2 · {coStream.streamer.displayName}
                            </button>
                        </div>
                    )}

                    {/* Players */}
                    {isDesktopViewport || mobileCoMode === 'stack' ? (
                        <div className={coGridClasses}>
                            <StreamPlayer
                                stream={stream}
                                parsed={parsed}
                                isTheater={false}
                                onToggleTheater={onToggleTheater}
                                autoEmbed={autoEmbed}
                                slotLabel="POV 1 · Principal"
                                minFrameClass="lg:min-h-[300px]"
                                shareUrlOverride={coShareUrl}
                                hideTheaterButton
                            />
                            <StreamPlayer
                                stream={coStream}
                                parsed={coParsed}
                                isTheater={false}
                                onToggleTheater={onToggleTheater}
                                autoEmbed={coAutoEmbed}
                                slotLabel="POV 2 · Secundario"
                                isMutedByDefault
                                minFrameClass="lg:min-h-[300px]"
                                shareUrlOverride={coShareUrl}
                                hideTheaterButton
                            />
                        </div>
                    ) : mobileActivePov === 'primary' ? (
                        <StreamPlayer
                            stream={stream}
                            parsed={parsed}
                            isTheater={false}
                            onToggleTheater={onToggleTheater}
                            autoEmbed={autoEmbed}
                            slotLabel="POV 1 · Principal"
                            shareUrlOverride={coShareUrl}
                            hideTheaterButton
                        />
                    ) : (
                        <StreamPlayer
                            stream={coStream}
                            parsed={coParsed}
                            isTheater={false}
                            onToggleTheater={onToggleTheater}
                            autoEmbed={coAutoEmbed}
                            slotLabel="POV 2 · Secundario"
                            isMutedByDefault
                            shareUrlOverride={coShareUrl}
                            hideTheaterButton
                        />
                    )}

                    {/* Unified Co-Stream Info + Chat/P&R/Participation */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                        <div className="lg:col-span-8 space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                {[
                                    { label: 'POV 1 · Principal', item: stream },
                                    { label: 'POV 2 · Secundario', item: coStream },
                                ].map(({ label, item }) => (
                                    <div
                                        key={`${label}-${item.id}`}
                                        className="rounded-vj border border-surface-700 bg-base-200/85 p-4 space-y-2"
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-xs font-bold text-accent-teal">{label}</span>
                                            <StreamPlatformBadge platform={item.platform} size="sm" />
                                        </div>
                                        <h3 className="text-sm font-semibold text-white line-clamp-1">
                                            {item.title}
                                        </h3>
                                        <p className="text-xs text-base-content/70">
                                            {item.streamer.displayName}{' '}
                                            <span className="font-mono text-accent-teal">@{item.streamer.handle}</span>
                                        </p>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="lg:col-span-4">
                            <StreamParticipationPanel
                                stream={stream}
                                parsed={parsed}
                                coStream={coStream}
                                coParsed={coParsed}
                                linkedGame={linkedGame}
                                onGameClick={onGameClick}
                                pollOptions={pollOptions}
                                votedOptionId={votedOptionId}
                                onVotePoll={onVotePoll}
                                reactionCounts={reactionCounts}
                                floatingReactions={floatingReactions}
                                onReact={onReact}
                                questions={questions}
                                chatMessages={chatMessages}
                                chatCooldownSeconds={chatCooldownSeconds}
                                activeViewerCount={activeViewerCount}
                                chatRoomLabel={chatRoomLabel}
                                currentIdentity={currentIdentity}
                                canModerate={canModerate}
                                onSendChatMessage={onSendChatMessage}
                                onDeleteChatMessage={onDeleteChatMessage}
                                onSubmitQuestion={onSubmitQuestion}
                                onModerateQuestion={onModerateQuestion}
                            />
                        </div>
                    </div>
                </div>
            ) : (
                /* ─── Single Stream 12-column Stage Grid ─── */
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    <div className={`${isTheater ? 'lg:col-span-12' : 'lg:col-span-8'} space-y-4`}>
                        <StreamPlayer
                            stream={stream}
                            parsed={parsed}
                            isTheater={isTheater}
                            onToggleTheater={onToggleTheater}
                            autoEmbed={autoEmbed}
                        />

                        {/* Streamer & Broadcast Details */}
                        <div className="rounded-vj border border-surface-700 bg-base-200/85 p-5 space-y-4">
                            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                                <div className="flex items-start gap-3.5 min-w-0">
                                    <div className="w-12 h-12 rounded-vj bg-base-300 border border-accent-teal/35 flex items-center justify-center text-lg font-semibold text-accent-teal flex-shrink-0">
                                        {stream.streamer.avatarUrl ? (
                                            <img
                                                src={stream.streamer.avatarUrl}
                                                alt={stream.streamer.displayName}
                                                className="w-full h-full object-cover rounded-vj"
                                            />
                                        ) : (
                                            stream.streamer.displayName.charAt(0).toUpperCase()
                                        )}
                                    </div>
                                    <div className="min-w-0 space-y-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <h2 className="text-xl sm:text-2xl font-semibold text-white leading-tight text-balance">
                                                {stream.title}
                                            </h2>
                                            {stream.isHighlighted && (
                                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-brand-gold/15 border border-brand-gold/40 text-brand-gold text-xs font-bold">
                                                    <FontAwesomeIcon icon={faStar} className="text-xs" aria-hidden="true" />
                                                    {stream.highlightBadge || 'Destacado'}
                                                </span>
                                            )}
                                        </div>
                                        <div className="flex flex-wrap items-center gap-2 text-xs text-base-content/75">
                                            <span className="font-bold text-white inline-flex items-center gap-1">
                                                {stream.streamer.displayName}
                                                {stream.streamer.isVerified && (
                                                    <FontAwesomeIcon icon={faCircleCheck} className="text-accent-teal text-xs" aria-label="Verificado" />
                                                )}
                                            </span>
                                            <span className="font-mono text-accent-teal">@{stream.streamer.handle}</span>
                                            {stream.streamer.roleLabel && (
                                                <span className="px-2 py-0.5 rounded-md bg-white/5 border border-surface-700 text-xs">
                                                    {stream.streamer.roleLabel}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2 flex-shrink-0">
                                    <span className="px-3 py-1 rounded-vj-sm bg-base-300/70 border border-surface-700 text-xs font-bold text-base-content/85">
                                        {categoryMeta.label}
                                    </span>
                                    {stream.status === 'live' && typeof stream.viewerCount === 'number' && (
                                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-vj-sm bg-brand-red/15 border border-brand-red/35 text-xs font-mono font-bold text-brand-red">
                                            <FontAwesomeIcon icon={faEye} className="text-xs" aria-hidden="true" />
                                            {stream.viewerCount}
                                        </span>
                                    )}
                                </div>
                            </div>

                            <p className="text-sm text-base-content/75 leading-relaxed text-pretty">
                                {stream.description}
                            </p>

                            {stream.tags.length > 0 && (
                                <div className="flex flex-wrap gap-1.5">
                                    {stream.tags.map((tag) => (
                                        <span
                                            key={tag}
                                            className="px-2.5 py-0.5 rounded-vj-sm bg-base-100/70 border border-surface-700 text-xs font-semibold text-base-content/70"
                                        >
                                            #{tag}
                                        </span>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    <div className={isTheater ? 'lg:col-span-12' : 'lg:col-span-4'}>
                        <StreamParticipationPanel
                            stream={stream}
                            parsed={parsed}
                            linkedGame={linkedGame}
                            onGameClick={onGameClick}
                            pollOptions={pollOptions}
                            votedOptionId={votedOptionId}
                            onVotePoll={onVotePoll}
                            reactionCounts={reactionCounts}
                            floatingReactions={floatingReactions}
                            onReact={onReact}
                            questions={questions}
                            chatMessages={chatMessages}
                            chatCooldownSeconds={chatCooldownSeconds}
                            activeViewerCount={activeViewerCount}
                            chatRoomLabel={chatRoomLabel}
                            currentIdentity={currentIdentity}
                            canModerate={canModerate}
                            onSendChatMessage={onSendChatMessage}
                            onDeleteChatMessage={onDeleteChatMessage}
                            onSubmitQuestion={onSubmitQuestion}
                            onModerateQuestion={onModerateQuestion}
                        />
                    </div>
                </div>
            )}

            {/* Highlighted Streams Switcher Rail */}
            {highlightedStreams.length > 0 && (
                <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                            <FontAwesomeIcon icon={faStar} className="text-brand-gold text-xs" aria-hidden="true" />
                            Highlighted Streams
                        </h3>
                        <span className="text-xs text-base-content/60">
                            Cambia el escenario principal con un clic
                        </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        {highlightedStreams.map((item) => {
                            const selected = item.id === stream.id;
                            return (
                                <button
                                    key={item.id}
                                    type="button"
                                    onClick={() => onSelectStream(item)}
                                    aria-pressed={selected}
                                    className={`min-h-11 text-left p-3.5 rounded-vj border transition-colors cursor-pointer space-y-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal ${
                                        selected
                                            ? 'border-accent-teal bg-accent-teal-dark/15 ring-1 ring-accent-teal/40 shadow-lg'
                                            : 'border-surface-700 bg-base-200/70 hover:bg-base-200 hover:border-surface-400/50'
                                    }`}
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-2">
                                            <StreamPlatformBadge platform={item.platform} variant="icon" size="sm" />
                                            <span className="text-xs font-bold text-brand-gold">
                                                {item.highlightBadge || 'Destacado'}
                                            </span>
                                        </div>
                                        {item.status === 'live' && (
                                            <span className="inline-flex items-center gap-1 text-xs font-bold text-brand-red">
                                                <span className="w-1.5 h-1.5 rounded-full bg-brand-red" aria-hidden="true" />
                                                En vivo
                                            </span>
                                        )}
                                    </div>
                                    <div>
                                        <p className="text-sm font-semibold text-white line-clamp-1">
                                            {item.title}
                                        </p>
                                        <p className="text-xs text-base-content/65 truncate">
                                            {item.streamer.displayName}
                                        </p>
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* 1-Click Co-Stream Presets Strip */}
            {!isCoStreamMode && coStreamPresets.length > 0 && onActivateCoStreamPreset && (
                <div className="rounded-vj border border-surface-700 bg-base-200/60 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                            <FontAwesomeIcon icon={faLayerGroup} className="text-accent-teal text-xs" aria-hidden="true" />
                            Probar co-stream (2 POVs)
                        </h3>
                        <span className="text-xs text-base-content/60">
                            Visualiza dos creadores en paralelo o combina streams con el botón + Co-Stream
                        </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {coStreamPresets.map(({ preset, primary, secondary }) => (
                            <button
                                key={preset.id}
                                type="button"
                                onClick={() => onActivateCoStreamPreset(primary, secondary, preset.id)}
                                className="flex min-h-11 items-center justify-between gap-3 p-3.5 rounded-vj border border-surface-700 bg-base-100/65 hover:border-accent-teal/55 hover:bg-base-100 transition-colors text-left cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal"
                            >
                                <div className="min-w-0 space-y-1">
                                    <p className="text-xs font-semibold text-white truncate">
                                        {preset.title}
                                    </p>
                                    <p className="text-xs text-base-content/65 truncate">
                                        {primary.streamer.displayName} + {secondary.streamer.displayName}
                                    </p>
                                </div>
                                <div className="flex items-center gap-1.5 flex-shrink-0">
                                    <StreamPlatformBadge platform={primary.platform} variant="icon" size="sm" />
                                    <StreamPlatformBadge platform={secondary.platform} variant="icon" size="sm" />
                                </div>
                            </button>
                        ))}
                    </div>
                </div>
            )}
        </section>
    );
};

export default HighlightedStage;
