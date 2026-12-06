import { useCallback, useEffect, useMemo, useState } from 'preact/hooks';
import { route, type RoutableProps } from 'preact-router';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faFilterCircleXmark,
    faLink,
    faMagnifyingGlass,
    faPlus,
    faRadio,
    faSliders,
    faTowerBroadcast,
    faUserAstronaut,
    faXmark,
} from '@fortawesome/free-solid-svg-icons';
import { PageLayout } from '@/components';
import { useSpacetimeDB } from '@/spacetimedb/connection';
import { SITE_FEATURE_FLAGS, parseSiteConfigValue, useSiteConfig } from '@/spacetimedb/useSiteConfig';
import type { Game } from '@/types';
import {
    HighlightedStage,
    STREAM_CATEGORIES,
    StreamCard,
    StreamUrlTester,
    getStreamPlatformMeta,
    parseStreamUrl,
    useStreamReactions,
    useStreamsFeed,
    type AddLocalStreamInput,
    type ParsedStreamUrl,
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

function readQueryStreamParams(routeUrl?: string): { url: string; coUrl: string } {
    let search = '';
    if (routeUrl) {
        const idx = routeUrl.indexOf('?');
        if (idx >= 0) search = routeUrl.slice(idx);
    }
    if (!search && typeof window !== 'undefined' && window.location.search) {
        search = window.location.search;
    }
    if (!search) return { url: '', coUrl: '' };
    const params = new URLSearchParams(search);
    return {
        url: (params.get('url') ?? '').trim(),
        coUrl: (params.get('coUrl') ?? '').trim(),
    };
}

function buildInstantStream(
    id: string,
    slug: string,
    parsed: ParsedStreamUrl,
    input: AddLocalStreamInput,
    badge: string
): StreamItem {
    const streamTitle = input.title?.trim() || `Stream en vivo · ${parsed.displayIdentifier}`;
    const streamerLabel = input.streamerName?.trim() || parsed.displayIdentifier;
    const platformLabel = getStreamPlatformMeta(parsed.platform).label;

    return {
        id,
        slug,
        title: streamTitle,
        description: `Reproductor cargado directamente desde ${parsed.canonicalUrl}.`,
        url: parsed.canonicalUrl,
        platform: parsed.platform,
        category: input.category ?? 'variety',
        status: parsed.kind === 'vod' || parsed.kind === 'clip' ? 'vod' : 'live',
        isHighlighted: Boolean(input.isHighlighted),
        highlightPriority: 98,
        highlightBadge: badge,
        streamer: {
            handle: parsed.displayIdentifier,
            displayName: streamerLabel,
            roleLabel: platformLabel,
        },
        tags: [badge, platformLabel],
        isDemoStub: false,
        createdAt: Date.now(),
    };
}

const StreamsPage = ({ games = [], onGameClick, streamSlug, url }: StreamsPageProps) => {
    const { identity } = useSpacetimeDB();
    const { siteConfigMap, canBypassFeatures, isVisitorPreview } = useSiteConfig();
    const isStreamsDisabledForVisitors =
        canBypassFeatures &&
        !isVisitorPreview &&
        parseSiteConfigValue<boolean>(siteConfigMap[SITE_FEATURE_FLAGS.STREAMS], true) === false;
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
        upsertSession,
        deleteSession,
        setHighlight,
    } = useStreamsFeed();

    const queryParams = useMemo(() => readQueryStreamParams(url), [url]);

    const [selectedStreamId, setSelectedStreamId] = useState<string | null>(null);
    const [ephemeralStream, setEphemeralStream] = useState<StreamItem | null>(null);
    const [autoEmbedActive, setAutoEmbedActive] = useState(false);

    const [coStreamId, setCoStreamId] = useState<string | null>(null);
    const [ephemeralCoStream, setEphemeralCoStream] = useState<StreamItem | null>(null);
    const [coAutoEmbedActive, setCoAutoEmbedActive] = useState(false);

    const [isTheater, setIsTheater] = useState(false);
    const [isTesterOpen, setIsTesterOpen] = useState(false);

    // Filtros del directorio
    const [searchTerm, setSearchTerm] = useState('');
    const [activeCategory, setActiveCategory] = useState<'all' | StreamCategory>('all');
    const [activePlatform, setActivePlatform] = useState<'all' | StreamPlatform>('all');
    const [activeStatus, setActiveStatus] = useState<'all' | StreamStatus>('all');

    // Sincronizar deep-link ?url=... y opcional &coUrl=...
    useEffect(() => {
        if (queryParams.url) {
            const parsedQuery = parseStreamUrl(queryParams.url);
            if (!parsedQuery) {
                setIsTesterOpen(true);
            } else {
                const instantPrimary = buildInstantStream(
                    'query-preview',
                    'preview-url',
                    parsedQuery,
                    { url: queryParams.url },
                    'Enlace directo'
                );
                setEphemeralStream(instantPrimary);
                setSelectedStreamId(instantPrimary.id);
                setAutoEmbedActive(true);
            }
        }

        if (queryParams.coUrl) {
            const parsedCo = parseStreamUrl(queryParams.coUrl);
            if (parsedCo) {
                const instantCo = buildInstantStream(
                    'query-preview-co',
                    'preview-costream-url',
                    parsedCo,
                    { url: queryParams.coUrl },
                    'Co-Stream'
                );
                setEphemeralCoStream(instantCo);
                setCoStreamId(instantCo.id);
                setCoAutoEmbedActive(true);
            }
        }
    }, [queryParams.url, queryParams.coUrl]);

    // Sincronizar ruta /streams/:streamSlug
    useEffect(() => {
        if (!streamSlug) return;
        const normalized = decodeURIComponent(streamSlug).trim().toLowerCase();
        const found = streams.find((s) => s.slug.toLowerCase() === normalized);
        if (found) {
            setEphemeralStream(null);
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
        if (ephemeralStream && selectedStreamId === ephemeralStream.id) {
            return ephemeralStream;
        }
        if (selectedStreamId) {
            const match = streams.find((s) => s.id === selectedStreamId);
            if (match) return match;
        }
        return highlightedStreams[0] ?? streams[0] ?? null;
    }, [ephemeralStream, selectedStreamId, streams, highlightedStreams]);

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
    } = useStreamReactions(activeStream?.sessionIdBigInt ?? null);

    const activeCoStream = useMemo<StreamItem | null>(() => {
        if (!activeStream) return null;
        let candidate: StreamItem | null = null;
        if (ephemeralCoStream && coStreamId === ephemeralCoStream.id) {
            candidate = ephemeralCoStream;
        } else if (coStreamId) {
            candidate = streams.find((s) => s.id === coStreamId) ?? null;
        }
        if (!candidate || candidate.id === activeStream.id) return null;
        return candidate;
    }, [ephemeralCoStream, coStreamId, streams, activeStream]);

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
            setEphemeralStream(null);
            setSelectedStreamId(stream.id);
            setAutoEmbedActive(!stream.isDemoStub);
            if (coStreamId === stream.id) {
                setEphemeralCoStream(null);
                setCoStreamId(null);
                setCoAutoEmbedActive(false);
            }
            scrollToStage();
        },
        [coStreamId]
    );

    const handleAddToCoStream = useCallback(
        (stream: StreamItem) => {
            if (!activeStream || stream.id === activeStream.id) return;
            setEphemeralCoStream(null);
            setCoStreamId(stream.id);
            setCoAutoEmbedActive(!stream.isDemoStub);
            scrollToStage();
        },
        [activeStream]
    );

    const handleSwapCoStream = useCallback(() => {
        if (!activeStream || !activeCoStream) return;
        const currentPrimary = activeStream;
        const currentSecondary = activeCoStream;
        const primaryWasEphemeral = Boolean(ephemeralStream && currentPrimary.id === ephemeralStream.id);
        const secondaryWasEphemeral = Boolean(
            ephemeralCoStream && currentSecondary.id === ephemeralCoStream.id
        );

        const nextPrimaryAuto = coAutoEmbedActive;
        const nextSecondaryAuto = autoEmbedActive;

        setEphemeralStream(secondaryWasEphemeral ? currentSecondary : null);
        setSelectedStreamId(currentSecondary.id);
        setAutoEmbedActive(nextPrimaryAuto);

        setEphemeralCoStream(primaryWasEphemeral ? currentPrimary : null);
        setCoStreamId(currentPrimary.id);
        setCoAutoEmbedActive(nextSecondaryAuto);
    }, [activeStream, activeCoStream, ephemeralStream, ephemeralCoStream, autoEmbedActive, coAutoEmbedActive]);

    const handleClearCoStream = useCallback(() => {
        setEphemeralCoStream(null);
        setCoStreamId(null);
        setCoAutoEmbedActive(false);
    }, []);

    const handleActivateCoStreamPreset = useCallback((primary: StreamItem, secondary: StreamItem) => {
        setEphemeralStream(null);
        setEphemeralCoStream(null);
        setSelectedStreamId(primary.id);
        setCoStreamId(secondary.id);
        setAutoEmbedActive(!primary.isDemoStub);
        setCoAutoEmbedActive(!secondary.isDemoStub);
        scrollToStage();
    }, []);

    const handlePlayTestedUrl = useCallback(
        (parsed: ParsedStreamUrl, input: AddLocalStreamInput) => {
            const now = Date.now();
            const instantStream = buildInstantStream(
                `instant-${now}`,
                'vista-previa-url',
                parsed,
                input,
                'Prueba en vivo'
            );

            setEphemeralStream(instantStream);
            setSelectedStreamId(instantStream.id);
            setAutoEmbedActive(true);
        },
        []
    );

    const handlePlayTestedAsCoStream = useCallback(
        (parsed: ParsedStreamUrl, input: AddLocalStreamInput) => {
            const now = Date.now();
            const instantCo = buildInstantStream(
                `instant-co-${now}`,
                'vista-previa-costream',
                parsed,
                input,
                'Co-Stream'
            );

            setEphemeralCoStream(instantCo);
            setCoStreamId(instantCo.id);
            setCoAutoEmbedActive(true);
        },
        []
    );

    const handlePublishTestedStream = useCallback(
        async (input: AddLocalStreamInput) => {
            const parsed = parseStreamUrl(input.url);
            if (!parsed) throw new Error('URL de stream inválida.');
            await upsertSession({
                title: input.title?.trim() || `Stream de ${parsed.displayIdentifier}`,
                description:
                    input.description?.trim() ||
                    `Transmisión en vivo desde ${getStreamPlatformMeta(parsed.platform).label}.`,
                streamUrl: parsed.canonicalUrl,
                category: input.category ?? 'variety',
                status: parsed.kind === 'vod' || parsed.kind === 'clip' ? 'vod' : 'live',
                tags: [getStreamPlatformMeta(parsed.platform).label],
                gameSlug: input.gameSlug,
                gameTitle: input.gameTitle,
            });
            setEphemeralStream(null);
        },
        [upsertSession]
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
    const canModerateActiveStream = Boolean(
        activeStream &&
            (canModerateInteractions ||
                (identity && activeStream.ownerId && activeStream.ownerId === identity))
    );

    return (
        <PageLayout backButton className="space-y-10 pb-16">
            {/* Compact Broadcast Header */}
            <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                <div className="space-y-2.5 max-w-3xl">
                    <div className="flex flex-wrap items-center gap-2.5">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-red/15 border border-brand-red/35 text-brand-red text-xs font-bold">
                            <FontAwesomeIcon icon={faTowerBroadcast} className="text-[11px]" aria-hidden="true" />
                            {liveCount} en vivo ahora
                        </span>
                        <span className="px-2.5 py-1 rounded-full bg-base-200 border border-surface-700 text-[11px] font-semibold text-base-content/70">
                            En tiempo real · YouTube, Twitch y Kick
                        </span>
                        {isStreamsDisabledForVisitors && (
                            <span
                                data-testid="streams-superadmin-bypass-badge"
                                className="px-2.5 py-1 rounded-full bg-warning/15 border border-warning/40 text-warning text-[11px] font-bold"
                            >
                                Oculto para visitantes · Visible en modo Super Admin
                            </span>
                        )}
                    </div>
                    <h1 className="text-3xl sm:text-5xl font-black text-white leading-tight text-balance">
                        Streams y Torneos
                    </h1>
                    <p className="text-sm sm:text-base text-base-content/75 leading-relaxed text-pretty">
                        Escenario central para transmisiones destacadas, co-streams de la comunidad, torneos esports venezolanos y game jams con participación en tiempo real.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                    {canPublishStream && (
                        <button
                            type="button"
                            onClick={() => route('/profile?tab=streamer')}
                            className="inline-flex items-center gap-2 min-h-11 px-5 rounded-2xl bg-base-200 border border-accent-teal/45 text-accent-teal font-black text-sm hover:bg-accent-teal/15 transition-all cursor-pointer"
                        >
                            <FontAwesomeIcon icon={faTowerBroadcast} aria-hidden="true" />
                            <span>Mi Canal de Stream</span>
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={() => setIsTesterOpen((prev) => !prev)}
                        aria-expanded={isTesterOpen}
                        className="inline-flex items-center gap-2 min-h-11 px-5 rounded-2xl bg-accent-teal text-surface-950 font-black text-sm hover:brightness-110 shadow-lg transition-all cursor-pointer"
                    >
                        <FontAwesomeIcon icon={isTesterOpen ? faXmark : faLink} aria-hidden="true" />
                        <span>{isTesterOpen ? 'Cerrar probador' : 'Probar URL de stream'}</span>
                    </button>
                </div>
            </header>

            {/* Quick Real URL Tester */}
            <StreamUrlTester
                isOpen={isTesterOpen}
                onClose={() => setIsTesterOpen(false)}
                initialUrl={queryParams.url}
                canPublish={canPublishStream}
                onPlayNow={handlePlayTestedUrl}
                onPlayAsCoStream={handlePlayTestedAsCoStream}
                onPublishStream={handlePublishTestedStream}
            />

            {/* Main Highlighted / Co-Stream Stage */}
            {activeStream && activeReactionCounts ? (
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
                    canModerate={canModerateActiveStream}
                    onSubmitQuestion={
                        activeStream.sessionIdBigInt !== undefined
                            ? (body) => submitQuestion(activeStream.sessionIdBigInt!, body)
                            : undefined
                    }
                    onModerateQuestion={moderateQuestion}
                    onOpenUrlTester={() => setIsTesterOpen(true)}
                />
            ) : (
                <section
                    aria-label="Sin transmisiones activas"
                    className="rounded-3xl border border-dashed border-surface-700 bg-base-200/45 py-16 px-6 text-center space-y-4"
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
                                ? 'Tienes rol Streamer activo. Publica tu primera transmisión desde «Mi Canal de Stream» o prueba cualquier URL de YouTube, Twitch o Kick ahora mismo.'
                                : 'Cuando los streamers de la comunidad inicien directo, aparecerán aquí en tiempo real. También puedes cargar una URL pública con el probador.'}
                        </p>
                    </div>
                    <div className="flex flex-wrap justify-center gap-3 pt-1">
                        {canPublishStream && (
                            <button
                                type="button"
                                onClick={() => route('/profile?tab=streamer')}
                                className="btn btn-primary btn-sm rounded-xl font-bold gap-2"
                            >
                                <FontAwesomeIcon icon={faTowerBroadcast} aria-hidden="true" />
                                Configurar mi stream
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => setIsTesterOpen(true)}
                            className="btn btn-outline border-surface-700 hover:border-accent-teal btn-sm rounded-xl font-bold gap-2"
                        >
                            <FontAwesomeIcon icon={faPlus} aria-hidden="true" />
                            Probar URL de stream
                        </button>
                    </div>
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
                <div className="rounded-3xl border border-surface-700 bg-base-200/60 p-4 sm:p-5 space-y-4">
                    <div className="flex flex-col md:flex-row gap-3">
                        <label className="flex items-center gap-3 flex-1 rounded-xl border border-surface-700 bg-base-100/75 px-4 py-2.5 focus-within:border-accent-teal/60 transition-colors">
                            <FontAwesomeIcon icon={faMagnifyingGlass} className="text-base-content/45 text-sm" aria-hidden="true" />
                            <input
                                type="search"
                                value={searchTerm}
                                onInput={(e) => setSearchTerm((e.target as HTMLInputElement).value)}
                                placeholder="Buscar por título, streamer, juego o torneo..."
                                aria-label="Buscar transmisiones"
                                className="flex-1 bg-transparent outline-none text-sm text-white placeholder:text-base-content/45"
                            />
                            {searchTerm && (
                                <button
                                    type="button"
                                    onClick={() => setSearchTerm('')}
                                    aria-label="Limpiar búsqueda"
                                    className="text-base-content/50 hover:text-white cursor-pointer"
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
                                        className={`min-h-10 px-3.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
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
                                className="inline-flex items-center justify-center gap-2 min-h-10 px-3.5 rounded-xl border border-surface-700 bg-base-300/60 text-xs font-bold text-base-content/85 hover:text-white transition-colors cursor-pointer"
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
                                className={`min-h-8 px-3.5 py-1 rounded-full border text-xs font-bold transition-colors cursor-pointer ${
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
                                        className={`min-h-8 px-3.5 py-1 rounded-full border text-xs font-bold transition-colors cursor-pointer ${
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
                                    className={`min-h-8 px-3 py-1 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer ${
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
                    <div className="rounded-3xl border border-dashed border-surface-700 bg-base-200/35 py-16 px-6 text-center space-y-4">
                        <FontAwesomeIcon icon={faRadio} className="text-4xl text-base-content/35" aria-hidden="true" />
                        <div className="space-y-1">
                            <h3 className="text-xl font-black text-white">
                                No hay transmisiones que coincidan con tus filtros
                            </h3>
                            <p className="text-sm text-base-content/65 max-w-md mx-auto">
                                Prueba limpiando los filtros o carga directamente una URL real de YouTube, Twitch o Kick.
                            </p>
                        </div>
                        <div className="flex flex-wrap justify-center gap-3">
                            {hasFilters && (
                                <button
                                    type="button"
                                    onClick={clearFilters}
                                    className="btn btn-outline border-surface-700 btn-sm rounded-xl font-bold"
                                >
                                    Limpiar filtros
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => setIsTesterOpen(true)}
                                className="btn btn-primary btn-sm rounded-xl font-bold gap-2"
                            >
                                <FontAwesomeIcon icon={faPlus} aria-hidden="true" />
                                Probar URL de stream
                            </button>
                        </div>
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
                                    onAddToCoStream={handleAddToCoStream}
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
                className="rounded-3xl border border-surface-700 bg-gradient-to-r from-base-200 via-base-200 to-accent-teal-dark/15 p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6"
            >
                <div className="flex items-start gap-4 max-w-2xl">
                    <span className="w-12 h-12 rounded-2xl bg-accent-teal/15 border border-accent-teal/35 flex items-center justify-center text-accent-teal flex-shrink-0">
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
                        className="inline-flex items-center gap-2 min-h-11 px-5 rounded-2xl bg-base-100 border border-surface-700 hover:border-accent-teal text-white font-bold text-xs sm:text-sm transition-colors cursor-pointer"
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
