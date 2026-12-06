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

function readQueryStreamUrl(routeUrl?: string): string {
    if (routeUrl) {
        const idx = routeUrl.indexOf('?');
        if (idx >= 0) {
            const val = new URLSearchParams(routeUrl.slice(idx)).get('url');
            if (val) return val.trim();
        }
    }
    if (typeof window !== 'undefined' && window.location.search) {
        const val = new URLSearchParams(window.location.search).get('url');
        if (val) return val.trim();
    }
    return '';
}

const StreamsPage = ({ games = [], onGameClick, streamSlug, url }: StreamsPageProps) => {
    const {
        streams,
        highlightedStreams,
        liveCount,
        addLocalStream,
        removeLocalStream,
        toggleLocalHighlight,
    } = useStreamsFeed();

    const {
        sendReaction,
        getReactionCounts,
        getFloatingForStream,
        getHypeLevel,
        votePoll,
        votedOptionByPollId,
        getPollOptions,
    } = useStreamReactions();

    const queryStreamUrl = useMemo(() => readQueryStreamUrl(url), [url]);

    const [selectedStreamId, setSelectedStreamId] = useState<string | null>(null);
    const [ephemeralStream, setEphemeralStream] = useState<StreamItem | null>(null);
    const [autoEmbedActive, setAutoEmbedActive] = useState(false);
    const [isTheater, setIsTheater] = useState(false);
    const [isTesterOpen, setIsTesterOpen] = useState(false);

    // Filtros del directorio
    const [searchTerm, setSearchTerm] = useState('');
    const [activeCategory, setActiveCategory] = useState<'all' | StreamCategory>('all');
    const [activePlatform, setActivePlatform] = useState<'all' | StreamPlatform>('all');
    const [activeStatus, setActiveStatus] = useState<'all' | StreamStatus>('all');

    // Sincronizar deep-link ?url=...
    useEffect(() => {
        if (!queryStreamUrl) return;
        const parsedQuery = parseStreamUrl(queryStreamUrl);
        if (!parsedQuery) {
            setIsTesterOpen(true);
            return;
        }
        setEphemeralStream({
            id: 'query-preview',
            slug: 'preview-url',
            title: `Stream en vivo · ${parsedQuery.displayIdentifier}`,
            description: `Reproducción directa desde enlace compartido (${parsedQuery.canonicalUrl}).`,
            url: parsedQuery.canonicalUrl,
            platform: parsedQuery.platform,
            category: 'variety',
            status: parsedQuery.kind === 'vod' || parsedQuery.kind === 'clip' ? 'vod' : 'live',
            isHighlighted: true,
            highlightPriority: 100,
            highlightBadge: 'Enlace directo',
            streamer: {
                handle: parsedQuery.displayIdentifier,
                displayName: parsedQuery.displayIdentifier,
                roleLabel: getStreamPlatformMeta(parsedQuery.platform).label,
            },
            tags: ['Enlace directo', getStreamPlatformMeta(parsedQuery.platform).label],
            isDemoStub: false,
            createdAt: Date.now(),
        });
        setSelectedStreamId('query-preview');
        setAutoEmbedActive(true);
    }, [queryStreamUrl]);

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

    const activeStream = useMemo<StreamItem>(() => {
        if (ephemeralStream && selectedStreamId === ephemeralStream.id) {
            return ephemeralStream;
        }
        if (selectedStreamId) {
            const match = streams.find((s) => s.id === selectedStreamId);
            if (match) return match;
        }
        return highlightedStreams[0] ?? streams[0];
    }, [ephemeralStream, selectedStreamId, streams, highlightedStreams]);

    const activeParsed = useMemo(
        () => parseStreamUrl(activeStream.url, { autoplay: autoEmbedActive }),
        [activeStream.url, autoEmbedActive]
    );

    const activeLinkedGame = activeStream.gameSlug
        ? gamesBySlug.get(activeStream.gameSlug.toLowerCase())
        : undefined;

    const handleSelectStream = useCallback((stream: StreamItem) => {
        setEphemeralStream(null);
        setSelectedStreamId(stream.id);
        setAutoEmbedActive(!stream.isDemoStub);
        if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    }, []);

    const handlePlayTestedUrl = useCallback(
        (parsed: ParsedStreamUrl, input: AddLocalStreamInput) => {
            const now = Date.now();
            const streamTitle =
                input.title?.trim() || `Stream en vivo · ${parsed.displayIdentifier}`;
            const streamerLabel = input.streamerName?.trim() || parsed.displayIdentifier;

            const instantStream: StreamItem = {
                id: `instant-${now}`,
                slug: 'vista-previa-url',
                title: streamTitle,
                description: `Reproductor cargado directamente desde ${parsed.canonicalUrl}.`,
                url: parsed.canonicalUrl,
                platform: parsed.platform,
                category: input.category ?? 'variety',
                status: parsed.kind === 'vod' || parsed.kind === 'clip' ? 'vod' : 'live',
                isHighlighted: Boolean(input.isHighlighted),
                highlightPriority: 98,
                highlightBadge: 'Prueba en vivo',
                streamer: {
                    handle: parsed.displayIdentifier,
                    displayName: streamerLabel,
                    roleLabel: getStreamPlatformMeta(parsed.platform).label,
                },
                tags: ['URL probada', getStreamPlatformMeta(parsed.platform).label],
                isDemoStub: false,
                createdAt: now,
            };

            setEphemeralStream(instantStream);
            setSelectedStreamId(instantStream.id);
            setAutoEmbedActive(true);
        },
        []
    );

    const handleSaveLocal = useCallback(
        (input: AddLocalStreamInput) => {
            const created = addLocalStream(input);
            if (created) {
                setEphemeralStream(null);
                setSelectedStreamId(created.id);
                setAutoEmbedActive(true);
            }
            return created;
        },
        [addLocalStream]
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

    const activeReactionCounts = getReactionCounts(activeStream);
    const activeFloatingReactions = getFloatingForStream(activeStream.id);
    const activeHypeLevel = getHypeLevel(activeStream);
    const activePollOptions = activeStream.poll ? getPollOptions(activeStream.poll) : [];
    const activePollVote = activeStream.poll ? votedOptionByPollId[activeStream.poll.id] : undefined;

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
                            Vista previa frontend · YouTube, Twitch y Kick
                        </span>
                    </div>
                    <h1 className="text-3xl sm:text-5xl font-black text-white leading-tight text-balance">
                        Streams y Torneos
                    </h1>
                    <p className="text-sm sm:text-base text-base-content/75 leading-relaxed text-pretty">
                        Escenario central para transmisiones destacadas, torneos esports venezolanos, game jams y gameplays de la comunidad con participación en tiempo real.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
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
                initialUrl={queryStreamUrl}
                onPlayNow={handlePlayTestedUrl}
                onSaveLocal={handleSaveLocal}
            />

            {/* Main Highlighted Stage */}
            <HighlightedStage
                stream={activeStream}
                highlightedStreams={highlightedStreams}
                parsed={activeParsed}
                isTheater={isTheater}
                onToggleTheater={() => setIsTheater((prev) => !prev)}
                autoEmbed={autoEmbedActive}
                linkedGame={activeLinkedGame}
                onGameClick={onGameClick}
                onSelectStream={handleSelectStream}
                reactionCounts={activeReactionCounts}
                floatingReactions={activeFloatingReactions}
                hypeLevel={activeHypeLevel}
                onReact={(key) => sendReaction(activeStream.id, key)}
                pollOptions={activePollOptions}
                votedOptionId={activePollVote}
                onVotePoll={votePoll}
                onOpenUrlTester={() => setIsTesterOpen(true)}
            />

            {/* Directory: Varied Streams & Tournaments */}
            <section aria-labelledby="streams-directory-heading" className="space-y-6 pt-4 border-t border-surface-700/70">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                    <div>
                        <h2 id="streams-directory-heading" className="text-2xl sm:text-3xl font-black text-white">
                            Explorar transmisiones
                        </h2>
                        <p className="text-xs sm:text-sm text-base-content/65">
                            Filtra por categoría, plataforma o estado para descubrir streams variados y eventos esports.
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
                            <button
                                type="button"
                                onClick={clearFilters}
                                className="btn btn-outline border-surface-700 btn-sm rounded-xl font-bold"
                            >
                                Limpiar filtros
                            </button>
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
                        {filteredStreams.map((stream) => (
                            <StreamCard
                                key={stream.id}
                                stream={stream}
                                isActive={stream.id === activeStream.id}
                                linkedGame={
                                    stream.gameSlug
                                        ? gamesBySlug.get(stream.gameSlug.toLowerCase())
                                        : undefined
                                }
                                onSelect={handleSelectStream}
                                onGameClick={onGameClick}
                                onToggleHighlight={toggleLocalHighlight}
                                onRemoveLocal={removeLocalStream}
                            />
                        ))}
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
                            Agrega desde ahora tus enlaces de Twitch, YouTube o Kick en tu perfil de Venezuela Juega. Cuando activemos el rol de Streamer en SpacetimeDB, tus canales aparecerán conectados automáticamente aquí.
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 flex-shrink-0">
                    <button
                        type="button"
                        onClick={() => route('/profile?tab=account')}
                        className="inline-flex items-center gap-2 min-h-11 px-5 rounded-2xl bg-base-100 border border-surface-700 hover:border-accent-teal text-white font-bold text-xs sm:text-sm transition-colors cursor-pointer"
                    >
                        <FontAwesomeIcon icon={faSliders} className="text-accent-teal" aria-hidden="true" />
                        <span>Configurar canal en mi perfil</span>
                    </button>
                </div>
            </section>
        </PageLayout>
    );
};

export default StreamsPage;
