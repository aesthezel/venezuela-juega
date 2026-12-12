import { useCallback, useEffect, useMemo, useState } from 'preact/hooks';
import { route, type RoutableProps } from 'preact-router';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faArrowLeft,
    faFilterCircleXmark,
    faMagnifyingGlass,
    faRadio,
    faSliders,
    faTowerBroadcast,
    faUserAstronaut,
    faXmark,
} from '@fortawesome/free-solid-svg-icons';
import { PageLayout } from '@/components';
import { useSpacetimeDB } from '@/spacetimedb/connection';
import { SITE_FEATURE_FLAGS, parseSectionState, useSiteConfig } from '@/spacetimedb/useSiteConfig';
import type { Game } from '@/types';
import {
    HighlightedStage,
    STREAM_CATEGORIES,
    StreamCard,
    StreamsHeroSlider,
    getStreamPlatformMeta,
    parseStreamUrl,
    useStreamReactions,
    useStreamsFeed,
    type StreamCategory,
    type StreamCoStreamPreset,
    type StreamItem,
    type StreamPlatform,
    type StreamStatus,
} from '@/features/streams';

interface StreamsPageProps extends RoutableProps {
    games?: Game[];
    onGameClick?: (game: Game) => void;
    streamSlug?: string;
    url?: string;
}

const StreamsPage = ({ games = [], onGameClick, streamSlug }: StreamsPageProps) => {
    const { identity } = useSpacetimeDB();
    const { siteConfigMap, canBypassFeatures, isVisitorPreview } = useSiteConfig();
    const isStreamsDisabledForVisitors =
        canBypassFeatures &&
        !isVisitorPreview &&
        parseSectionState(siteConfigMap[SITE_FEATURE_FLAGS.STREAMS]).status !== 'enabled';

    const {
        streams,
        highlightedStreams,
        costreamRooms,
        liveCount,
        isLoading,
        canPublishStream,
        canHighlightStream,
        canManageAnyStream,
        canModerateInteractions,
        deleteSession,
        setHighlight,
    } = useStreamsFeed();

    const [selectedStreamId, setSelectedStreamId] = useState<string | null>(null);
    const [autoEmbedActive, setAutoEmbedActive] = useState(false);

    const [coStreamId, setCoStreamId] = useState<string | null>(null);
    const [activeCoStreamRoomId, setActiveCoStreamRoomId] = useState<string | null>(null);
    const [coAutoEmbedActive, setCoAutoEmbedActive] = useState(false);

    const [isTheater, setIsTheater] = useState(false);

    // Filtros del directorio
    const [searchTerm, setSearchTerm] = useState('');
    const [activeCategory, setActiveCategory] = useState<'all' | StreamCategory>('all');
    const [activePlatform, setActivePlatform] = useState<'all' | StreamPlatform>('all');
    const [activeStatus, setActiveStatus] = useState<'all' | StreamStatus>('all');

    // Sincronizar ruta /streams/:streamSlug
    useEffect(() => {
        if (!streamSlug) return;
        let normalized = streamSlug.trim().toLowerCase();
        try {
            normalized = decodeURIComponent(streamSlug).trim().toLowerCase();
        } catch {
            // Keep raw slug on malformed percent-encoding
        }
        const found = streams.find((s) => s.slug.toLowerCase() === normalized);
        if (found) {
            setSelectedStreamId(found.id);
        }
    }, [streamSlug, streams]);

    const gamesBySlug = useMemo(() => {
        const map = new Map<string, Game>();
        for (const g of games) {
            map.set(g.slug.toLowerCase(), g);
        }
        return map;
    }, [games]);

    const activeStream = useMemo<StreamItem | null>(() => {
        if (!selectedStreamId) return null;
        return streams.find((s) => s.id === selectedStreamId) ?? null;
    }, [selectedStreamId, streams]);

    // Escaparate inicial (cuando aún no se ha hecho clic en ningún stream):
    // combina destacados + transmisiones con más visitas actuales en la página.
    const sliderStreams = useMemo<StreamItem[]>(() => {
        const MAX_SLIDES = 6;
        const picked: StreamItem[] = [];
        const seen = new Set<string>();

        const sortedHighlighted = [...highlightedStreams].sort((a, b) => {
            if (b.highlightPriority !== a.highlightPriority) {
                return b.highlightPriority - a.highlightPriority;
            }
            const siteDiff = (b.siteViewerCount ?? 0) - (a.siteViewerCount ?? 0);
            if (siteDiff !== 0) return siteDiff;
            return (b.viewerCount ?? 0) - (a.viewerCount ?? 0);
        });

        for (const item of sortedHighlighted) {
            if (picked.length >= MAX_SLIDES) break;
            if (!seen.has(item.id)) {
                seen.add(item.id);
                picked.push(item);
            }
        }

        const remainingByVisits = streams
            .filter((item) => !seen.has(item.id))
            .sort((a, b) => {
                const liveA = a.status === 'live' ? 1 : 0;
                const liveB = b.status === 'live' ? 1 : 0;
                if (liveB !== liveA) return liveB - liveA;
                const siteDiff = (b.siteViewerCount ?? 0) - (a.siteViewerCount ?? 0);
                if (siteDiff !== 0) return siteDiff;
                const extDiff = (b.viewerCount ?? 0) - (a.viewerCount ?? 0);
                if (extDiff !== 0) return extDiff;
                return b.createdAt - a.createdAt;
            });

        for (const item of remainingByVisits) {
            if (picked.length >= MAX_SLIDES) break;
            seen.add(item.id);
            picked.push(item);
        }

        return picked;
    }, [highlightedStreams, streams]);

    const activeCoStream = useMemo<StreamItem | null>(() => {
        if (!activeStream || !coStreamId) return null;
        const candidate = streams.find((s) => s.id === coStreamId) ?? null;
        if (!candidate || candidate.id === activeStream.id) return null;
        return candidate;
    }, [coStreamId, streams, activeStream]);

    const activeCoStreamRoom = useMemo(
        () =>
            activeCoStreamRoomId
                ? costreamRooms.find((r) => r.id === activeCoStreamRoomId && r.status === 'active') ?? null
                : null,
        [costreamRooms, activeCoStreamRoomId]
    );

    // Clave de sala para el chat temporal: sala Co-Stream oficial o sesión individual
    const activeChatRoomKey = useMemo<string | null>(() => {
        if (activeCoStream && activeCoStreamRoom) {
            return `costream:${activeCoStreamRoom.id}`;
        }
        if (activeStream?.sessionIdBigInt !== undefined) {
            return `stream:${activeStream.sessionIdBigInt.toString()}`;
        }
        return null;
    }, [activeCoStream, activeCoStreamRoom, activeStream]);

    const activeChatRoomLabel = useMemo<string>(() => {
        if (activeCoStream && activeCoStreamRoom) {
            return `Sala Co-Stream · ${activeCoStreamRoom.title}`;
        }
        if (activeCoStream) {
            return 'Chat temporal · Co-Stream';
        }
        return 'Chat temporal del stream';
    }, [activeCoStream, activeCoStreamRoom]);

    const canModerateActiveStream = Boolean(
        activeStream &&
            (canModerateInteractions ||
                (identity && activeStream.ownerId && activeStream.ownerId === identity) ||
                (identity && activeCoStreamRoom && activeCoStreamRoom.hostOwnerId === identity))
    );

    const {
        sendReaction,
        getReactionCounts,
        getFloatingForStream,
        getHypeLevel,
        votePoll,
        votedOptionByPollId,
        getPollOptions,
        questions,
        submitQuestion,
        moderateQuestion,
        chatMessages,
        chatCooldownSeconds,
        activeViewerCount,
        sendChatMessage,
        deleteChatMessage,
    } = useStreamReactions(
        activeStream?.sessionIdBigInt ?? null,
        activeChatRoomKey,
        canModerateActiveStream
    );

    const activeParsed = useMemo(
        () => (activeStream ? parseStreamUrl(activeStream.url, { autoplay: autoEmbedActive }) : null),
        [activeStream, autoEmbedActive]
    );

    // El 2.º reproductor en Co-Stream siempre inicia silenciado para evitar eco entre streams
    const activeCoParsed = useMemo(
        () =>
            activeCoStream
                ? parseStreamUrl(activeCoStream.url, { autoplay: coAutoEmbedActive, muted: true })
                : null,
        [activeCoStream, coAutoEmbedActive]
    );

    const activeLinkedGame = activeStream?.gameSlug
        ? gamesBySlug.get(activeStream.gameSlug.toLowerCase())
        : undefined;

    // Salas Co-Stream reales de SpacetimeDB (solo miembros con consentimiento 'accepted')
    const coStreamPresets = useMemo(() => {
        const out: Array<{ preset: StreamCoStreamPreset; primary: StreamItem; secondary: StreamItem }> = [];
        for (const room of costreamRooms) {
            if (room.status !== 'active') continue;
            const accepted = room.members
                .filter((m) => m.inviteStatus === 'accepted')
                .sort((a, b) => a.slotOrder - b.slotOrder);
            if (accepted.length < 2) continue;
            const primary = streams.find((s) => s.id === accepted[0].streamSessionId);
            const secondary = streams.find((s) => s.id === accepted[1].streamSessionId);
            if (primary && secondary && primary.id !== secondary.id) {
                out.push({
                    preset: {
                        id: room.id,
                        slug: room.slug,
                        title: room.title,
                        description: room.description,
                        gameSlug: room.gameSlug,
                        gameTitle: room.gameTitle,
                        primaryStreamId: primary.id,
                        secondaryStreamId: secondary.id,
                        consentStatus: 'accepted',
                    },
                    primary,
                    secondary,
                });
            }
        }
        return out;
    }, [costreamRooms, streams]);

    const scrollToStage = () => {
        if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    };

    const handleSelectStream = useCallback(
        (stream: StreamItem) => {
            setSelectedStreamId(stream.id);
            setAutoEmbedActive(!stream.isDemoStub);
            if (coStreamId === stream.id) {
                setCoStreamId(null);
                setActiveCoStreamRoomId(null);
                setCoAutoEmbedActive(false);
            }
            scrollToStage();
        },
        [coStreamId]
    );

    const handleAddToCoStream = useCallback(
        (stream: StreamItem) => {
            if (!activeStream || stream.id === activeStream.id) return;
            setCoStreamId(stream.id);
            setActiveCoStreamRoomId(null);
            setCoAutoEmbedActive(!stream.isDemoStub);
            scrollToStage();
        },
        [activeStream]
    );

    const handleSwapCoStream = useCallback(() => {
        if (!activeStream || !activeCoStream) return;
        const currentPrimary = activeStream;
        const currentSecondary = activeCoStream;
        const nextPrimaryAuto = coAutoEmbedActive;
        const nextSecondaryAuto = autoEmbedActive;

        setSelectedStreamId(currentSecondary.id);
        setAutoEmbedActive(nextPrimaryAuto);
        setCoStreamId(currentPrimary.id);
        setCoAutoEmbedActive(nextSecondaryAuto);
    }, [activeStream, activeCoStream, autoEmbedActive, coAutoEmbedActive]);

    const handleClearCoStream = useCallback(() => {
        setCoStreamId(null);
        setActiveCoStreamRoomId(null);
        setCoAutoEmbedActive(false);
    }, []);

    const handleActivateCoStreamPreset = useCallback(
        (primary: StreamItem, secondary: StreamItem, roomId?: string) => {
            setSelectedStreamId(primary.id);
            setCoStreamId(secondary.id);
            setActiveCoStreamRoomId(roomId ?? null);
            setAutoEmbedActive(!primary.isDemoStub);
            setCoAutoEmbedActive(!secondary.isDemoStub);
            scrollToStage();
        },
        []
    );

    const handleToggleHighlight = useCallback(
        (stream: StreamItem) => {
            if (!canHighlightStream || stream.sessionIdBigInt === undefined) return;
            void setHighlight(
                stream.sessionIdBigInt,
                !stream.isHighlighted,
                !stream.isHighlighted ? 90 : 50,
                !stream.isHighlighted ? 'Destacado' : ''
            );
        },
        [canHighlightStream, setHighlight]
    );

    const handleDeleteStream = useCallback(
        (stream: StreamItem) => {
            if (stream.sessionIdBigInt === undefined) return;
            void deleteSession(stream.sessionIdBigInt);
            if (selectedStreamId === stream.id) {
                setSelectedStreamId(null);
                setAutoEmbedActive(false);
            }
            if (coStreamId === stream.id) {
                setCoStreamId(null);
                setActiveCoStreamRoomId(null);
                setCoAutoEmbedActive(false);
            }
        },
        [deleteSession, selectedStreamId, coStreamId]
    );

    const filteredStreams = useMemo(() => {
        const q = searchTerm.trim().toLowerCase();
        return streams.filter((item) => {
            if (activeCategory !== 'all' && item.category !== activeCategory) return false;
            if (activePlatform !== 'all' && item.platform !== activePlatform) return false;
            if (activeStatus !== 'all' && item.status !== activeStatus) return false;

            if (q.length >= 2) {
                const haystack = [
                    item.title,
                    item.description,
                    item.streamer.displayName,
                    item.streamer.handle,
                    item.gameTitle ?? '',
                    item.tournament?.name ?? '',
                    item.tournament?.gameTitle ?? '',
                    ...item.tags,
                ]
                    .join(' ')
                    .toLowerCase();
                if (!haystack.includes(q)) return false;
            }
            return true;
        });
    }, [streams, activeCategory, activePlatform, activeStatus, searchTerm]);

    const hasFilters = Boolean(
        searchTerm.trim() ||
            activeCategory !== 'all' ||
            activePlatform !== 'all' ||
            activeStatus !== 'all'
    );

    const clearFilters = () => {
        setSearchTerm('');
        setActiveCategory('all');
        setActivePlatform('all');
        setActiveStatus('all');
    };

    const activeReactionCounts = activeStream ? getReactionCounts(activeStream) : undefined;
    const activeFloatingReactions = activeStream ? getFloatingForStream(activeStream.id) : [];
    const activeHypeLevel = activeStream ? getHypeLevel(activeStream) : 0;
    const activePollOptions = activeStream?.poll ? getPollOptions(activeStream.poll) : [];
    const activePollVote = activeStream?.poll ? votedOptionByPollId[activeStream.poll.id] : undefined;

    return (
        <PageLayout backButton className="space-y-10 pb-16">
            {/* Compact Broadcast Header */}
            <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                <div className="space-y-2.5 max-w-3xl">
                    <div className="flex flex-wrap items-center gap-2.5">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-red/15 border border-brand-red/35 text-brand-red text-xs font-bold">
                            <FontAwesomeIcon icon={faTowerBroadcast} className="text-xs" aria-hidden="true" />
                            {liveCount} en vivo ahora
                        </span>
                        {isStreamsDisabledForVisitors && (
                            <span
                                data-testid="streams-superadmin-bypass-badge"
                                className="px-2.5 py-1 rounded-full bg-warning/15 border border-warning/40 text-warning text-xs font-bold"
                            >
                                Oculto para visitantes · Visible en modo Super Admin
                            </span>
                        )}
                    </div>
                    <h1 className="text-3xl sm:text-5xl font-black text-white leading-tight text-balance">
                        Transmisiones en vivo
                    </h1>
                    <p className="text-sm sm:text-base text-base-content/75 leading-relaxed text-pretty">
                        Escenario central para transmisiones destacadas, co-streams de la comunidad, torneos esports venezolanos y game jams con chat temporal y participación en tiempo real.
                    </p>
                </div>

                {canPublishStream && (
                    <div className="flex flex-wrap items-center gap-3">
                        <button
                            type="button"
                            onClick={() => route('/profile?tab=streamer')}
                            className="inline-flex items-center gap-2 min-h-11 px-5 rounded-vj-sm bg-accent-teal text-surface-950 font-black text-sm hover:brightness-110 shadow-lg transition-all cursor-pointer"
                        >
                            <FontAwesomeIcon icon={faTowerBroadcast} aria-hidden="true" />
                            <span>Mi Canal de Stream</span>
                        </button>
                    </div>
                )}
            </header>

            {/* Main Highlighted / Co-Stream Stage OR Initial Hero Slider */}
            {activeStream && activeReactionCounts ? (
                <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                        <button
                            type="button"
                            data-testid="back-to-streams-showcase-btn"
                            onClick={() => {
                                setSelectedStreamId(null);
                                setAutoEmbedActive(false);
                                handleClearCoStream();
                            }}
                            className="inline-flex items-center gap-2 min-h-11 px-3.5 py-1.5 rounded-vj-sm border border-surface-700 bg-base-200/75 hover:border-accent-teal/55 text-xs font-bold text-base-content/85 hover:text-white transition-colors cursor-pointer"
                        >
                            <FontAwesomeIcon icon={faArrowLeft} className="text-xs" aria-hidden="true" />
                            <span>Volver al escaparate</span>
                        </button>
                    </div>
                    <HighlightedStage
                        stream={activeStream}
                        highlightedStreams={highlightedStreams}
                        parsed={activeParsed}
                        isTheater={isTheater}
                        onToggleTheater={() => setIsTheater((prev) => !prev)}
                        autoEmbed={autoEmbedActive}
                        coStream={activeCoStream}
                        coParsed={activeCoParsed}
                        coAutoEmbed={coAutoEmbedActive}
                        coStreamPresets={coStreamPresets}
                        onSwapCoStream={handleSwapCoStream}
                        onClearCoStream={handleClearCoStream}
                        onActivateCoStreamPreset={handleActivateCoStreamPreset}
                        linkedGame={activeLinkedGame}
                        onGameClick={onGameClick}
                        onSelectStream={handleSelectStream}
                        reactionCounts={activeReactionCounts}
                        floatingReactions={activeFloatingReactions}
                        hypeLevel={activeHypeLevel}
                        onReact={(key) => sendReaction(activeStream, key)}
                        pollOptions={activePollOptions}
                        votedOptionId={activePollVote}
                        onVotePoll={votePoll}
                        questions={questions}
                        chatMessages={chatMessages}
                        chatCooldownSeconds={chatCooldownSeconds}
                        activeViewerCount={activeViewerCount}
                        chatRoomLabel={activeChatRoomLabel}
                        currentIdentity={identity}
                        canModerate={canModerateActiveStream}
                        onSendChatMessage={
                            activeChatRoomKey
                                ? (body) => sendChatMessage(activeChatRoomKey, body)
                                : undefined
                        }
                        onDeleteChatMessage={deleteChatMessage}
                        onSubmitQuestion={
                            activeStream.sessionIdBigInt !== undefined
                                ? (body) => submitQuestion(activeStream.sessionIdBigInt!, body)
                                : undefined
                        }
                        onModerateQuestion={moderateQuestion}
                    />
                </div>
            ) : sliderStreams.length > 0 ? (
                <StreamsHeroSlider
                    slides={sliderStreams}
                    gamesBySlug={gamesBySlug}
                    onSelectStream={handleSelectStream}
                    onGameClick={onGameClick}
                />
            ) : (
                <section
                    aria-label="Sin transmisiones activas"
                    className="rounded-vj border border-dashed border-surface-700 bg-base-200/45 py-16 px-6 text-center space-y-4"
                >
                    <FontAwesomeIcon icon={faRadio} className="text-4xl text-accent-teal/70" aria-hidden="true" />
                    <div className="space-y-1.5 max-w-lg mx-auto">
                        <h2 className="text-2xl font-black text-white">
                            {isLoading
                                ? 'Conectando con las transmisiones en vivo…'
                                : 'Aún no hay transmisiones activas en este momento'}
                        </h2>
                        <p className="text-sm text-base-content/70 leading-relaxed">
                            {canPublishStream
                                ? 'Tienes rol Streamer activo. Publica tu primera transmisión desde «Mi Canal de Stream» en tu perfil.'
                                : 'Cuando los streamers de la comunidad inicien directo, aparecerán aquí en tiempo real.'}
                        </p>
                    </div>
                    {canPublishStream && (
                        <div className="flex flex-wrap justify-center gap-3 pt-1">
                            <button
                                type="button"
                                onClick={() => route('/profile?tab=streamer')}
                                className="btn btn-primary btn-sm min-h-11 rounded-vj-sm font-bold gap-2"
                            >
                                <FontAwesomeIcon icon={faTowerBroadcast} aria-hidden="true" />
                                Configurar mi stream
                            </button>
                        </div>
                    )}
                </section>
            )}

            {/* Directory: Varied Streams & Tournaments */}
            <section aria-labelledby="streams-directory-heading" className="space-y-6 pt-4 border-t border-surface-700/70">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                    <div>
                        <h2 id="streams-directory-heading" className="text-2xl sm:text-3xl font-black text-white">
                            Explorar transmisiones
                        </h2>
                        <p className="text-xs sm:text-sm text-base-content/65">
                            Filtra por categoría, plataforma o estado para descubrir streams variados, co-streams y eventos esports.
                        </p>
                    </div>
                    <span className="text-xs font-bold text-base-content/55">
                        {filteredStreams.length} {filteredStreams.length === 1 ? 'transmisión' : 'transmisiones'}
                    </span>
                </div>

                {/* Directory Filters */}
                <div className="rounded-vj border border-surface-700 bg-base-200/60 p-4 sm:p-5 space-y-4">
                    <div className="flex flex-col md:flex-row gap-3">
                        <label className="flex items-center gap-3 flex-1 rounded-vj-sm border border-surface-700 bg-base-100/75 px-4 py-2.5 focus-within:border-accent-teal/60 transition-colors">
                            <FontAwesomeIcon icon={faMagnifyingGlass} className="text-base-content/45 text-sm" aria-hidden="true" />
                            <input
                                type="search"
                                value={searchTerm}
                                onInput={(e) => setSearchTerm((e.target as HTMLInputElement).value)}
                                placeholder="Buscar por título, streamer, juego o torneo..."
                                aria-label="Buscar transmisiones"
                                className="flex-1 bg-transparent text-sm text-white placeholder:text-base-content/45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal"
                            />
                            {searchTerm && (
                                <button
                                    type="button"
                                    onClick={() => setSearchTerm('')}
                                    aria-label="Limpiar búsqueda"
                                    className="min-h-11 min-w-11 inline-flex items-center justify-center rounded-vj-sm text-base-content/50 hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal"
                                >
                                    <FontAwesomeIcon icon={faXmark} aria-hidden="true" />
                                </button>
                            )}
                        </label>

                        {/* Platform Filter */}
                        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrar por plataforma">
                            {(['all', 'youtube', 'twitch', 'kick'] as const).map((plat) => {
                                const selected = activePlatform === plat;
                                const label =
                                    plat === 'all' ? 'Todas las plataformas' : getStreamPlatformMeta(plat).label;
                                return (
                                    <button
                                        key={plat}
                                        type="button"
                                        aria-pressed={selected}
                                        onClick={() => setActivePlatform(plat)}
                                        className={`min-h-11 px-3.5 rounded-vj-sm border text-xs font-bold transition-colors cursor-pointer ${
                                            selected
                                                ? 'border-accent-teal/55 bg-accent-teal/15 text-accent-teal'
                                                : 'border-surface-700 bg-base-100/60 text-base-content/75 hover:text-white'
                                        }`}
                                    >
                                        {label}
                                    </button>
                                );
                            })}
                        </div>

                        {hasFilters && (
                            <button
                                type="button"
                                onClick={clearFilters}
                                className="inline-flex items-center justify-center gap-2 min-h-11 px-3.5 rounded-vj-sm border border-surface-700 bg-base-300/60 text-xs font-bold text-base-content/85 hover:text-white transition-colors cursor-pointer"
                            >
                                <FontAwesomeIcon icon={faFilterCircleXmark} aria-hidden="true" />
                                <span>Limpiar</span>
                            </button>
                        )}
                    </div>

                    {/* Category + Status Chips */}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filtrar por categoría">
                            <button
                                type="button"
                                aria-pressed={activeCategory === 'all'}
                                onClick={() => setActiveCategory('all')}
                                className={`min-h-11 px-3.5 py-1 rounded-vj-sm border text-xs font-bold transition-colors cursor-pointer ${
                                    activeCategory === 'all'
                                        ? 'border-accent-teal/50 bg-accent-teal/15 text-accent-teal'
                                        : 'border-surface-700 text-base-content/70 hover:text-white'
                                }`}
                            >
                                Todas
                            </button>
                            {STREAM_CATEGORIES.map((cat) => {
                                const selected = activeCategory === cat.value;
                                return (
                                    <button
                                        key={cat.value}
                                        type="button"
                                        aria-pressed={selected}
                                        onClick={() => setActiveCategory(selected ? 'all' : cat.value)}
                                        className={`min-h-11 px-3.5 py-1 rounded-vj-sm border text-xs font-bold transition-colors cursor-pointer ${
                                            selected
                                                ? 'border-accent-teal/50 bg-accent-teal/15 text-accent-teal'
                                                : 'border-surface-700 text-base-content/70 hover:text-white'
                                        }`}
                                    >
                                        {cat.label}
                                    </button>
                                );
                            })}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrar por estado">
                            {(
                                [
                                    { key: 'all', label: 'Todos' },
                                    { key: 'live', label: 'En vivo' },
                                    { key: 'scheduled', label: 'Programados' },
                                    { key: 'vod', label: 'VOD' },
                                ] as const
                            ).map((st) => (
                                <button
                                    key={st.key}
                                    type="button"
                                    aria-pressed={activeStatus === st.key}
                                    onClick={() => setActiveStatus(st.key)}
                                    className={`min-h-11 px-3 py-1 rounded-vj-sm border text-xs font-bold transition-colors cursor-pointer ${
                                        activeStatus === st.key
                                            ? 'border-brand-gold/50 bg-brand-gold/15 text-brand-gold'
                                            : 'border-surface-700 text-base-content/65 hover:text-white'
                                    }`}
                                >
                                    {st.label}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Streams Grid */}
                {filteredStreams.length === 0 ? (
                    <div className="rounded-vj border border-dashed border-surface-700 bg-base-200/35 py-16 px-6 text-center space-y-4">
                        <FontAwesomeIcon icon={faRadio} className="text-4xl text-base-content/35" aria-hidden="true" />
                        <div className="space-y-1">
                            <h3 className="text-xl font-black text-white">
                                No hay transmisiones que coincidan con tus filtros
                            </h3>
                            <p className="text-sm text-base-content/65 max-w-md mx-auto">
                                Prueba limpiando los filtros para ver todas las transmisiones activas o programadas.
                            </p>
                        </div>
                        {hasFilters && (
                            <div className="flex flex-wrap justify-center gap-3">
                                <button
                                    type="button"
                                    onClick={clearFilters}
                                    className="btn btn-outline border-surface-700 btn-sm min-h-11 rounded-vj-sm font-bold"
                                >
                                    Limpiar filtros
                                </button>
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                        {filteredStreams.map((stream) => {
                            const isOwner = Boolean(identity && stream.ownerId === identity);
                            return (
                                <StreamCard
                                    key={stream.id}
                                    stream={stream}
                                    isActive={Boolean(activeStream && stream.id === activeStream.id)}
                                    isCoStreamActive={Boolean(activeCoStream && stream.id === activeCoStream.id)}
                                    linkedGame={
                                        stream.gameSlug
                                            ? gamesBySlug.get(stream.gameSlug.toLowerCase())
                                            : undefined
                                    }
                                    onSelect={handleSelectStream}
                                    onAddToCoStream={activeStream ? handleAddToCoStream : undefined}
                                    onGameClick={onGameClick}
                                    canToggleHighlight={canHighlightStream && stream.sessionIdBigInt !== undefined}
                                    onToggleHighlight={handleToggleHighlight}
                                    canDelete={(isOwner || canManageAnyStream) && stream.sessionIdBigInt !== undefined}
                                    onDeleteStream={handleDeleteStream}
                                />
                            );
                        })}
                    </div>
                )}
            </section>

            {/* Creator / Streamer Profile Integration CTA */}
            <section
                aria-label="Integración con perfiles de streamer"
                className="rounded-vj border border-surface-700 bg-gradient-to-r from-base-200 via-base-200 to-accent-teal-dark/15 p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6"
            >
                <div className="flex items-start gap-4 max-w-2xl">
                    <span className="w-12 h-12 rounded-vj bg-accent-teal/15 border border-accent-teal/35 flex items-center justify-center text-accent-teal flex-shrink-0">
                        <FontAwesomeIcon icon={faUserAstronaut} className="text-lg" aria-hidden="true" />
                    </span>
                    <div className="space-y-1">
                        <h2 className="text-lg sm:text-xl font-black text-white">
                            ¿Haces streams o transmites torneos?
                        </h2>
                        <p className="text-xs sm:text-sm text-base-content/75 leading-relaxed">
                            {canPublishStream
                                ? 'Tu cuenta ya cuenta con permisos de Streamer. Registra tus canales de Twitch, YouTube o Kick, activa transmisiones en vivo y arma salas Co-Stream desde tu perfil.'
                                : 'Agrega tus enlaces de Twitch, YouTube o Kick en tu perfil de Venezuela Juega. Al recibir el rol de Streamer podrás publicar tus directos y salas Co-Stream directamente aquí.'}
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 flex-shrink-0">
                    <button
                        type="button"
                        onClick={() => route(canPublishStream ? '/profile?tab=streamer' : '/profile?tab=account')}
                        className="inline-flex items-center gap-2 min-h-11 px-5 rounded-vj-sm bg-base-100 border border-surface-700 hover:border-accent-teal text-white font-bold text-xs sm:text-sm transition-colors cursor-pointer"
                    >
                        <FontAwesomeIcon icon={faSliders} className="text-accent-teal" aria-hidden="true" />
                        <span>{canPublishStream ? 'Gestionar mi canal de stream' : 'Configurar canal en mi perfil'}</span>
                    </button>
                </div>
            </section>
        </PageLayout>
    );
};

export default StreamsPage;
