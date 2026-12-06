import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faArrowUpRightFromSquare,
    faCircleCheck,
    faEye,
    faStar,
    faTrophy,
} from '@fortawesome/free-solid-svg-icons';
import type { Game } from '@/types';
import {
    getStreamCategoryMeta,
    type FloatingReactionEvent,
    type ParsedStreamUrl,
    type ReactionEmojiKey,
    type StreamItem,
    type StreamPollOption,
} from '../types';
import StreamParticipationPanel from './StreamParticipationPanel';
import StreamPlatformBadge from './StreamPlatformBadge';
import StreamPlayer from './StreamPlayer';
import { StreamReactionBar } from './StreamReactionsOverlay';

interface HighlightedStageProps {
    stream: StreamItem;
    highlightedStreams: StreamItem[];
    parsed: ParsedStreamUrl | null;
    isTheater: boolean;
    onToggleTheater: () => void;
    autoEmbed?: boolean;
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
    onOpenUrlTester: () => void;
}

const HighlightedStage = ({
    stream,
    highlightedStreams,
    parsed,
    isTheater,
    onToggleTheater,
    autoEmbed,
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
    onOpenUrlTester,
}: HighlightedStageProps) => {
    const categoryMeta = getStreamCategoryMeta(stream.category);

    return (
        <section aria-label="Escenario destacado de streams" className="space-y-5">
            {/* Esports Tournament HUD */}
            {stream.tournament && (
                <div className="rounded-2xl border border-brand-gold/35 bg-gradient-to-r from-brand-gold/10 via-base-200 to-brand-blue/10 px-4 py-3.5 flex flex-wrap items-center justify-between gap-4 shadow-lg">
                    <div className="flex items-center gap-3 min-w-0">
                        <span className="w-10 h-10 rounded-xl bg-brand-gold/20 border border-brand-gold/40 flex items-center justify-center text-brand-gold flex-shrink-0">
                            <FontAwesomeIcon icon={faTrophy} aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-brand-gold">
                                <span>{stream.tournament.name}</span>
                                <span className="text-base-content/50">·</span>
                                <span className="text-white">{stream.tournament.gameTitle}</span>
                                <span className="px-2 py-0.5 rounded-full bg-brand-gold/15 border border-brand-gold/30 text-[11px]">
                                    {stream.tournament.stage}
                                </span>
                            </div>
                            <p className="text-sm sm:text-base font-black text-white truncate">
                                {stream.tournament.matchLabel || stream.title}
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs">
                        {stream.tournament.prizePool && (
                            <span className="px-3 py-1 rounded-xl bg-base-100/80 border border-surface-700 font-bold text-brand-gold">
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
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-accent-teal/15 border border-accent-teal/40 text-accent-teal font-bold hover:bg-accent-teal/25 transition-colors"
                            >
                                <span>Ver bracket</span>
                                <FontAwesomeIcon icon={faArrowUpRightFromSquare} className="text-[10px]" aria-hidden="true" />
                            </a>
                        )}
                    </div>
                </div>
            )}

            {/* Main 12-column Stage Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className={`${isTheater ? 'lg:col-span-12' : 'lg:col-span-8'} space-y-4`}>
                    <StreamPlayer
                        stream={stream}
                        parsed={parsed}
                        isTheater={isTheater}
                        onToggleTheater={onToggleTheater}
                        autoEmbed={autoEmbed}
                        floatingReactions={floatingReactions}
                        onOpenUrlTester={onOpenUrlTester}
                    />

                    <StreamReactionBar
                        stream={stream}
                        counts={reactionCounts}
                        hypeLevel={hypeLevel}
                        onReact={onReact}
                    />

                    {/* Streamer & Broadcast Details */}
                    <div className="rounded-2xl border border-surface-700 bg-base-200/85 p-5 space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                            <div className="flex items-start gap-3.5 min-w-0">
                                <div className="w-12 h-12 rounded-2xl bg-base-300 border border-accent-teal/35 flex items-center justify-center text-lg font-black text-accent-teal flex-shrink-0">
                                    {stream.streamer.avatarUrl ? (
                                        <img
                                            src={stream.streamer.avatarUrl}
                                            alt={stream.streamer.displayName}
                                            className="w-full h-full object-cover rounded-2xl"
                                        />
                                    ) : (
                                        stream.streamer.displayName.charAt(0).toUpperCase()
                                    )}
                                </div>
                                <div className="min-w-0 space-y-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <h2 className="text-xl sm:text-2xl font-black text-white leading-tight text-balance">
                                            {stream.title}
                                        </h2>
                                        {stream.isHighlighted && (
                                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-brand-gold/15 border border-brand-gold/40 text-brand-gold text-[11px] font-bold">
                                                <FontAwesomeIcon icon={faStar} className="text-[10px]" aria-hidden="true" />
                                                {stream.highlightBadge || 'Destacado'}
                                            </span>
                                        )}
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2 text-xs text-base-content/75">
                                        <span className="font-bold text-white inline-flex items-center gap-1">
                                            {stream.streamer.displayName}
                                            {stream.streamer.isVerified && (
                                                <FontAwesomeIcon icon={faCircleCheck} className="text-accent-teal text-[11px]" aria-label="Verificado" />
                                            )}
                                        </span>
                                        <span className="font-mono text-accent-teal">@{stream.streamer.handle}</span>
                                        {stream.streamer.roleLabel && (
                                            <span className="px-2 py-0.5 rounded-md bg-white/5 border border-surface-700 text-[11px]">
                                                {stream.streamer.roleLabel}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>

                            <div className="flex items-center gap-2 flex-shrink-0">
                                <span className="px-3 py-1 rounded-xl bg-base-300/70 border border-surface-700 text-xs font-bold text-base-content/85">
                                    {categoryMeta.label}
                                </span>
                                {stream.status === 'live' && typeof stream.viewerCount === 'number' && (
                                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-brand-red/15 border border-brand-red/35 text-xs font-mono font-bold text-brand-red">
                                        <FontAwesomeIcon icon={faEye} className="text-[11px]" aria-hidden="true" />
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
                                        className="px-2.5 py-0.5 rounded-lg bg-base-100/70 border border-surface-700 text-[11px] font-semibold text-base-content/70"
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
                    />
                </div>
            </div>

            {/* Highlighted Streams Switcher Rail */}
            {highlightedStreams.length > 0 && (
                <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-black text-white flex items-center gap-2">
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
                                    className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer space-y-2 ${
                                        selected
                                            ? 'border-accent-teal bg-accent-teal-dark/15 ring-1 ring-accent-teal/40 shadow-lg'
                                            : 'border-surface-700 bg-base-200/70 hover:bg-base-200 hover:border-surface-400/50'
                                    }`}
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-2">
                                            <StreamPlatformBadge platform={item.platform} variant="icon" size="sm" />
                                            <span className="text-[11px] font-bold text-brand-gold">
                                                {item.highlightBadge || 'Destacado'}
                                            </span>
                                        </div>
                                        {item.status === 'live' && (
                                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-brand-red">
                                                <span className="w-1.5 h-1.5 rounded-full bg-brand-red" aria-hidden="true" />
                                                En vivo
                                            </span>
                                        )}
                                    </div>
                                    <div>
                                        <p className="text-sm font-black text-white line-clamp-1">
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
        </section>
    );
};

export default HighlightedStage;
