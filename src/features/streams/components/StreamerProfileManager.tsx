import { useMemo, useState } from 'preact/hooks';
import { route } from 'preact-router';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faArrowUpRightFromSquare,
    faCheck,
    faCircleCheck,
    faFloppyDisk,
    faLayerGroup,
    faPlus,
    faRadio,
    faStop,
    faTowerBroadcast,
    faTrash,
    faTriangleExclamation,
    faTrophy,
    faXmark,
} from '@fortawesome/free-solid-svg-icons';
import type { Game } from '@/types';
import {
    STREAM_CATEGORIES,
    type ParsedStreamUrl,
    type StreamCategory,
    type StreamStatus,
    type StreamTournamentMeta,
    type StreamerChannelItem,
} from '../types';
import {
    getStreamKindLabel,
    getStreamPlatformMeta,
    parseStreamUrl,
} from '../urlParser';
import { useStreamsFeed } from '../hooks/useStreamsFeed';
import StreamPlatformBadge from './StreamPlatformBadge';
import { useToast, formatFormErrorMessage } from '@/common/components/ui/Toast';

interface StreamerProfileManagerProps {
    games?: Game[];
    detectedSocialStreams?: Array<{ label: string; parsed: ParsedStreamUrl }>;
}

const INPUT_CLASS =
    'w-full h-11 px-3.5 rounded-vj-sm bg-base-100/80 border border-surface-700 text-sm text-white placeholder:text-base-content/40 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal focus:border-accent-teal focus:ring-2 focus:ring-accent-teal/25';

const LABEL_CLASS = 'text-xs font-bold text-base-content/85 tracking-wide';

const StreamerProfileManager = ({
    games = [],
    detectedSocialStreams = [],
}: StreamerProfileManagerProps) => {
    const toast = useToast();
    const {
        streams,
        myStreams,
        myChannels,
        costreamRooms,
        myPendingCostreamInvites,
        canHighlightStream,
        upsertChannel,
        deleteChannel,
        upsertSession,
        updateSessionStatus,
        deleteSession,
        createCostreamRoom,
        inviteToCostream,
        respondCostreamInvite,
        leaveCostreamRoom,
    } = useStreamsFeed();

    // Channel form
    const [channelUrl, setChannelUrl] = useState('');
    const [channelName, setChannelName] = useState('');
    const [channelCategory, setChannelCategory] = useState<StreamCategory>('venezuelan-games');
    const [channelBusy, setChannelBusy] = useState(false);

    // Session form
    const [editingSessionId, setEditingSessionId] = useState<bigint | null>(null);
    const [selectedChannelId, setSelectedChannelId] = useState<string>('');
    const [sessionUrl, setSessionUrl] = useState('');
    const [sessionTitle, setSessionTitle] = useState('');
    const [sessionDesc, setSessionDesc] = useState('');
    const [sessionCategory, setSessionCategory] = useState<StreamCategory>('venezuelan-games');
    const [sessionStatus, setSessionStatus] = useState<StreamStatus>('live');
    const [sessionGameSlug, setSessionGameSlug] = useState('');
    const [sessionJamSlug, setSessionJamSlug] = useState('');
    const [sessionTagsInput, setSessionTagsInput] = useState('');
    const [sessionScheduledAt, setSessionScheduledAt] = useState('');
    const [enableTournament, setEnableTournament] = useState(false);
    const [tournamentName, setTournamentName] = useState('');
    const [tournamentGame, setTournamentGame] = useState('');
    const [tournamentStage, setTournamentStage] = useState('');
    const [tournamentOrganizer, setTournamentOrganizer] = useState('');
    const [tournamentMatch, setTournamentMatch] = useState('');
    const [tournamentPrize, setTournamentPrize] = useState('');
    const [tournamentBracketUrl, setTournamentBracketUrl] = useState('');
    const [sessionBusy, setSessionBusy] = useState(false);

    // Co-Stream form
    const [costreamTitle, setCostreamTitle] = useState('');
    const [costreamHostSessionId, setCostreamHostSessionId] = useState('');
    const [inviteTargetSessionId, setInviteTargetSessionId] = useState('');
    const [costreamBusy, setCostreamBusy] = useState(false);

    const [feedback, setFeedback] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const parsedChannelPreview = useMemo(() => parseStreamUrl(channelUrl), [channelUrl]);
    const parsedSessionPreview = useMemo(() => parseStreamUrl(sessionUrl), [sessionUrl]);

    const otherLiveStreams = useMemo(
        () =>
            streams.filter(
                (s) =>
                    s.sessionIdBigInt !== undefined &&
                    !myStreams.some((m) => m.id === s.id)
            ),
        [streams, myStreams]
    );

    const myHostedRooms = useMemo(
        () =>
            costreamRooms.filter(
                (room) =>
                    room.status === 'active' &&
                    myStreams.some((s) => s.ownerId && s.ownerId === room.hostOwnerId)
            ),
        [costreamRooms, myStreams]
    );

    const resetSessionForm = () => {
        setEditingSessionId(null);
        setSelectedChannelId('');
        setSessionUrl('');
        setSessionTitle('');
        setSessionDesc('');
        setSessionCategory('venezuelan-games');
        setSessionStatus('live');
        setSessionGameSlug('');
        setSessionJamSlug('');
        setSessionTagsInput('');
        setSessionScheduledAt('');
        setEnableTournament(false);
        setTournamentName('');
        setTournamentGame('');
        setTournamentStage('');
        setTournamentOrganizer('');
        setTournamentMatch('');
        setTournamentPrize('');
        setTournamentBracketUrl('');
    };

    const handleSaveChannel = async (e: Event) => {
        e.preventDefault();
        if (channelBusy) return;
        if (!parsedChannelPreview) {
            const msg = 'Ingresa una URL válida de Twitch, YouTube o Kick para registrar tu canal.';
            setError(msg);
            toast.warning(msg, { title: 'URL de canal inválida' });
            return;
        }
        setChannelBusy(true);
        setFeedback(null);
        setError(null);
        try {
            await upsertChannel({
                rawUrl: channelUrl.trim(),
                displayName: channelName.trim() || parsedChannelPreview.displayIdentifier,
                defaultCategory: channelCategory,
            });
            const msg = 'Canal de streaming registrado en SpacetimeDB.';
            setFeedback(msg);
            toast.success(msg, { title: 'Canal registrado' });
            setChannelUrl('');
            setChannelName('');
        } catch (err) {
            const cleanErr = formatFormErrorMessage(err, 'No se pudo registrar el canal.');
            setError(cleanErr);
            toast.error(cleanErr, { title: 'Error al registrar canal' });
        } finally {
            setChannelBusy(false);
        }
    };

    const handleQuickRegisterSocial = async (item: { label: string; parsed: ParsedStreamUrl }) => {
        setChannelBusy(true);
        setFeedback(null);
        setError(null);
        try {
            await upsertChannel({
                rawUrl: item.parsed.canonicalUrl,
                displayName: item.parsed.displayIdentifier,
                defaultCategory: 'venezuelan-games',
            });
            const msg = `Canal ${item.parsed.displayIdentifier} registrado correctamente.`;
            setFeedback(msg);
            toast.success(msg, { title: 'Canal registrado' });
        } catch (err) {
            const cleanErr = formatFormErrorMessage(err, 'No se pudo registrar el canal.');
            setError(cleanErr);
            toast.error(cleanErr, { title: 'Error al registrar canal' });
        } finally {
            setChannelBusy(false);
        }
    };

    const handleSelectChannelForSession = (channelIdStr: string) => {
        setSelectedChannelId(channelIdStr);
        const found = myChannels.find((c) => c.id === channelIdStr);
        if (found) {
            setSessionUrl(found.canonicalUrl);
            setSessionCategory(found.defaultCategory);
        }
    };

    const handleSaveSession = async (e: Event) => {
        e.preventDefault();
        if (sessionBusy) return;
        if (!parsedSessionPreview) {
            const msg = 'Ingresa una URL de transmisión válida antes de guardar la sesión.';
            setError(msg);
            toast.warning(msg, { title: 'URL de stream inválida' });
            return;
        }
        setSessionBusy(true);
        setFeedback(null);
        setError(null);
        try {
            const linkedGame = games.find(
                (g) => g.slug.toLowerCase() === sessionGameSlug.trim().toLowerCase()
            );
            const tags = sessionTagsInput
                .split(',')
                .map((t) => t.trim())
                .filter(Boolean);
            const scheduledStartAtMs = sessionScheduledAt
                ? new Date(sessionScheduledAt).getTime() || 0
                : 0;

            let tournament: StreamTournamentMeta | null = null;
            if (enableTournament && tournamentName.trim() && tournamentGame.trim()) {
                tournament = {
                    name: tournamentName.trim(),
                    gameTitle: tournamentGame.trim(),
                    stage: tournamentStage.trim() || 'En vivo',
                    organizer: tournamentOrganizer.trim() || 'Comunidad VE',
                    matchLabel: tournamentMatch.trim() || undefined,
                    prizePool: tournamentPrize.trim() || undefined,
                    bracketUrl: tournamentBracketUrl.trim() || undefined,
                };
            }

            await upsertSession({
                sessionId: editingSessionId ?? 0n,
                channelId: selectedChannelId ? BigInt(selectedChannelId) : 0n,
                title: sessionTitle.trim(),
                description: sessionDesc.trim(),
                streamUrl: sessionUrl.trim(),
                category: sessionCategory,
                status: sessionStatus,
                tags,
                gameSlug: linkedGame?.slug ?? sessionGameSlug.trim(),
                gameTitle: linkedGame?.title ?? '',
                jamSlug: sessionJamSlug.trim(),
                tournament,
                scheduledStartAtMs,
            });
            const msg = editingSessionId
                ? 'Sesión de stream actualizada en tiempo real.'
                : 'Sesión de stream publicada en Venezuela Juega.';
            setFeedback(msg);
            toast.success(msg, { title: editingSessionId ? 'Stream actualizado' : 'Stream publicado' });
            resetSessionForm();
        } catch (err) {
            const cleanErr = formatFormErrorMessage(err, 'No se pudo guardar la sesión de stream.');
            setError(cleanErr);
            toast.error(cleanErr, { title: 'Error al guardar stream' });
        } finally {
            setSessionBusy(false);
        }
    };

    const handleQuickStatus = async (sessionId: bigint, status: StreamStatus) => {
        setFeedback(null);
        setError(null);
        try {
            await updateSessionStatus(sessionId, status);
            const msg =
                status === 'live'
                    ? 'Tu transmisión ya figura en vivo en /streams.'
                    : status === 'offline'
                    ? 'Transmisión marcada como finalizada.'
                    : `Estado actualizado a ${status}.`;
            setFeedback(msg);
            toast.success(msg, { title: 'Estado actualizado' });
        } catch (err) {
            const cleanErr = formatFormErrorMessage(err, 'No se pudo actualizar el estado.');
            setError(cleanErr);
            toast.error(cleanErr, { title: 'Error de estado' });
        }
    };

    const handleCreateCostream = async (e: Event) => {
        e.preventDefault();
        if (costreamBusy) return;
        if (!costreamHostSessionId) {
            const msg = 'Selecciona una sesión anfitriona para crear la sala Co-Stream.';
            setError(msg);
            toast.warning(msg, { title: 'Falta sesión anfitriona' });
            return;
        }
        setCostreamBusy(true);
        setFeedback(null);
        setError(null);
        try {
            const hostSession = myStreams.find((s) => s.id === costreamHostSessionId);
            await createCostreamRoom({
                title: costreamTitle.trim() || `Co-Stream: ${hostSession?.title ?? 'Sala VE'}`,
                gameSlug: hostSession?.gameSlug ?? '',
                gameTitle: hostSession?.gameTitle ?? '',
                hostStreamSessionId: BigInt(costreamHostSessionId),
            });
            const msg = 'Sala Co-Stream creada. Ahora puedes invitar a otro streamer.';
            setFeedback(msg);
            toast.success(msg, { title: 'Co-Stream creado' });
            setCostreamTitle('');
        } catch (err) {
            const cleanErr = formatFormErrorMessage(err, 'No se pudo crear la sala Co-Stream.');
            setError(cleanErr);
            toast.error(cleanErr, { title: 'Error en Co-Stream' });
        } finally {
            setCostreamBusy(false);
        }
    };

    const handleInviteCostream = async (roomId: bigint) => {
        if (!inviteTargetSessionId) return;
        setFeedback(null);
        setError(null);
        try {
            await inviteToCostream(roomId, BigInt(inviteTargetSessionId));
            const msg = 'Invitación de Co-Stream enviada. Esperando aceptación mutua.';
            setFeedback(msg);
            toast.success(msg, { title: 'Invitación enviada' });
            setInviteTargetSessionId('');
        } catch (err) {
            const cleanErr = formatFormErrorMessage(err, 'No se pudo enviar la invitación.');
            setError(cleanErr);
            toast.error(cleanErr, { title: 'Error al invitar' });
        }
    };

    const handleRespondInvite = async (roomId: bigint, accept: boolean) => {
        setFeedback(null);
        setError(null);
        try {
            await respondCostreamInvite(roomId, accept);
            const msg = accept ? 'Invitación Co-Stream aceptada.' : 'Invitación rechazada.';
            setFeedback(msg);
            toast.info(msg, { title: 'Co-Stream' });
        } catch (err) {
            const cleanErr = formatFormErrorMessage(err, 'No se pudo responder a la invitación.');
            setError(cleanErr);
            toast.error(cleanErr, { title: 'Error en invitación' });
        }
    };

    const registeredCanonicalSet = useMemo(
        () => new Set(myChannels.map((c) => c.canonicalUrl.toLowerCase())),
        [myChannels]
    );

    const unregisteredSocialStreams = useMemo(
        () =>
            detectedSocialStreams.filter(
                (item) => !registeredCanonicalSet.has(item.parsed.canonicalUrl.toLowerCase())
            ),
        [detectedSocialStreams, registeredCanonicalSet]
    );

    return (
        <div className="space-y-6">
            {feedback && (
                <div role="status" className="alert alert-success text-xs rounded-vj font-semibold">
                    <FontAwesomeIcon icon={faCircleCheck} aria-hidden="true" />
                    <span>{feedback}</span>
                </div>
            )}
            {error && (
                <div role="alert" className="alert alert-error text-xs rounded-vj font-semibold">
                    <FontAwesomeIcon icon={faTriangleExclamation} aria-hidden="true" />
                    <span>{error}</span>
                </div>
            )}

            {/* 1. Mis Canales Registrados */}
            <section className="rounded-vj border border-surface-700 bg-base-200/95 p-6 space-y-5 shadow-xl">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                            <FontAwesomeIcon icon={faTowerBroadcast} className="text-accent-teal" aria-hidden="true" />
                            Mis canales de streaming
                        </h2>
                        <p className="text-xs text-base-content/65">
                            Vincula tus canales de YouTube, Twitch o Kick para publicar transmisiones en Venezuela Juega.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => route('/streams')}
                        className="btn btn-outline border-surface-700 hover:border-accent-teal btn-xs rounded-vj-sm font-bold gap-1.5"
                    >
                        <span>Ir a Streams</span>
                        <FontAwesomeIcon icon={faArrowUpRightFromSquare} className="text-xs" aria-hidden="true" />
                    </button>
                </div>

                {unregisteredSocialStreams.length > 0 && (
                    <div className="rounded-vj border border-accent-teal/35 bg-accent-teal/10 p-4 space-y-2.5">
                        <p className="text-xs font-bold text-white">
                            Detectamos enlaces de streaming en tu perfil listos para registrar:
                        </p>
                        <div className="flex flex-wrap gap-2">
                            {unregisteredSocialStreams.map((item) => (
                                <button
                                    key={item.parsed.canonicalUrl}
                                    type="button"
                                    disabled={channelBusy}
                                    onClick={() => handleQuickRegisterSocial(item)}
                                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-vj-sm bg-base-100/80 border border-surface-700 hover:border-accent-teal text-xs font-bold text-white cursor-pointer transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal"
                                >
                                    <StreamPlatformBadge platform={item.parsed.platform} size="sm" />
                                    <span>{item.parsed.displayIdentifier}</span>
                                    <span className="text-accent-teal">+ Registrar</span>
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                {myChannels.length > 0 && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {myChannels.map((ch: StreamerChannelItem) => (
                            <div
                                key={ch.id}
                                className="rounded-vj border border-surface-700 bg-base-100/60 p-4 flex items-center justify-between gap-3"
                            >
                                <div className="min-w-0 space-y-1">
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <StreamPlatformBadge platform={ch.platform} size="sm" />
                                        <span className="text-sm font-semibold text-white truncate">
                                            {ch.displayName}
                                        </span>
                                    </div>
                                    <p className="text-xs font-mono text-base-content/60 truncate">
                                        {ch.canonicalUrl}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => deleteChannel(ch.idBigInt)}
                                    aria-label={`Eliminar canal ${ch.displayName}`}
                                    className="w-9 h-9 rounded-vj-sm border border-surface-700 bg-base-200 hover:border-brand-red/50 text-base-content/60 hover:text-brand-red flex items-center justify-center flex-shrink-0 cursor-pointer transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal"
                                >
                                    <FontAwesomeIcon icon={faTrash} className="text-xs" aria-hidden="true" />
                                </button>
                            </div>
                        ))}
                    </div>
                )}

                <form onSubmit={handleSaveChannel} className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-2 border-t border-surface-700/70">
                    <div className="md:col-span-5 space-y-1">
                        <label htmlFor="streamer-channel-url" className={LABEL_CLASS}>URL del canal *</label>
                        <input
                            id="streamer-channel-url"
                            type="url"
                            required
                            value={channelUrl}
                            onInput={(e) => setChannelUrl((e.target as HTMLInputElement).value)}
                            placeholder="https://www.twitch.tv/tu_canal"
                            className={INPUT_CLASS}
                        />
                        {channelUrl.trim() && (
                            <p className={`text-xs font-semibold ${parsedChannelPreview ? 'text-accent-teal' : 'text-error'}`}>
                                {parsedChannelPreview
                                    ? `${getStreamPlatformMeta(parsedChannelPreview.platform).label} · ${getStreamKindLabel(parsedChannelPreview.kind)} (${parsedChannelPreview.displayIdentifier})`
                                    : 'URL no reconocida. Usa YouTube, Twitch o Kick.'}
                            </p>
                        )}
                    </div>
                    <div className="md:col-span-3 space-y-1">
                        <label htmlFor="streamer-channel-name" className={LABEL_CLASS}>Nombre visible</label>
                        <input
                            id="streamer-channel-name"
                            type="text"
                            maxLength={60}
                            value={channelName}
                            onInput={(e) => setChannelName((e.target as HTMLInputElement).value)}
                            placeholder="Ej: Mi Canal VE"
                            className={INPUT_CLASS}
                        />
                    </div>
                    <div className="md:col-span-2 space-y-1">
                        <label htmlFor="streamer-channel-cat" className={LABEL_CLASS}>Categoría base</label>
                        <select
                            id="streamer-channel-cat"
                            value={channelCategory}
                            onChange={(e) => setChannelCategory((e.target as HTMLSelectElement).value as StreamCategory)}
                            className={INPUT_CLASS}
                        >
                            {STREAM_CATEGORIES.map((c) => (
                                <option key={c.value} value={c.value} className="bg-base-200 text-white">
                                    {c.shortLabel}
                                </option>
                            ))}
                        </select>
                    </div>
                    <div className="md:col-span-2 flex items-end">
                        <button
                            type="submit"
                            disabled={channelBusy || !parsedChannelPreview}
                            className="btn btn-primary h-11 min-h-11 w-full rounded-vj-sm font-bold text-xs gap-1.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal"
                        >
                            <FontAwesomeIcon icon={faPlus} aria-hidden="true" />
                            <span>Registrar</span>
                        </button>
                    </div>
                </form>
            </section>

            {/* 2. Mis Sesiones de Stream (Publicar / Estoy en vivo) */}
            <section className="rounded-vj border border-surface-700 bg-base-200/95 p-6 space-y-5 shadow-xl">
                <div>
                    <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                        <FontAwesomeIcon icon={faRadio} className="text-brand-red" aria-hidden="true" />
                        Mis transmisiones y estado en vivo
                    </h2>
                    <p className="text-xs text-base-content/65">
                        Publica tu stream, prográmalo o activa manualmente tu estado «Estoy en vivo» al instante.
                    </p>
                </div>

                {myStreams.length > 0 && (
                    <div className="space-y-2.5">
                        {myStreams.map((s) => (
                            <div
                                key={s.id}
                                className="rounded-vj border border-surface-700 bg-base-100/65 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            >
                                <div className="min-w-0 space-y-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span
                                            className={`px-2 py-0.5 rounded-md text-xs font-semibold uppercase ${
                                                s.status === 'live'
                                                    ? 'bg-brand-red text-white'
                                                    : s.status === 'scheduled'
                                                    ? 'bg-brand-gold text-surface-950'
                                                    : s.status === 'vod'
                                                    ? 'bg-brand-blue text-white'
                                                    : 'bg-base-300 text-base-content/70'
                                            }`}
                                        >
                                            {s.status}
                                        </span>
                                        <StreamPlatformBadge platform={s.platform} size="sm" />
                                        <span className="text-sm font-semibold text-white truncate">{s.title}</span>
                                    </div>
                                    <p className="text-xs font-mono text-base-content/55 truncate">{s.url}</p>
                                </div>

                                <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
                                    {s.sessionIdBigInt !== undefined && s.status !== 'live' ? (
                                        <button
                                            type="button"
                                            onClick={() => handleQuickStatus(s.sessionIdBigInt!, 'live')}
                                            className="btn btn-xs h-8 px-3 rounded-vj-sm bg-brand-red hover:bg-brand-red/90 text-white border-none font-bold gap-1.5"
                                        >
                                            <FontAwesomeIcon icon={faTowerBroadcast} className="text-xs" aria-hidden="true" />
                                            Estoy en vivo
                                        </button>
                                    ) : s.sessionIdBigInt !== undefined ? (
                                        <button
                                            type="button"
                                            onClick={() => handleQuickStatus(s.sessionIdBigInt!, 'offline')}
                                            className="btn btn-xs h-8 px-3 rounded-vj-sm btn-outline border-surface-700 text-base-content/85 font-bold gap-1.5"
                                        >
                                            <FontAwesomeIcon icon={faStop} className="text-xs" aria-hidden="true" />
                                            Finalizar
                                        </button>
                                    ) : null}

                                    <button
                                        type="button"
                                        onClick={() => route(`/streams/${s.slug}`)}
                                        className="btn btn-xs h-8 px-3 rounded-vj-sm btn-ghost text-accent-teal font-bold"
                                    >
                                        Ver
                                    </button>

                                    {s.sessionIdBigInt !== undefined && (
                                        <button
                                            type="button"
                                            onClick={() => deleteSession(s.sessionIdBigInt!)}
                                            aria-label={`Eliminar ${s.title}`}
                                            className="w-8 h-8 rounded-vj-sm border border-surface-700 bg-base-200 hover:border-brand-red/50 text-base-content/60 hover:text-brand-red flex items-center justify-center cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal"
                                        >
                                            <FontAwesomeIcon icon={faTrash} className="text-xs" aria-hidden="true" />
                                        </button>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                <form onSubmit={handleSaveSession} className="space-y-4 pt-3 border-t border-surface-700/70">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {myChannels.length > 0 && (
                            <div className="space-y-1">
                                <label htmlFor="session-channel-select" className={LABEL_CLASS}>
                                    Usar canal registrado (opcional)
                                </label>
                                <select
                                    id="session-channel-select"
                                    value={selectedChannelId}
                                    onChange={(e) => handleSelectChannelForSession((e.target as HTMLSelectElement).value)}
                                    className={INPUT_CLASS}
                                >
                                    <option value="" className="bg-base-200 text-white">URL personalizada</option>
                                    {myChannels.map((c) => (
                                        <option key={c.id} value={c.id} className="bg-base-200 text-white">
                                            {c.displayName} ({c.platform})
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}

                        <div className={`space-y-1 ${myChannels.length === 0 ? 'md:col-span-2' : ''}`}>
                            <label htmlFor="session-url-input" className={LABEL_CLASS}>URL de la transmisión *</label>
                            <input
                                id="session-url-input"
                                type="url"
                                required
                                value={sessionUrl}
                                onInput={(e) => setSessionUrl((e.target as HTMLInputElement).value)}
                                placeholder="https://www.twitch.tv/tu_canal o https://www.youtube.com/live/ID"
                                className={INPUT_CLASS}
                            />
                        </div>

                        <div className="space-y-1 md:col-span-2">
                            <label htmlFor="session-title-input" className={LABEL_CLASS}>Título de la transmisión *</label>
                            <input
                                id="session-title-input"
                                type="text"
                                required
                                minLength={3}
                                maxLength={120}
                                value={sessionTitle}
                                onInput={(e) => setSessionTitle((e.target as HTMLInputElement).value)}
                                placeholder="Ej: Jugando demos venezolanos en vivo + charla con devs"
                                className={INPUT_CLASS}
                            />
                        </div>

                        <div className="space-y-1 md:col-span-2">
                            <label htmlFor="session-desc-input" className={LABEL_CLASS}>Descripción</label>
                            <textarea
                                id="session-desc-input"
                                rows={2}
                                maxLength={500}
                                value={sessionDesc}
                                onInput={(e) => setSessionDesc((e.target as HTMLTextAreaElement).value)}
                                placeholder="Cuenta de qué trata tu stream, qué juego probarás o el horario del evento…"
                                className="w-full px-3.5 py-2.5 rounded-vj-sm bg-base-100/80 border border-surface-700 text-sm text-white placeholder:text-base-content/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal focus:border-accent-teal"
                            />
                        </div>

                        <div className="space-y-1">
                            <label htmlFor="session-category-select" className={LABEL_CLASS}>Categoría</label>
                            <select
                                id="session-category-select"
                                value={sessionCategory}
                                onChange={(e) => setSessionCategory((e.target as HTMLSelectElement).value as StreamCategory)}
                                className={INPUT_CLASS}
                            >
                                {STREAM_CATEGORIES.map((c) => (
                                    <option key={c.value} value={c.value} className="bg-base-200 text-white">
                                        {c.label}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="space-y-1">
                            <label htmlFor="session-status-select" className={LABEL_CLASS}>Estado inicial</label>
                            <select
                                id="session-status-select"
                                value={sessionStatus}
                                onChange={(e) => setSessionStatus((e.target as HTMLSelectElement).value as StreamStatus)}
                                className={INPUT_CLASS}
                            >
                                <option value="live" className="bg-base-200 text-white">En vivo ahora</option>
                                <option value="scheduled" className="bg-base-200 text-white">Programado</option>
                                <option value="vod" className="bg-base-200 text-white">VOD / Grabación</option>
                                <option value="offline" className="bg-base-200 text-white">Borrador / Offline</option>
                            </select>
                        </div>

                        <div className="space-y-1">
                            <label htmlFor="session-game-select" className={LABEL_CLASS}>Juego venezolano vinculado (opcional)</label>
                            <select
                                id="session-game-select"
                                value={sessionGameSlug}
                                onChange={(e) => setSessionGameSlug((e.target as HTMLSelectElement).value)}
                                className={INPUT_CLASS}
                            >
                                <option value="" className="bg-base-200 text-white">Ninguno</option>
                                {games.slice(0, 200).map((g) => (
                                    <option key={g.slug} value={g.slug} className="bg-base-200 text-white">
                                        {g.title}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="space-y-1">
                            <label htmlFor="session-tags-input" className={LABEL_CLASS}>Etiquetas (separadas por coma)</label>
                            <input
                                id="session-tags-input"
                                type="text"
                                value={sessionTagsInput}
                                onInput={(e) => setSessionTagsInput((e.target as HTMLInputElement).value)}
                                placeholder="Indie VE, Godot, Torneo"
                                className={INPUT_CLASS}
                            />
                        </div>

                        {sessionStatus === 'scheduled' && (
                            <div className="space-y-1 md:col-span-2">
                                <label htmlFor="session-scheduled-input" className={LABEL_CLASS}>Fecha y hora programada</label>
                                <input
                                    id="session-scheduled-input"
                                    type="datetime-local"
                                    value={sessionScheduledAt}
                                    onInput={(e) => setSessionScheduledAt((e.target as HTMLInputElement).value)}
                                    className={INPUT_CLASS}
                                />
                            </div>
                        )}
                    </div>

                    {/* Tournament HUD Metadata (esports_organizer / highlighters / streamers) */}
                    {(canHighlightStream || sessionCategory === 'esports') && (
                        <div className="rounded-vj border border-brand-gold/30 bg-brand-gold/5 p-4 space-y-3">
                            <label className="flex items-center gap-2.5 text-xs font-semibold text-brand-gold cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={enableTournament}
                                    onChange={(e) => setEnableTournament((e.target as HTMLInputElement).checked)}
                                    className="checkbox checkbox-xs checkbox-warning"
                                />
                                <FontAwesomeIcon icon={faTrophy} aria-hidden="true" />
                                <span>Activar HUD de Torneo Esports</span>
                            </label>

                            {enableTournament && (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    <div className="space-y-1">
                                        <label htmlFor="stream-tournament-name" className="block text-xs font-medium text-vj-text-soft">
                                            Nombre del torneo *
                                        </label>
                                        <input
                                            id="stream-tournament-name"
                                            type="text"
                                            value={tournamentName}
                                            onInput={(e) => setTournamentName((e.target as HTMLInputElement).value)}
                                            placeholder="Ej: Copa Venezuela Juega"
                                            className={INPUT_CLASS}
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <label htmlFor="stream-tournament-game" className="block text-xs font-medium text-vj-text-soft">
                                            Juego competitivo *
                                        </label>
                                        <input
                                            id="stream-tournament-game"
                                            type="text"
                                            value={tournamentGame}
                                            onInput={(e) => setTournamentGame((e.target as HTMLInputElement).value)}
                                            placeholder="Ej: Street Fighter 6"
                                            className={INPUT_CLASS}
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <label htmlFor="stream-tournament-stage" className="block text-xs font-medium text-vj-text-soft">
                                            Fase
                                        </label>
                                        <input
                                            id="stream-tournament-stage"
                                            type="text"
                                            value={tournamentStage}
                                            onInput={(e) => setTournamentStage((e.target as HTMLInputElement).value)}
                                            placeholder="Ej: Gran Final"
                                            className={INPUT_CLASS}
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <label htmlFor="stream-tournament-organizer" className="block text-xs font-medium text-vj-text-soft">
                                            Organizador
                                        </label>
                                        <input
                                            id="stream-tournament-organizer"
                                            type="text"
                                            value={tournamentOrganizer}
                                            onInput={(e) => setTournamentOrganizer((e.target as HTMLInputElement).value)}
                                            placeholder="Nombre del organizador"
                                            className={INPUT_CLASS}
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <label htmlFor="stream-tournament-match" className="block text-xs font-medium text-vj-text-soft">
                                            Enfrentamiento
                                        </label>
                                        <input
                                            id="stream-tournament-match"
                                            type="text"
                                            value={tournamentMatch}
                                            onInput={(e) => setTournamentMatch((e.target as HTMLInputElement).value)}
                                            placeholder="Equipo A vs Equipo B"
                                            className={INPUT_CLASS}
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <label htmlFor="stream-tournament-prize" className="block text-xs font-medium text-vj-text-soft">
                                            Bolsa de premios (opcional)
                                        </label>
                                        <input
                                            id="stream-tournament-prize"
                                            type="text"
                                            value={tournamentPrize}
                                            onInput={(e) => setTournamentPrize((e.target as HTMLInputElement).value)}
                                            placeholder="Ej: $500"
                                            className={INPUT_CLASS}
                                        />
                                    </div>
                                    <div className="space-y-1 md:col-span-2">
                                        <label htmlFor="stream-tournament-bracket" className="block text-xs font-medium text-vj-text-soft">
                                            URL del bracket
                                        </label>
                                        <input
                                            id="stream-tournament-bracket"
                                            type="url"
                                            value={tournamentBracketUrl}
                                            onInput={(e) => setTournamentBracketUrl((e.target as HTMLInputElement).value)}
                                            placeholder="https://..."
                                            className={INPUT_CLASS}
                                        />
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    <div className="flex justify-end gap-2">
                        <button
                            type="submit"
                            disabled={sessionBusy || !parsedSessionPreview || sessionTitle.trim().length < 3}
                            className="btn btn-primary h-11 min-h-11 px-6 rounded-vj-sm font-bold text-sm gap-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal"
                        >
                            <FontAwesomeIcon icon={faFloppyDisk} className="text-xs" aria-hidden="true" />
                            <span>{sessionBusy ? 'Publicando…' : 'Publicar transmisión'}</span>
                        </button>
                    </div>
                </form>
            </section>

            {/* 3. Salas Co-Stream con Consentimiento Mutuo */}
            <section className="rounded-vj border border-surface-700 bg-base-200/95 p-6 space-y-5 shadow-xl">
                <div>
                    <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                        <FontAwesomeIcon icon={faLayerGroup} className="text-accent-teal" aria-hidden="true" />
                        Salas co-stream (consentimiento mutuo)
                    </h2>
                    <p className="text-xs text-base-content/65">
                        Crea una sala compartida con otro creador. Solo los streamers que acepten la invitación aparecerán juntos en el escenario dual.
                    </p>
                </div>

                {/* Invitaciones pendientes */}
                {myPendingCostreamInvites.length > 0 && (
                    <div className="space-y-2">
                        <p className="text-xs font-bold text-brand-gold">Invitaciones pendientes:</p>
                        {myPendingCostreamInvites.map(({ room }) => (
                            <div
                                key={room.id}
                                className="rounded-vj border border-brand-gold/40 bg-brand-gold/10 p-3.5 flex flex-wrap items-center justify-between gap-3"
                            >
                                <div>
                                    <p className="text-sm font-semibold text-white">{room.title}</p>
                                    <p className="text-xs text-base-content/70">Te invitaron a enlazar tu POV en Co-Stream</p>
                                </div>
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => handleRespondInvite(room.idBigInt, true)}
                                        className="btn btn-xs h-8 px-3 rounded-vj-sm bg-accent-teal text-surface-950 border-none font-bold gap-1"
                                    >
                                        <FontAwesomeIcon icon={faCheck} aria-hidden="true" />
                                        Aceptar
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleRespondInvite(room.idBigInt, false)}
                                        className="btn btn-xs h-8 px-3 rounded-vj-sm btn-ghost text-brand-red font-bold gap-1"
                                    >
                                        <FontAwesomeIcon icon={faXmark} aria-hidden="true" />
                                        Rechazar
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {/* Salas activas donde soy anfitrión */}
                {myHostedRooms.length > 0 && (
                    <div className="space-y-3">
                        {myHostedRooms.map((room) => (
                            <div
                                key={room.id}
                                className="rounded-vj border border-accent-teal/35 bg-base-100/60 p-4 space-y-3"
                            >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div>
                                        <p className="text-sm font-semibold text-white">{room.title}</p>
                                        <p className="text-xs text-base-content/60">
                                            {room.members.filter((m) => m.inviteStatus === 'accepted').length} / {room.maxMembers} POVs aceptados
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => leaveCostreamRoom(room.idBigInt)}
                                        className="btn btn-xs rounded-vj-sm btn-outline border-brand-red/40 text-brand-red font-bold"
                                    >
                                        Cerrar sala
                                    </button>
                                </div>

                                {otherLiveStreams.length > 0 && (
                                    <div className="flex flex-wrap items-center gap-2">
                                        <select
                                            value={inviteTargetSessionId}
                                            onChange={(e) => setInviteTargetSessionId((e.target as HTMLSelectElement).value)}
                                            className="select select-bordered select-sm bg-base-200 text-xs flex-1 min-w-[200px]"
                                        >
                                            <option value="">Selecciona otro stream para invitar…</option>
                                            {otherLiveStreams.map((s) => (
                                                <option key={s.id} value={s.id}>
                                                    {s.streamer.displayName} — {s.title}
                                                </option>
                                            ))}
                                        </select>
                                        <button
                                            type="button"
                                            disabled={!inviteTargetSessionId}
                                            onClick={() => handleInviteCostream(room.idBigInt)}
                                            className="btn btn-sm btn-primary rounded-vj-sm font-bold text-xs"
                                        >
                                            Invitar POV 2
                                        </button>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}

                {myStreams.length > 0 && (
                    <form onSubmit={handleCreateCostream} className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-2 border-t border-surface-700/70">
                        <div className="md:col-span-5">
                            <select
                                value={costreamHostSessionId}
                                onChange={(e) => setCostreamHostSessionId((e.target as HTMLSelectElement).value)}
                                required
                                className={INPUT_CLASS}
                            >
                                <option value="" className="bg-base-200 text-white">Selecciona tu sesión anfitriona *</option>
                                {myStreams.map((s) => (
                                    <option key={s.id} value={s.id} className="bg-base-200 text-white">
                                        {s.title} ({s.status})
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div className="md:col-span-5">
                            <label htmlFor="costream-room-title" className="sr-only">
                                Nombre de la sala Co-Stream
                            </label>
                            <input
                                id="costream-room-title"
                                type="text"
                                value={costreamTitle}
                                onInput={(e) => setCostreamTitle((e.target as HTMLInputElement).value)}
                                placeholder="Nombre de la sala Co-Stream"
                                className={INPUT_CLASS}
                            />
                        </div>
                        <div className="md:col-span-2">
                            <button
                                type="submit"
                                disabled={costreamBusy || !costreamHostSessionId}
                                className="btn btn-primary h-11 min-h-11 w-full rounded-vj-sm font-bold text-xs"
                            >
                                Crear sala
                            </button>
                        </div>
                    </form>
                )}
            </section>
        </div>
    );
};

export default StreamerProfileManager;
