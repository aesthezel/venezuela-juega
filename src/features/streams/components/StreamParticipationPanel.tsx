import { useEffect, useState } from 'preact/hooks';
import { route } from 'preact-router';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faArrowUpRightFromSquare,
    faBolt,
    faCheck,
    faCircleCheck,
    faCircleQuestion,
    faComments,
    faEyeSlash,
    faGamepad,
    faPaperPlane,
    faRadio,
    faStar,
    faUsers,
} from '@fortawesome/free-solid-svg-icons';
import { useFireflyOverlay } from '@/common/hooks/FireflyContext';
import type { Game } from '@/types';
import type {
    ParsedStreamUrl,
    StreamItem,
    StreamPollOption,
    StreamQuestionItem,
} from '../types';
import { getStreamPlatformMeta } from '../urlParser';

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
    questions?: StreamQuestionItem[];
    canModerate?: boolean;
    onSubmitQuestion?: (body: string) => Promise<void>;
    onModerateQuestion?: (questionId: bigint, status: 'pending' | 'highlighted' | 'answered' | 'hidden') => Promise<void>;
}

type PanelTab = 'participation' | 'chat';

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
    questions = [],
    canModerate = false,
    onSubmitQuestion,
    onModerateQuestion,
}: StreamParticipationPanelProps) => {
    const [activeTab, setActiveTab] = useState<PanelTab>('participation');
    const [chatSlot, setChatSlot] = useState<'primary' | 'secondary'>('primary');
    const [chatOptIn, setChatOptIn] = useState(false);
    const [questionDraft, setQuestionDraft] = useState('');
    const [questionBusy, setQuestionBusy] = useState(false);
    const [questionError, setQuestionError] = useState<string | null>(null);

    const visibleQuestions = questions.filter((q) => canModerate || q.status !== 'hidden');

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

    // Presencia real de SpacetimeDB (Luciérnagas) en la ruta actual
    const { otherFireflies } = useFireflyOverlay();
    const activeViewersInSite = otherFireflies.length + 1;

    useEffect(() => {
        if (!coStream) {
            setChatSlot('primary');
        }
    }, [coStream]);

    useEffect(() => {
        setChatOptIn(false);
    }, [stream.id, stream.url, coStream?.id, coStream?.url, chatSlot]);

    const activeChatStream = chatSlot === 'secondary' && coStream ? coStream : stream;
    const activeChatParsed = chatSlot === 'secondary' && coStream ? coParsed : parsed;
    const activeChatPlatformMeta = getStreamPlatformMeta(activeChatStream.platform);
    const totalPollVotes = pollOptions.reduce((acc, opt) => acc + opt.votes, 0);

    return (
        <aside
            aria-label="Participación y chat del stream"
            className="rounded-2xl border border-surface-700 bg-base-200/90 flex flex-col overflow-hidden shadow-xl"
        >
            {/* Tabs */}
            <div
                role="tablist"
                aria-label="Modos de interacción"
                className="grid grid-cols-2 border-b border-surface-700 bg-base-300/40 p-1.5 gap-1.5"
            >
                <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'participation'}
                    onClick={() => setActiveTab('participation')}
                    className={`flex items-center justify-center gap-2 min-h-10 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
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
                    aria-selected={activeTab === 'chat'}
                    onClick={() => setActiveTab('chat')}
                    className={`flex items-center justify-center gap-2 min-h-10 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                        activeTab === 'chat'
                            ? 'bg-accent-teal/15 text-accent-teal border border-accent-teal/40'
                            : 'text-base-content/70 hover:text-white'
                    }`}
                >
                    <FontAwesomeIcon icon={faComments} aria-hidden="true" />
                    <span>Chat nativo</span>
                </button>
            </div>

            {activeTab === 'participation' ? (
                <div className="p-4 space-y-4">
                    {/* Live Site Presence */}
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-surface-700 bg-base-100/70 px-3.5 py-2.5">
                        <div className="flex items-center gap-2.5">
                            <span className="w-8 h-8 rounded-lg bg-accent-teal/15 border border-accent-teal/30 flex items-center justify-center text-accent-teal flex-shrink-0">
                                <FontAwesomeIcon icon={faUsers} className="text-xs" aria-hidden="true" />
                            </span>
                            <div>
                                <p className="text-xs font-bold text-white">
                                    {coStream ? 'Sala Co-Stream en el sitio' : 'Watch-Party en el sitio'}
                                </p>
                                <p className="text-[11px] text-base-content/60">Presencia vía Luciérnagas</p>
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
                            className="rounded-xl border border-surface-700 bg-base-100/60 p-3.5 space-y-3"
                        >
                            <div className="flex items-start justify-between gap-2">
                                <div className="space-y-0.5">
                                    <span className="text-[11px] font-bold text-brand-gold">
                                        Encuesta de la comunidad
                                    </span>
                                    <h3 className="text-sm font-black text-white leading-snug">
                                        {stream.poll.question}
                                    </h3>
                                </div>
                                <span className="text-[11px] font-mono text-base-content/60 whitespace-nowrap">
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
                                            className={`relative w-full text-left rounded-xl border px-3 py-2.5 overflow-hidden transition-colors ${
                                                isSelected
                                                    ? 'border-accent-teal bg-accent-teal/10'
                                                    : hasVoted
                                                    ? 'border-surface-700 bg-base-200/70'
                                                    : 'border-surface-700 bg-base-200/70 hover:border-accent-teal/50 cursor-pointer'
                                            }`}
                                        >
                                            {hasVoted && (
                                                <div
                                                    className={`absolute inset-y-0 left-0 transition-all duration-500 ${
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
                                                            className="text-accent-teal text-[11px]"
                                                            aria-hidden="true"
                                                        />
                                                    )}
                                                    {opt.label}
                                                </span>
                                                {hasVoted && (
                                                    <span className="font-mono text-[11px] text-base-content/80">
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
                            className="rounded-xl border border-surface-700 bg-base-100/60 p-3.5 space-y-2.5"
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
                                    className="w-full flex items-center gap-3 p-2.5 rounded-xl border border-surface-700 bg-base-200/80 hover:border-accent-teal/50 transition-colors text-left cursor-pointer group"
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
                                        <p className="text-xs font-black text-white group-hover:text-accent-teal truncate transition-colors">
                                            {linkedGame.title}
                                        </p>
                                        <p className="text-[11px] text-base-content/60 truncate">
                                            {linkedGame.developers.join(', ') || 'Catálogo nacional'}
                                        </p>
                                    </div>
                                </button>
                            ) : stream.gameSlug ? (
                                <button
                                    type="button"
                                    onClick={() => route(`/game/${stream.gameSlug}`)}
                                    className="w-full flex items-center justify-between p-2.5 rounded-xl border border-surface-700 bg-base-200/80 hover:border-accent-teal/50 text-xs font-bold text-white transition-colors cursor-pointer"
                                >
                                    <span>Ver juego: {stream.gameTitle || stream.gameSlug}</span>
                                    <FontAwesomeIcon icon={faGamepad} className="text-accent-teal" aria-hidden="true" />
                                </button>
                            ) : null}

                            {stream.jamSlug && (
                                <button
                                    type="button"
                                    onClick={() => route(`/jam/${stream.jamSlug}`)}
                                    className="w-full flex items-center justify-between p-2.5 rounded-xl border border-brand-gold/35 bg-brand-gold/10 hover:bg-brand-gold/15 text-xs font-bold text-brand-gold transition-colors cursor-pointer"
                                >
                                    <span>Explorar Game Jam asociada</span>
                                    <FontAwesomeIcon icon={faRadio} aria-hidden="true" />
                                </button>
                            )}
                        </section>
                    )}

                    {/* Live Q&A coupled to SpacetimeDB */}
                    {stream.sessionIdBigInt !== undefined && (
                        <section
                            aria-label="Preguntas en vivo al streamer"
                            className="rounded-xl border border-surface-700 bg-base-100/60 p-3.5 space-y-3"
                        >
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-black text-white flex items-center gap-1.5">
                                    <FontAwesomeIcon icon={faCircleQuestion} className="text-accent-teal" aria-hidden="true" />
                                    Preguntas Q&amp;A
                                </span>
                                <span className="text-[11px] font-mono text-base-content/55">
                                    {visibleQuestions.length}
                                </span>
                            </div>

                            {onSubmitQuestion && (
                                <form onSubmit={handleSendQuestion} className="flex gap-1.5">
                                    <input
                                        type="text"
                                        maxLength={280}
                                        value={questionDraft}
                                        onInput={(e) => setQuestionDraft((e.target as HTMLInputElement).value)}
                                        placeholder="Haz una pregunta al streamer…"
                                        aria-label="Escribir pregunta al streamer"
                                        className="flex-1 h-9 px-3 rounded-xl bg-base-200 border border-surface-700 text-xs text-white placeholder:text-base-content/45 focus:outline-none focus:border-accent-teal"
                                    />
                                    <button
                                        type="submit"
                                        disabled={questionBusy || questionDraft.trim().length < 4}
                                        aria-label="Enviar pregunta"
                                        className="w-9 h-9 rounded-xl bg-accent-teal text-surface-950 flex items-center justify-center disabled:opacity-40 cursor-pointer flex-shrink-0"
                                    >
                                        <FontAwesomeIcon icon={faPaperPlane} className="text-xs" aria-hidden="true" />
                                    </button>
                                </form>
                            )}

                            {questionError && (
                                <p role="alert" className="text-[11px] text-error font-semibold">
                                    {questionError}
                                </p>
                            )}

                            {visibleQuestions.length === 0 ? (
                                <p className="text-[11px] text-base-content/55">
                                    Aún no hay preguntas. ¡Sé el primero en participar!
                                </p>
                            ) : (
                                <ul className="space-y-2 max-h-56 overflow-y-auto pr-0.5">
                                    {visibleQuestions.slice(0, 12).map((q) => (
                                        <li
                                            key={q.id}
                                            className={`rounded-xl border p-2.5 text-xs space-y-1.5 ${
                                                q.status === 'highlighted'
                                                    ? 'border-brand-gold/50 bg-brand-gold/10'
                                                    : q.status === 'hidden'
                                                    ? 'border-surface-700/60 bg-base-300/30 opacity-55'
                                                    : 'border-surface-700 bg-base-200/70'
                                            }`}
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="font-bold text-accent-teal text-[11px] truncate">
                                                    {q.authorName}
                                                </span>
                                                {q.status === 'highlighted' && (
                                                    <span className="text-[10px] font-bold text-brand-gold">Destacada</span>
                                                )}
                                                {q.status === 'answered' && (
                                                    <span className="text-[10px] font-bold text-emerald-400">Respondida</span>
                                                )}
                                            </div>
                                            <p className="text-white/90 leading-snug break-words">{q.body}</p>
                                            {canModerate && onModerateQuestion && (
                                                <div className="flex items-center gap-1 pt-1">
                                                    <button
                                                        type="button"
                                                        onClick={() => onModerateQuestion(q.idBigInt, 'highlighted')}
                                                        title="Destacar pregunta"
                                                        className="btn btn-ghost btn-xs h-6 px-1.5 text-[10px] text-brand-gold"
                                                    >
                                                        <FontAwesomeIcon icon={faStar} aria-hidden="true" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => onModerateQuestion(q.idBigInt, 'answered')}
                                                        title="Marcar respondida"
                                                        className="btn btn-ghost btn-xs h-6 px-1.5 text-[10px] text-emerald-400"
                                                    >
                                                        <FontAwesomeIcon icon={faCheck} aria-hidden="true" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => onModerateQuestion(q.idBigInt, 'hidden')}
                                                        title="Ocultar pregunta"
                                                        className="btn btn-ghost btn-xs h-6 px-1.5 text-[10px] text-base-content/55 hover:text-error"
                                                    >
                                                        <FontAwesomeIcon icon={faEyeSlash} aria-hidden="true" />
                                                    </button>
                                                </div>
                                            )}
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </section>
                    )}
                </div>
            ) : (
                <div className="p-4 space-y-3">
                    {coStream && (
                        <div className="space-y-1.5">
                            <p className="text-[11px] font-bold text-base-content/65">
                                Selecciona el chat oficial que deseas abrir:
                            </p>
                            <div className="grid grid-cols-2 gap-1.5">
                                <button
                                    type="button"
                                    aria-pressed={chatSlot === 'primary'}
                                    onClick={() => setChatSlot('primary')}
                                    className={`px-2.5 py-2 rounded-xl border text-[11px] font-bold truncate transition-colors cursor-pointer ${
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
                                    className={`px-2.5 py-2 rounded-xl border text-[11px] font-bold truncate transition-colors cursor-pointer ${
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
                                    className="w-full h-[380px] rounded-xl border border-surface-700 bg-base-100"
                                />
                                <button
                                    type="button"
                                    onClick={() => setChatOptIn(false)}
                                    className="btn btn-ghost btn-xs w-full text-base-content/70"
                                >
                                    Ocultar chat embebido
                                </button>
                            </div>
                        ) : (
                            <div className="rounded-xl border border-surface-700 bg-base-100/60 p-5 text-center space-y-3">
                                <FontAwesomeIcon icon={faComments} className="text-2xl text-accent-teal" aria-hidden="true" />
                                <div className="space-y-1">
                                    <h3 className="text-sm font-black text-white">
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
                                        className="btn btn-primary btn-sm rounded-xl font-bold"
                                    >
                                        Cargar chat de {activeChatPlatformMeta.label}
                                    </button>
                                    <a
                                        href={activeChatParsed.canonicalUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center justify-center gap-1.5 text-xs font-bold text-accent-teal hover:underline py-1"
                                    >
                                        <span>Abrir chat en {activeChatPlatformMeta.label}</span>
                                        <FontAwesomeIcon icon={faArrowUpRightFromSquare} className="text-[10px]" aria-hidden="true" />
                                    </a>
                                </div>
                            </div>
                        )
                    ) : (
                        <div className="rounded-xl border border-surface-700 bg-base-100/60 p-5 text-center space-y-3">
                            <FontAwesomeIcon icon={faComments} className="text-2xl text-base-content/45" aria-hidden="true" />
                            <div className="space-y-1">
                                <h3 className="text-sm font-black text-white">Chat nativo no disponible aquí</h3>
                                <p className="text-xs text-base-content/65 leading-relaxed">
                                    Este tipo de enlace (VOD, clip o canal sin video ID activo) no expone chat embebible en iframe.
                                </p>
                            </div>
                            <a
                                href={activeChatParsed?.canonicalUrl ?? activeChatStream.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="btn btn-outline border-surface-700 btn-sm rounded-xl font-bold gap-2"
                            >
                                <span>Ir a {activeChatPlatformMeta.label}</span>
                                <FontAwesomeIcon icon={faArrowUpRightFromSquare} className="text-[10px]" aria-hidden="true" />
                            </a>
                        </div>
                    )}
                </div>
            )}
        </aside>
    );
};

export default StreamParticipationPanel;
