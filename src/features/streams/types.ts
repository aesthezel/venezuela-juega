/**
 * Modelos, taxonomía y permisos del sistema de Streams (YouTube, Twitch y Kick).
 * Diseñados para funcionar en vista previa frontend hoy y acoplarse de forma
 * directa a tablas/reducers de SpacetimeDB en fases posteriores.
 */

export type StreamPlatform = 'youtube' | 'twitch' | 'kick';

export type StreamContentKind =
    | 'live-channel'
    | 'live-video'
    | 'vod'
    | 'clip'
    | 'channel-handle';

export type StreamCategory =
    | 'esports'
    | 'venezuelan-games'
    | 'gamedev'
    | 'game-jam'
    | 'variety'
    | 'podcast';

export type StreamStatus = 'live' | 'scheduled' | 'vod' | 'offline';

export type ReactionEmojiKey =
    | 'fire'
    | 'clap'
    | 'trophy'
    | 've'
    | 'laugh'
    | 'heart'
    | 'clutch';

export const STREAM_PERMISSIONS = {
    STREAMS_PUBLISH: 'streams_publish_channel',
    STREAMS_PUBLISH_CHANNEL: 'streams_publish_channel',
    STREAMS_MANAGE_ANY: 'streams_manage_any',
    STREAMS_HIGHLIGHT: 'streams_highlight_session',
    STREAMS_HIGHLIGHT_SESSION: 'streams_highlight_session',
    STREAMS_MODERATE_INTERACTIONS: 'streams_moderate_interactions',
} as const;

export const STREAM_ROLE_SLUGS = {
    STREAMER: 'streamer',
    ESPORTS_ORGANIZER: 'esports_organizer',
} as const;

export interface StreamCategoryMeta {
    value: StreamCategory;
    label: string;
    shortLabel: string;
    description: string;
}

export const STREAM_CATEGORIES: readonly StreamCategoryMeta[] = [
    {
        value: 'esports',
        label: 'Esports y Torneos',
        shortLabel: 'Esports',
        description: 'Competencias en vivo, ligas, brackets y finales de la escena nacional.',
    },
    {
        value: 'venezuelan-games',
        label: 'Juegos Venezolanos',
        shortLabel: 'Juegos VE',
        description: 'Gameplays, showcases y primeras impresiones de títulos hechos en Venezuela.',
    },
    {
        value: 'gamedev',
        label: 'GameDev',
        shortLabel: 'GameDev',
        description: 'Sesiones de programación, arte, audio y devlogs en tiempo real.',
    },
    {
        value: 'game-jam',
        label: 'Game Jams',
        shortLabel: 'Game Jams',
        description: 'Maratones de creación, showcases de prototipos y premiaciones.',
    },
    {
        value: 'variety',
        label: 'Variedad',
        shortLabel: 'Variedad',
        description: 'Comunidad, retos, multijugador y streams variados de creadores locales.',
    },
    {
        value: 'podcast',
        label: 'Podcast',
        shortLabel: 'Podcast',
        description: 'Mesas redondas, entrevistas a estudios y charlas sobre la industria.',
    },
] as const;

export interface StreamReactionMeta {
    key: ReactionEmojiKey;
    emoji: string;
    label: string;
}

export const STREAM_REACTIONS: readonly StreamReactionMeta[] = [
    { key: 'fire', emoji: '🔥', label: 'Hype' },
    { key: 'clap', emoji: '👏', label: 'GG' },
    { key: 'trophy', emoji: '🏆', label: 'MVP' },
    { key: 've', emoji: '🇻🇪', label: 'VE' },
    { key: 'laugh', emoji: '😂', label: 'LOL' },
    { key: 'heart', emoji: '❤️', label: 'Apoyo' },
    { key: 'clutch', emoji: '⚡', label: 'Clutch' },
] as const;

export interface ParseStreamUrlOptions {
    parentHostname?: string;
    autoplay?: boolean;
    muted?: boolean;
}

export interface ParsedStreamUrl {
    platform: StreamPlatform;
    kind: StreamContentKind;
    originalUrl: string;
    canonicalUrl: string;
    embedUrl: string | null;
    chatEmbedUrl: string | null;
    embeddable: boolean;
    requiresParentDomain: boolean;
    channelOrId: string;
    displayIdentifier: string;
    unavailableReason?: string;
}

export interface StreamTournamentMeta {
    name: string;
    gameTitle: string;
    stage: string;
    organizer: string;
    matchLabel?: string;
    prizePool?: string;
    bracketUrl?: string;
}

export interface StreamPollOption {
    id: string;
    label: string;
    votes: number;
}

export interface StreamPoll {
    id: string;
    question: string;
    options: StreamPollOption[];
    isActive: boolean;
}

export interface StreamStreamerInfo {
    handle: string;
    displayName: string;
    avatarUrl?: string;
    roleLabel?: string;
    isVerified?: boolean;
}

export interface StreamItem {
    id: string;
    sessionIdBigInt?: bigint;
    channelId?: string;
    ownerId?: string;
    slug: string;
    title: string;
    description: string;
    url: string;
    platform: StreamPlatform;
    category: StreamCategory;
    status: StreamStatus;
    isHighlighted: boolean;
    highlightPriority: number;
    highlightBadge?: string;
    streamer: StreamStreamerInfo;
    tags: string[];
    gameSlug?: string;
    gameTitle?: string;
    jamSlug?: string;
    scheduledStartAt?: string;
    viewerCount?: number;
    siteViewerCount?: number;
    thumbnailGradient?: string;
    tournament?: StreamTournamentMeta;
    poll?: StreamPoll;
    initialReactions?: Partial<Record<ReactionEmojiKey, number>>;
    isDemoStub?: boolean;
    isLocalCustom?: boolean;
    createdAt: number;
}

export interface StreamerChannelItem {
    id: string;
    idBigInt: bigint;
    ownerId: string;
    platform: StreamPlatform;
    rawUrl: string;
    canonicalUrl: string;
    resolvedChannelId: string;
    displayName: string;
    defaultCategory: StreamCategory;
    isVerified: boolean;
    createdAt: number;
    updatedAt: number;
}

export interface StreamCostreamMemberView {
    memberKey: string;
    roomId: string;
    roomIdBigInt: bigint;
    streamSessionId: string;
    streamSessionIdBigInt: bigint;
    ownerId: string;
    inviteStatus: CoStreamInviteStatus;
    slotOrder: number;
    updatedAt: number;
}

export interface StreamCostreamRoomView {
    id: string;
    idBigInt: bigint;
    slug: string;
    hostOwnerId: string;
    title: string;
    description: string;
    gameSlug?: string;
    gameTitle?: string;
    status: 'active' | 'ended';
    maxMembers: number;
    members: StreamCostreamMemberView[];
    createdAt: number;
}

export interface StreamQuestionItem {
    id: string;
    idBigInt: bigint;
    streamId: string;
    authorId: string;
    authorName: string;
    body: string;
    upvotes: number;
    status: 'pending' | 'highlighted' | 'answered' | 'hidden';
    createdAt: number;
}

export interface StreamChatMessageItem {
    id: string;
    idBigInt: bigint;
    roomKey: string;
    senderId: string;
    senderName: string;
    body: string;
    createdAt: number;
}

export interface FloatingReactionEvent {
    id: string;
    streamId: string;
    key: ReactionEmojiKey;
    emoji: string;
    label: string;
    driftMidPx: number;
    driftEndPx: number;
    xOffsetPercent: number;
    createdAt: number;
}

export interface AddLocalStreamInput {
    url: string;
    title?: string;
    streamerName?: string;
    category?: StreamCategory;
    isHighlighted?: boolean;
    description?: string;
    gameSlug?: string;
    gameTitle?: string;
}

export type CoStreamLayoutMode = 'side-by-side' | 'focus';

export type CoStreamInviteStatus = 'pending' | 'accepted' | 'declined';

export interface StreamCoStreamPreset {
    id: string;
    slug: string;
    title: string;
    description: string;
    gameSlug?: string;
    gameTitle?: string;
    primaryStreamId: string;
    secondaryStreamId: string;
    consentStatus: 'accepted';
}

export function getStreamCategoryMeta(category: StreamCategory): StreamCategoryMeta {
    return (
        STREAM_CATEGORIES.find((c) => c.value === category) ?? STREAM_CATEGORIES[STREAM_CATEGORIES.length - 1]
    );
}
