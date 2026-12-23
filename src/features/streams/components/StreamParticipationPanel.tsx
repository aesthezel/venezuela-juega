import { useEffect, useRef, useState } from 'preact/hooks';
import { route } from 'preact-router';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faArrowUpRightFromSquare,
    faBolt,
    faCheck,
    faChevronUp,
    faCircleCheck,
    faCircleQuestion,
    faClock,
    faComments,
    faEyeSlash,
    faFaceSmile,
    faGamepad,
    faPaperPlane,
    faRadio,
    faStar,
    faTrash,
    faTv,
    faUsers,
} from '@fortawesome/free-solid-svg-icons';
import type { Game } from '@/types';
import {
    STREAM_REACTIONS,
    type FloatingReactionEvent,
    type ParsedStreamUrl,
    type ReactionEmojiKey,
    type StreamChatMessageItem,
    type StreamItem,
    type StreamPollOption,
    type StreamQuestionItem,
} from '../types';
import { getStreamPlatformMeta } from '../urlParser';
import { STREAM_CHAT_RATE_LIMIT_SECONDS } from '../hooks/useStreamReactions';
import { renderChatMessageWithEmojis } from '../chatEmojiRegistry';
import StreamEmojiPicker, { type SelectedChatEmoji } from './StreamEmojiPicker';

interface StreamParticipationPanelProps {
    stream: StreamItem;
    parsed: ParsedStreamUrl | null;
    coStream?: StreamItem | null;
    coParsed?: ParsedStreamUrl | null;
    linkedGame?: Game;
    onGameClick?: (game: Game) => void;
    pollOptions: StreamPollOption[];
    votedOptionId?: string;
    onVotePoll: (pollId: string, optionId: string) => void;
    reactionCounts: Record<ReactionEmojiKey, number>;
    floatingReactions: FloatingReactionEvent[];
    onReact: (key: ReactionEmojiKey) => void;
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
    onModerateQuestion?: (
        questionId: bigint,
        status: 'pending' | 'highlighted' | 'answered' | 'hidden'
    ) => Promise<void>;
}

type PanelTab = 'participation' | 'chat_pr';
type ChatPrSubTab = 'chat' | 'pr' | 'stream_chat';

function formatShortTime(tsMs: number): string {
    if (!tsMs) return '';
    try {
        return new Date(tsMs).toLocaleTimeString('es-VE', {
            hour: '2-digit',
            minute: '2-digit',
        });
    } catch {
        return '';
    }
}

const StreamParticipationPanel = ({
    stream,
    parsed,
    coStream = null,
    coParsed = null,
    linkedGame,
    onGameClick,
    pollOptions,
    votedOptionId,
    onVotePoll,
    reactionCounts,
    floatingReactions,
    onReact,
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
}: StreamParticipationPanelProps) => {
    const [activeTab, setActiveTab] = useState<PanelTab>('chat_pr');
    const [chatPrSubTab, setChatPrSubTab] = useState<ChatPrSubTab>('chat');

    // Embedded stream chat state
    const [chatSlot, setChatSlot] = useState<'primary' | 'secondary'>('primary');
    const [chatOptIn, setChatOptIn] = useState(false);

    // Temporary SpacetimeDB chat state
    const [chatDraft, setChatDraft] = useState('');
    const [chatBusy, setChatBusy] = useState(false);
    const [chatError, setChatError] = useState<string | null>(null);
    const [isChatEmojiPickerOpen, setIsChatEmojiPickerOpen] = useState(false);

    // Live vertical emoji reaction spammer inside temporary chat
    const [selectedEmojiKey, setSelectedEmojiKey] = useState<ReactionEmojiKey>('fire');
    const [isEmojiPickerOpen, setIsEmojiPickerOpen] = useState(false);

    // P&R state
    const [questionDraft, setQuestionDraft] = useState('');
    const [questionBusy, setQuestionBusy] = useState(false);
    const [questionError, setQuestionError] = useState<string | null>(null);

    const chatScrollRef = useRef<HTMLDivElement>(null);
    const chatInputRef = useRef<HTMLInputElement>(null);

    const activeViewersInSite = Math.max(1, activeViewerCount);

    useEffect(() => {
        if (!coStream) {
            setChatSlot('primary');
        }
    }, [coStream]);

    useEffect(() => {
        setChatOptIn(false);
    }, [stream.id, stream.url, coStream?.id, coStream?.url, chatSlot]);

    useEffect(() => {
        if (chatScrollRef.current && activeTab === 'chat_pr' && chatPrSubTab === 'chat') {
            chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
        }
    }, [chatMessages.length, activeTab, chatPrSubTab]);

    const visibleQuestions = questions.filter((q) => canModerate || q.status !== 'hidden');
    const totalPollVotes = pollOptions.reduce((acc, opt) => acc + opt.votes, 0);

    const selectedReactionMeta =
        STREAM_REACTIONS.find((r) => r.key === selectedEmojiKey) ?? STREAM_REACTIONS[0];
    const selectedEmojiCount = reactionCounts[selectedReactionMeta.key] ?? 0;

    const activeChatStream = chatSlot === 'secondary' && coStream ? coStream : stream;
    const activeChatParsed = chatSlot === 'secondary' && coStream ? coParsed : parsed;
    const activeChatPlatformMeta = getStreamPlatformMeta(activeChatStream.platform);

    const handleInsertChatEmoji = (selection: SelectedChatEmoji) => {
        setChatDraft((prev) => {
            const needsSpace =
                selection.type !== 'unicode' && prev.length > 0 && !prev.endsWith(' ');
            const next = `${prev}${needsSpace ? ' ' : ''}${selection.value}${
                selection.type !== 'unicode' ? ' ' : ''
            }`;
            return next.slice(0, 280);
        });
        if (chatError) setChatError(null);
        chatInputRef.current?.focus();
    };

    const handleSendChat = async (e: Event) => {
        e.preventDefault();
        if (!onSendChatMessage || chatBusy || chatCooldownSeconds > 0 || !chatDraft.trim()) return;
        setIsChatEmojiPickerOpen(false);
        setChatBusy(true);
        setChatError(null);
        try {
            await onSendChatMessage(chatDraft.trim());
            setChatDraft('');
        } catch (err) {
            setChatError(err instanceof Error ? err.message : String(err));
        } finally {
            setChatBusy(false);
        }
    };

    const handleSendQuestion = async (e: Event) => {
        e.preventDefault();
        if (!onSubmitQuestion || questionBusy || questionDraft.trim().length < 4) return;
        setQuestionBusy(true);
        setQuestionError(null);
        try {
            await onSubmitQuestion(questionDraft.trim());
            setQuestionDraft('');
        } catch (err) {
            setQuestionError(err instanceof Error ? err.message : String(err));
        } finally {
            setQuestionBusy(false);
        }
    };

    return (
        <aside
            aria-label="Participación, chat temporal y preguntas y respuestas del stream"
            className="rounded-vj border border-surface-700 bg-base-200/90 flex flex-col overflow-visible shadow-xl"
        >
            {/* Top-Level Tabs */}
            <div
                role="tablist"
                aria-label="Modos de interacción"
                className="grid grid-cols-2 border-b border-surface-700 bg-base-300/40 p-1.5 gap-1.5 rounded-t-vj"
            >
                <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'participation'}
                    onClick={() => setActiveTab('participation')}
                    className={`flex items-center justify-center gap-2 min-h-11 rounded-vj-sm text-xs font-bold transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal ${
                        activeTab === 'participation'
                            ? 'bg-accent-teal/15 text-accent-teal border border-accent-teal/40'
                            : 'text-base-content/70 hover:text-white'
                    }`}
                >
                    <FontAwesomeIcon icon={faBolt} aria-hidden="true" />
                    <span>Participación</span>
                </button>
                <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'chat_pr'}
                    onClick={() => setActiveTab('chat_pr')}
                    className={`flex items-center justify-center gap-2 min-h-11 rounded-vj-sm text-xs font-bold transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal ${
                        activeTab === 'chat_pr'
                            ? 'bg-accent-teal/15 text-accent-teal border border-accent-teal/40'
                            : 'text-base-content/70 hover:text-white'
                    }`}
                >
                    <FontAwesomeIcon icon={faComments} aria-hidden="true" />
                    <span>Chat y P&amp;R</span>
                </button>
            </div>

            {activeTab === 'participation' ? (
                <div className="p-4 space-y-4">
                    {/* Live Site Presence */}
                    <div className="flex items-center justify-between gap-3 rounded-vj-sm border border-surface-700 bg-base-100/70 px-3.5 py-2.5">
                        <div className="flex items-center gap-2.5">
                            <span className="w-8 h-8 rounded-vj-sm bg-accent-teal/15 border border-accent-teal/30 flex items-center justify-center text-accent-teal flex-shrink-0">
                                <FontAwesomeIcon icon={faUsers} className="text-xs" aria-hidden="true" />
                            </span>
                            <div>
                                <p className="text-xs font-bold text-white">
                                    {coStream ? 'Sala Co-Stream en el sitio' : 'Watch-Party en el sitio'}
                                </p>
                                <p className="text-xs text-base-content/60">Espectadores viendo esta sala</p>
                            </div>
                        </div>
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-base-300 text-xs font-mono font-bold text-accent-teal">
                            <span className="w-2 h-2 rounded-full bg-accent-teal" aria-hidden="true" />
                            {activeViewersInSite}
                        </span>
                    </div>

                    {/* Interactive Poll */}
                    {stream.poll && (
                        <section
                            aria-label="Encuesta en vivo"
                            className="rounded-vj-sm border border-surface-700 bg-base-100/60 p-3.5 space-y-3"
                        >
                            <div className="flex items-start justify-between gap-2">
                                <div className="space-y-0.5">
                                    <span className="text-xs font-bold text-brand-gold">
                                        Encuesta de la comunidad
                                    </span>
                                    <h3 className="text-sm font-semibold text-white leading-snug">
                                        {stream.poll.question}
                                    </h3>
                                </div>
                                <span className="text-xs font-mono text-base-content/60 whitespace-nowrap">
                                    {totalPollVotes} votos
                                </span>
                            </div>

                            <div className="space-y-2">
                                {pollOptions.map((opt) => {
                                    const pct =
                                        totalPollVotes > 0
                                            ? Math.round((opt.votes / totalPollVotes) * 100)
                                            : 0;
                                    const isSelected = votedOptionId === opt.id;
                                    const hasVoted = Boolean(votedOptionId);

                                    return (
                                        <button
                                            key={opt.id}
                                            type="button"
                                            disabled={hasVoted}
                                            aria-pressed={isSelected}
                                            onClick={() => onVotePoll(stream.poll!.id, opt.id)}
                                            className={`relative w-full min-h-11 text-left rounded-vj-sm border px-3 py-2.5 overflow-hidden transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal ${
                                                isSelected
                                                    ? 'border-accent-teal bg-accent-teal/10'
                                                    : hasVoted
                                                    ? 'border-surface-700 bg-base-200/70'
                                                    : 'border-surface-700 bg-base-200/70 hover:border-accent-teal/50 cursor-pointer'
                                            }`}
                                        >
                                            {hasVoted && (
                                                <div
                                                    className={`absolute inset-y-0 left-0 transition-colors duration-500 ${
                                                        isSelected ? 'bg-accent-teal/20' : 'bg-white/5'
                                                    }`}
                                                    style={{ width: `${pct}%` }}
                                                    aria-hidden="true"
                                                />
                                            )}
                                            <div className="relative flex items-center justify-between gap-2 text-xs">
                                                <span className="font-bold text-white flex items-center gap-1.5">
                                                    {isSelected && (
                                                        <FontAwesomeIcon
                                                            icon={faCircleCheck}
                                                            className="text-accent-teal text-xs"
                                                            aria-hidden="true"
                                                        />
                                                    )}
                                                    {opt.label}
                                                </span>
                                                {hasVoted && (
                                                    <span className="font-mono text-xs text-base-content/80">
                                                        {pct}%
                                                    </span>
                                                )}
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        </section>
                    )}

                    {/* Cross-links to Catalog Game / Game Jam */}
                    {(linkedGame || stream.gameSlug || stream.jamSlug) && (
                        <section
                            aria-label="Enlaces relacionados"
                            className="rounded-vj-sm border border-surface-700 bg-base-100/60 p-3.5 space-y-2.5"
                        >
                            <p className="text-xs font-bold text-base-content/75">
                                Enlazado en Venezuela Juega
                            </p>

                            {linkedGame ? (
                                <button
                                    type="button"
                                    onClick={() =>
                                        onGameClick
                                            ? onGameClick(linkedGame)
                                            : route(`/game/${linkedGame.slug}`)
                                    }
                                    className="w-full min-h-11 flex items-center gap-3 p-2.5 rounded-vj-sm border border-surface-700 bg-base-200/80 hover:border-accent-teal/50 transition-colors text-left cursor-pointer group focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal"
                                >
                                    <div className="w-11 h-11 rounded-lg overflow-hidden bg-base-300 flex-shrink-0 border border-surface-700 flex items-center justify-center">
                                        {linkedGame.imageUrl ? (
                                            <img
                                                src={linkedGame.imageUrl}
                                                alt={linkedGame.title}
                                                className="w-full h-full object-cover"
                                            />
                                        ) : (
                                            <FontAwesomeIcon icon={faGamepad} className="text-base-content/60" aria-hidden="true" />
                                        )}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <p className="text-xs font-semibold text-white group-hover:text-accent-teal truncate transition-colors">
                                            {linkedGame.title}
                                        </p>
                                        <p className="text-xs text-base-content/60 truncate">
                                            {linkedGame.developers.join(', ') || 'Catálogo nacional'}
                                        </p>
                                    </div>
                                </button>
                            ) : stream.gameSlug ? (
                                <button
                                    type="button"
                                    onClick={() => route(`/game/${stream.gameSlug}`)}
                                    className="w-full min-h-11 flex items-center justify-between p-2.5 rounded-vj-sm border border-surface-700 bg-base-200/80 hover:border-accent-teal/50 text-xs font-bold text-white transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal"
                                >
                                    <span>Ver juego: {stream.gameTitle || stream.gameSlug}</span>
                                    <FontAwesomeIcon icon={faGamepad} className="text-accent-teal" aria-hidden="true" />
                                </button>
                            ) : null}

                            {stream.jamSlug && (
                                <button
                                    type="button"
                                    onClick={() => route(`/jam/${stream.jamSlug}`)}
                                    className="w-full min-h-11 flex items-center justify-between p-2.5 rounded-vj-sm border border-brand-gold/35 bg-brand-gold/10 hover:bg-brand-gold/15 text-xs font-bold text-brand-gold transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal"
                                >
                                    <span>Explorar Game Jam asociada</span>
                                    <FontAwesomeIcon icon={faRadio} aria-hidden="true" />
                                </button>
                            )}
                        </section>
                    )}
                </div>
            ) : (
                /* ─── Chat temporal + P&R + Chat del stream incrustado ─── */
                <div className="p-4 space-y-3">
                    {/* 3 Sub-tabs */}
                    <div
                        className="grid grid-cols-3 gap-1"
                        role="tablist"
                        aria-label="Chat en vivo, Preguntas y Respuestas y Chat del stream"
                    >
                        <button
                            type="button"
                            role="tab"
                            aria-selected={chatPrSubTab === 'chat'}
                            onClick={() => setChatPrSubTab('chat')}
                            className={`flex items-center justify-center gap-1 px-2 py-2 min-h-11 rounded-vj-sm border text-xs font-bold transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal ${
                                chatPrSubTab === 'chat'
                                    ? 'border-accent-teal/50 bg-accent-teal/15 text-accent-teal'
                                    : 'border-surface-700 bg-base-100/60 text-base-content/75 hover:text-white'
                            }`}
                        >
                            <FontAwesomeIcon icon={faComments} className="text-xs" aria-hidden="true" />
                            <span className="truncate">Chat ({chatMessages.length})</span>
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={chatPrSubTab === 'pr'}
                            onClick={() => setChatPrSubTab('pr')}
                            className={`flex items-center justify-center gap-1 px-2 py-2 min-h-11 rounded-vj-sm border text-xs font-bold transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal ${
                                chatPrSubTab === 'pr'
                                    ? 'border-brand-gold/50 bg-brand-gold/15 text-brand-gold'
                                    : 'border-surface-700 bg-base-100/60 text-base-content/75 hover:text-white'
                            }`}
                        >
                            <FontAwesomeIcon icon={faCircleQuestion} className="text-xs" aria-hidden="true" />
                            <span className="truncate">P&amp;R ({visibleQuestions.length})</span>
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={chatPrSubTab === 'stream_chat'}
                            onClick={() => setChatPrSubTab('stream_chat')}
                            className={`flex items-center justify-center gap-1 px-2 py-2 min-h-11 rounded-vj-sm border text-xs font-bold transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal ${
                                chatPrSubTab === 'stream_chat'
                                    ? 'border-accent-teal/50 bg-accent-teal/15 text-accent-teal'
                                    : 'border-surface-700 bg-base-100/60 text-base-content/75 hover:text-white'
                            }`}
                        >
                            <FontAwesomeIcon icon={faTv} className="text-xs" aria-hidden="true" />
                            <span className="truncate">Chat stream</span>
                        </button>
                    </div>

                    {chatPrSubTab === 'chat' ? (
                        <section aria-label="Chat temporal de la sala" className="space-y-3">
                            <div className="flex items-center justify-between gap-2 text-xs text-base-content/65 px-1">
                                <span className="truncate font-semibold">
                                    {chatRoomLabel || (coStream ? 'Chat temporal · Sala Co-Stream' : 'Chat temporal del stream')}
                                </span>
                                <span
                                    title="Límite de 1 mensaje cada 15 segundos por participante"
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-base-300/80 border border-surface-700 font-mono text-xs text-accent-teal flex-shrink-0"
                                >
                                    <FontAwesomeIcon icon={faClock} className="text-xs" aria-hidden="true" />
                                    {STREAM_CHAT_RATE_LIMIT_SECONDS}s
                                </span>
                            </div>

                            {/* Message feed */}
                            <div
                                ref={chatScrollRef}
                                data-testid="stream-temp-chat-list"
                                className="h-[300px] overflow-y-auto rounded-vj border border-surface-700 bg-base-100/65 p-3 space-y-2"
                            >
                                {chatMessages.length === 0 ? (
                                    <div className="h-full flex flex-col items-center justify-center text-center px-3 space-y-1.5">
                                        <FontAwesomeIcon icon={faComments} className="text-xl text-base-content/35" aria-hidden="true" />
                                        <p className="text-xs font-bold text-base-content/75">
                                            Chat temporal vacío
                                        </p>
                                        <p className="text-xs text-base-content/55 leading-relaxed">
                                            Los mensajes viven solo mientras dure la transmisión (modo lento {STREAM_CHAT_RATE_LIMIT_SECONDS}s).
                                        </p>
                                    </div>
                                ) : (
                                    chatMessages.map((msg) => {
                                        const canDeleteMsg = Boolean(
                                            onDeleteChatMessage &&
                                                (canModerate || (currentIdentity && msg.senderId === currentIdentity))
                                        );
                                        return (
                                            <div
                                                key={msg.id}
                                                className="group rounded-vj-sm bg-base-200/75 border border-surface-700/70 px-2.5 py-2 text-xs space-y-0.5"
                                            >
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="font-bold text-accent-teal text-xs truncate">
                                                        {msg.senderName}
                                                    </span>
                                                    <div className="flex items-center gap-1.5 flex-shrink-0">
                                                        <span className="text-xs font-mono text-base-content/45">
                                                            {formatShortTime(msg.createdAt)}
                                                        </span>
                                                        {canDeleteMsg && (
                                                            <button
                                                                type="button"
                                                                onClick={() => onDeleteChatMessage!(msg.idBigInt)}
                                                                aria-label="Eliminar mensaje"
                                                                className="min-w-11 min-h-11 rounded-vj-sm text-base-content/40 hover:text-error cursor-pointer transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal"
                                                            >
                                                                <FontAwesomeIcon icon={faTrash} className="text-xs" aria-hidden="true" />
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                                <p className="text-white/90 leading-snug break-words">
                                                    {renderChatMessageWithEmojis(msg.body)}
                                                </p>
                                            </div>
                                        );
                                    })
                                )}
                            </div>

                            {/* Chat Input + Discord-style Emoji Picker + Vertical Reaction Spammer */}
                            <div className="space-y-1.5 relative">
                                <StreamEmojiPicker
                                    isOpen={isChatEmojiPickerOpen}
                                    onClose={() => setIsChatEmojiPickerOpen(false)}
                                    onSelect={handleInsertChatEmoji}
                                />

                                {isEmojiPickerOpen && (
                                    <div
                                        role="dialog"
                                        aria-label="Elegir emoji de reacción"
                                        className="absolute bottom-full right-0 mb-2 z-30 rounded-vj border border-surface-700 bg-base-200/95 backdrop-blur-md p-2 shadow-2xl grid grid-cols-4 gap-1.5 min-w-[216px]"
                                    >
                                        {STREAM_REACTIONS.map((item) => {
                                            const active = item.key === selectedEmojiKey;
                                            const count = reactionCounts[item.key] ?? 0;
                                            return (
                                                <button
                                                    key={item.key}
                                                    type="button"
                                                    aria-label={`Elegir ${item.label}`}
                                                    aria-pressed={active}
                                                    onClick={() => {
                                                        setSelectedEmojiKey(item.key);
                                                        setIsEmojiPickerOpen(false);
                                                    }}
                                                    className={`flex min-w-11 min-h-11 flex-col items-center justify-center py-1.5 px-1 rounded-vj-sm border transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal ${
                                                        active
                                                            ? 'border-accent-teal bg-accent-teal/15'
                                                            : 'border-surface-700 bg-base-100/70 hover:border-accent-teal/50'
                                                    }`}
                                                >
                                                    <span className="text-lg leading-none" aria-hidden="true">
                                                        {item.emoji}
                                                    </span>
                                                    <span className="text-xs font-mono text-base-content/70 mt-0.5 tabular-nums">
                                                        {count}
                                                    </span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                )}

                                <form onSubmit={handleSendChat} className="flex items-center gap-1.5">
                                    {onSendChatMessage && (
                                        <>
                                            <div className="relative flex-1 min-w-0 flex items-center">
                                                <input
                                                    ref={chatInputRef}
                                                    type="text"
                                                    maxLength={280}
                                                    value={chatDraft}
                                                    disabled={chatCooldownSeconds > 0}
                                                    onInput={(e) => {
                                                        setChatDraft((e.target as HTMLInputElement).value);
                                                        if (chatError) setChatError(null);
                                                    }}
                                                    placeholder={
                                                        chatCooldownSeconds > 0
                                                            ? `Espera ${chatCooldownSeconds}s…`
                                                            : 'Escribe en el chat temporal…'
                                                    }
                                                    aria-label="Mensaje de chat temporal"
                                                    className="w-full min-h-11 pl-3 pr-12 rounded-vj-sm bg-base-100/80 border border-surface-700 text-xs text-white placeholder:text-base-content/45 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal focus:border-accent-teal disabled:opacity-60"
                                                />
                                                <button
                                                    type="button"
                                                    disabled={chatCooldownSeconds > 0}
                                                    onClick={() => {
                                                        setIsEmojiPickerOpen(false);
                                                        setIsChatEmojiPickerOpen((prev) => !prev);
                                                    }}
                                                    aria-expanded={isChatEmojiPickerOpen}
                                                    aria-label="Abrir selector de emojis del chat"
                                                    title="Insertar emoji o sticker"
                                                    className={`absolute right-0.5 w-11 h-11 rounded-vj-sm flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal ${
                                                        isChatEmojiPickerOpen
                                                            ? 'text-accent-teal bg-accent-teal/15'
                                                            : 'text-base-content/60 hover:text-white'
                                                    }`}
                                                >
                                                    <FontAwesomeIcon icon={faFaceSmile} className="text-sm" aria-hidden="true" />
                                                </button>
                                            </div>
                                            <button
                                                type="submit"
                                                disabled={chatBusy || chatCooldownSeconds > 0 || !chatDraft.trim()}
                                                aria-label="Enviar mensaje al chat"
                                                className="min-w-11 min-h-11 px-2.5 rounded-vj-sm bg-accent-teal text-surface-950 font-bold text-xs flex items-center justify-center gap-1 disabled:opacity-40 cursor-pointer flex-shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal"
                                            >
                                                {chatCooldownSeconds > 0 ? (
                                                    <span className="font-mono text-xs">{chatCooldownSeconds}s</span>
                                                ) : (
                                                    <FontAwesomeIcon icon={faPaperPlane} className="text-xs" aria-hidden="true" />
                                                )}
                                            </button>
                                        </>
                                    )}

                                    {/* Vertical Floating Reactions Anchor + Spam Button */}
                                    <div className="relative flex items-center gap-1 flex-shrink-0">
                                        {/* Vertical column of floating emojis directly above the chosen emoji button */}
                                        <div
                                            data-testid="external-reactions-stage"
                                            aria-hidden="true"
                                            className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 w-12 h-40 overflow-visible z-20"
                                        >
                                            {floatingReactions.map((rx) => (
                                                <span
                                                    key={rx.id}
                                                    className="vj-reaction-bubble absolute bottom-1 left-1/2 -translate-x-1/2 text-xl select-none drop-shadow-[0_3px_8px_rgba(0,0,0,0.65)]"
                                                    style={
                                                        {
                                                            '--rx-drift-mid': `${Math.round(rx.driftMidPx * 0.45)}px`,
                                                            '--rx-drift-end': `${Math.round(rx.driftEndPx * 0.45)}px`,
                                                        } as Record<string, string>
                                                    }
                                                >
                                                    {rx.emoji}
                                                </span>
                                            ))}
                                        </div>

                                        <button
                                            type="button"
                                            onClick={() => onReact(selectedReactionMeta.key)}
                                            aria-label={`Reaccionar con ${selectedReactionMeta.label} (${selectedEmojiCount})`}
                                            title={`Enviar ${selectedReactionMeta.label} (${selectedEmojiCount})`}
                                            className="min-h-11 px-2.5 rounded-vj-sm border border-brand-gold/40 bg-brand-gold/15 hover:bg-brand-gold/25 active:scale-90 transition-colors flex items-center gap-1 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal"
                                        >
                                            <span className="text-base leading-none" aria-hidden="true">
                                                {selectedReactionMeta.emoji}
                                            </span>
                                            <span className="text-xs font-mono font-bold text-brand-gold tabular-nums">
                                                {selectedEmojiCount}
                                            </span>
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => {
                                                setIsChatEmojiPickerOpen(false);
                                                setIsEmojiPickerOpen((prev) => !prev);
                                            }}
                                            aria-expanded={isEmojiPickerOpen}
                                            aria-label="Elegir emoji para reaccionar"
                                            title="Elegir emoji"
                                            className="min-w-11 min-h-11 rounded-vj-sm border border-surface-700 bg-base-100/80 hover:border-accent-teal/50 text-base-content/75 hover:text-white flex items-center justify-center transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal"
                                        >
                                            <FontAwesomeIcon
                                                icon={faChevronUp}
                                                className={`text-xs transition-transform ${isEmojiPickerOpen ? 'rotate-180' : ''}`}
                                                aria-hidden="true"
                                            />
                                        </button>
                                    </div>
                                </form>

                                {chatError && (
                                    <p role="alert" className="text-xs text-error font-semibold">
                                        {chatError}
                                    </p>
                                )}
                            </div>
                        </section>
                    ) : chatPrSubTab === 'pr' ? (
                        /* ─── Preguntas y Respuestas (P&R) ─── */
                        <section
                            aria-label="Preguntas y respuestas en vivo"
                            className="space-y-3"
                        >
                            {onSubmitQuestion && (
                                <form onSubmit={handleSendQuestion} className="flex gap-1.5">
                                    <input
                                        type="text"
                                        maxLength={280}
                                        value={questionDraft}
                                        onInput={(e) => setQuestionDraft((e.target as HTMLInputElement).value)}
                                        placeholder="Haz una pregunta al streamer…"
                                        aria-label="Escribir pregunta al streamer"
                                        className="flex-1 min-h-11 px-3 rounded-vj-sm bg-base-100/80 border border-surface-700 text-xs text-white placeholder:text-base-content/45 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal focus:border-accent-teal"
                                    />
                                    <button
                                        type="submit"
                                        disabled={questionBusy || questionDraft.trim().length < 4}
                                        aria-label="Enviar pregunta"
                                        className="min-w-11 min-h-11 rounded-vj-sm bg-accent-teal text-surface-950 flex items-center justify-center disabled:opacity-40 cursor-pointer flex-shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal"
                                    >
                                        <FontAwesomeIcon icon={faPaperPlane} className="text-xs" aria-hidden="true" />
                                    </button>
                                </form>
                            )}

                            {questionError && (
                                <p role="alert" className="text-xs text-error font-semibold">
                                    {questionError}
                                </p>
                            )}

                            <div className="h-[300px] overflow-y-auto rounded-vj border border-surface-700 bg-base-100/65 p-3 space-y-2">
                                {visibleQuestions.length === 0 ? (
                                    <div className="h-full flex flex-col items-center justify-center text-center px-3 space-y-1.5">
                                        <FontAwesomeIcon icon={faCircleQuestion} className="text-xl text-base-content/35" aria-hidden="true" />
                                        <p className="text-xs font-bold text-base-content/75">
                                            Aún no hay preguntas en P&amp;R
                                        </p>
                                        <p className="text-xs text-base-content/55">
                                            Envía una pregunta para que el streamer pueda destacarla y responderla en vivo.
                                        </p>
                                    </div>
                                ) : (
                                    <ul className="space-y-2">
                                        {visibleQuestions.slice(0, 20).map((q) => (
                                            <li
                                                key={q.id}
                                                className={`rounded-vj-sm border p-2.5 text-xs space-y-1.5 ${
                                                    q.status === 'highlighted'
                                                        ? 'border-brand-gold/50 bg-brand-gold/10'
                                                        : q.status === 'hidden'
                                                        ? 'border-surface-700/60 bg-base-300/30 opacity-55'
                                                        : 'border-surface-700 bg-base-200/70'
                                                }`}
                                            >
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="font-bold text-accent-teal text-xs truncate">
                                                        {q.authorName}
                                                    </span>
                                                    {q.status === 'highlighted' && (
                                                        <span className="text-xs font-bold text-brand-gold">Destacada</span>
                                                    )}
                                                    {q.status === 'answered' && (
                                                        <span className="text-xs font-bold text-emerald-400">Respondida</span>
                                                    )}
                                                </div>
                                                <p className="text-white/90 leading-snug break-words">{q.body}</p>
                                                {canModerate && onModerateQuestion && (
                                                    <div className="flex items-center gap-1 pt-1">
                                                        <button
                                                            type="button"
                                                            onClick={() => onModerateQuestion(q.idBigInt, 'highlighted')}
                                                            title="Destacar pregunta"
                                                            className="btn btn-ghost btn-xs min-h-11 min-w-11 px-1.5 text-xs text-brand-gold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal"
                                                        >
                                                            <FontAwesomeIcon icon={faStar} aria-hidden="true" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => onModerateQuestion(q.idBigInt, 'answered')}
                                                            title="Marcar respondida"
                                                            className="btn btn-ghost btn-xs min-h-11 min-w-11 px-1.5 text-xs text-emerald-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal"
                                                        >
                                                            <FontAwesomeIcon icon={faCheck} aria-hidden="true" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => onModerateQuestion(q.idBigInt, 'hidden')}
                                                            title="Ocultar pregunta"
                                                            className="btn btn-ghost btn-xs min-h-11 min-w-11 px-1.5 text-xs text-base-content/55 hover:text-error focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal"
                                                        >
                                                            <FontAwesomeIcon icon={faEyeSlash} aria-hidden="true" />
                                                        </button>
                                                    </div>
                                                )}
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                        </section>
                    ) : (
                        /* ─── Chat incrustado del stream (Twitch / YouTube / Kick) ─── */
                        <section aria-label="Chat incrustado del stream" className="space-y-3">
                            {coStream && (
                                <div className="space-y-1.5">
                                    <p className="text-xs font-bold text-base-content/65">
                                        Selecciona el chat oficial que deseas abrir:
                                    </p>
                                    <div className="grid grid-cols-2 gap-1.5">
                                        <button
                                            type="button"
                                            aria-pressed={chatSlot === 'primary'}
                                            onClick={() => setChatSlot('primary')}
                                            className={`px-2.5 py-2 min-h-11 rounded-vj-sm border text-xs font-bold truncate transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal ${
                                                chatSlot === 'primary'
                                                    ? 'border-accent-teal/50 bg-accent-teal/15 text-accent-teal'
                                                    : 'border-surface-700 bg-base-100/60 text-base-content/75 hover:text-white'
                                            }`}
                                        >
                                            POV 1: {stream.streamer.displayName}
                                        </button>
                                        <button
                                            type="button"
                                            aria-pressed={chatSlot === 'secondary'}
                                            onClick={() => setChatSlot('secondary')}
                                            className={`px-2.5 py-2 min-h-11 rounded-vj-sm border text-xs font-bold truncate transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal ${
                                                chatSlot === 'secondary'
                                                    ? 'border-accent-teal/50 bg-accent-teal/15 text-accent-teal'
                                                    : 'border-surface-700 bg-base-100/60 text-base-content/75 hover:text-white'
                                            }`}
                                        >
                                            POV 2: {coStream.streamer.displayName}
                                        </button>
                                    </div>
                                </div>
                            )}

                            {activeChatParsed?.chatEmbedUrl ? (
                                chatOptIn ? (
                                    <div className="space-y-2.5">
                                        <iframe
                                            key={activeChatParsed.chatEmbedUrl}
                                            src={activeChatParsed.chatEmbedUrl}
                                            title={`Chat en vivo de ${activeChatStream.title}`}
                                            className="w-full h-[360px] rounded-vj border border-surface-700 bg-base-100"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setChatOptIn(false)}
                                            className="btn btn-ghost btn-xs w-full min-h-11 text-base-content/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal"
                                        >
                                            Ocultar chat incrustado
                                        </button>
                                    </div>
                                ) : (
                                    <div className="rounded-vj border border-surface-700 bg-base-100/60 p-5 text-center space-y-3">
                                        <FontAwesomeIcon icon={faTv} className="text-2xl text-accent-teal" aria-hidden="true" />
                                        <div className="space-y-1">
                                            <h3 className="text-sm font-semibold text-white">
                                                Chat oficial de {activeChatPlatformMeta.label}
                                            </h3>
                                            <p className="text-xs text-base-content/65 leading-relaxed">
                                                El chat de <strong className="text-white">{activeChatStream.streamer.displayName}</strong> se carga bajo demanda para respetar tu privacidad y el rendimiento.
                                            </p>
                                        </div>
                                        <div className="flex flex-col gap-2">
                                            <button
                                                type="button"
                                                onClick={() => setChatOptIn(true)}
                                                className="btn btn-primary btn-sm rounded-vj-sm min-h-11 font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal"
                                            >
                                                Cargar chat de {activeChatPlatformMeta.label}
                                            </button>
                                            <a
                                                href={activeChatParsed.canonicalUrl}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex min-h-11 items-center justify-center gap-1.5 text-xs font-bold text-accent-teal hover:underline py-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal"
                                            >
                                                <span>Abrir chat en {activeChatPlatformMeta.label}</span>
                                                <FontAwesomeIcon icon={faArrowUpRightFromSquare} className="text-xs" aria-hidden="true" />
                                            </a>
                                        </div>
                                    </div>
                                )
                            ) : (
                                <div className="rounded-vj border border-surface-700 bg-base-100/60 p-5 text-center space-y-3">
                                    <FontAwesomeIcon icon={faTv} className="text-2xl text-base-content/45" aria-hidden="true" />
                                    <div className="space-y-1">
                                        <h3 className="text-sm font-semibold text-white">Chat incrustado no disponible aquí</h3>
                                        <p className="text-xs text-base-content/65 leading-relaxed">
                                            Este tipo de enlace (VOD, clip o canal sin video ID activo) no expone chat embebible en iframe.
                                        </p>
                                    </div>
                                    <a
                                        href={activeChatParsed?.canonicalUrl ?? activeChatStream.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="btn btn-outline border-surface-700 btn-sm rounded-vj-sm min-h-11 font-bold gap-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal"
                                    >
                                        <span>Ir a {activeChatPlatformMeta.label}</span>
                                        <FontAwesomeIcon icon={faArrowUpRightFromSquare} className="text-xs" aria-hidden="true" />
                                    </a>
                                </div>
                            )}
                        </section>
                    )}
                </div>
            )}
        </aside>
    );
};

export default StreamParticipationPanel;
