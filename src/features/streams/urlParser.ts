import type {
    ParseStreamUrlOptions,
    ParsedStreamUrl,
    StreamContentKind,
    StreamPlatform,
} from './types';

const YOUTUBE_VIDEO_ID_RE = /^[a-zA-Z0-9_-]{11}$/;
const YOUTUBE_CHANNEL_ID_RE = /^UC[a-zA-Z0-9_-]{18,30}$/;
const YOUTUBE_HANDLE_RE = /^@[a-zA-Z0-9._-]{3,40}$/;
const TWITCH_CHANNEL_RE = /^[a-zA-Z0-9_]{2,25}$/;
const TWITCH_VIDEO_ID_RE = /^\d{4,20}$/;
const TWITCH_CLIP_SLUG_RE = /^[a-zA-Z0-9_-]{3,120}$/;
const KICK_CHANNEL_RE = /^[a-zA-Z0-9_-]{2,40}$/;

const TWITCH_RESERVED_PATHS = new Set([
    'directory',
    'downloads',
    'jobs',
    'p',
    'settings',
    'subscriptions',
    'inventory',
    'drops',
    'wallet',
    'turbo',
    'videos',
    'search',
    'login',
    'signup',
    'popout',
    'moderator',
    'u',
    'team',
]);

const KICK_RESERVED_PATHS = new Set([
    'categories',
    'browse',
    'following',
    'dashboard',
    'transactions',
    'settings',
    'search',
    'auth',
    'video',
    'videos',
    'clips',
    'api',
    'terms-of-service',
    'privacy-policy',
    'community-guidelines',
    'dmca-policy',
]);

const DANGEROUS_SCHEME_RE = /^(javascript|data|vbscript|file|blob|about):/i;
const EXPLICIT_SCHEME_RE = /^[a-zA-Z][a-zA-Z\d+\-.]*:/;

/**
 * Resuelve un hostname limpio (sin protocolo, puerto ni ruta) para el parámetro `parent` de Twitch
 * y `embed_domain` de YouTube Live Chat.
 */
export function resolveParentHostname(explicit?: string): string {
    const raw =
        explicit?.trim() ||
        (typeof window !== 'undefined' && window.location?.hostname ? window.location.hostname : '') ||
        'localhost';

    const cleaned = raw
        .replace(/^https?:\/\//i, '')
        .split('/')[0]
        .split('?')[0]
        .split('#')[0]
        .replace(/:\d+$/, '')
        .trim()
        .toLowerCase();

    return cleaned || 'localhost';
}

function normalizeUrlInput(rawInput: string): URL | null {
    const trimmed = rawInput.trim();
    if (!trimmed) return null;
    if (DANGEROUS_SCHEME_RE.test(trimmed)) return null;

    if (EXPLICIT_SCHEME_RE.test(trimmed) && !/^https?:\/\//i.test(trimmed)) {
        return null;
    }

    const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    try {
        const parsed = new URL(withScheme);
        if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
            return null;
        }
        return parsed;
    } catch {
        return null;
    }
}

function buildYouTubeEmbedUrl(videoId: string, autoplay: boolean, muted: boolean): string {
    const params = new URLSearchParams({
        rel: '0',
        modestbranding: '1',
    });
    if (autoplay) params.set('autoplay', '1');
    if (muted) params.set('mute', '1');
    return `https://www.youtube.com/embed/${videoId}?${params.toString()}`;
}

function parseYouTubeUrl(
    url: URL,
    originalUrl: string,
    parent: string,
    autoplay: boolean,
    muted: boolean
): ParsedStreamUrl | null {
    const host = url.hostname.toLowerCase().replace(/^(?:www\.|m\.)/, '');
    const segments = url.pathname.split('/').filter(Boolean);

    if (host === 'youtu.be') {
        const id = segments[0] ?? '';
        if (!YOUTUBE_VIDEO_ID_RE.test(id)) return null;
        return {
            platform: 'youtube',
            kind: 'live-video',
            originalUrl,
            canonicalUrl: `https://www.youtube.com/watch?v=${id}`,
            embedUrl: buildYouTubeEmbedUrl(id, autoplay, muted),
            chatEmbedUrl: `https://www.youtube.com/live_chat?v=${id}&embed_domain=${encodeURIComponent(parent)}`,
            embeddable: true,
            requiresParentDomain: false,
            channelOrId: id,
            displayIdentifier: id,
        };
    }

    if (host !== 'youtube.com' && host !== 'youtube-nocookie.com') {
        return null;
    }

    // 1. Embed directo de canal en vivo: /embed/live_stream?channel=UC...
    if (segments[0] === 'embed' && segments[1] === 'live_stream') {
        const channelId = url.searchParams.get('channel') ?? '';
        if (!YOUTUBE_CHANNEL_ID_RE.test(channelId)) return null;
        const params = new URLSearchParams({
            channel: channelId,
            rel: '0',
            modestbranding: '1',
        });
        if (autoplay) params.set('autoplay', '1');
        if (muted) params.set('mute', '1');
        return {
            platform: 'youtube',
            kind: 'live-channel',
            originalUrl,
            canonicalUrl: `https://www.youtube.com/channel/${channelId}/live`,
            embedUrl: `https://www.youtube.com/embed/live_stream?${params.toString()}`,
            chatEmbedUrl: null,
            embeddable: true,
            requiresParentDomain: false,
            channelOrId: channelId,
            displayIdentifier: channelId,
        };
    }

    // 2. Canal por Channel ID (/channel/UC...[/live])
    if (segments[0] === 'channel' && segments[1] && YOUTUBE_CHANNEL_ID_RE.test(segments[1])) {
        const sub = segments[2]?.toLowerCase();
        if (sub && !['live', 'streams', 'featured'].includes(sub)) return null;
        const channelId = segments[1];
        const params = new URLSearchParams({
            channel: channelId,
            rel: '0',
            modestbranding: '1',
        });
        if (autoplay) params.set('autoplay', '1');
        if (muted) params.set('mute', '1');
        return {
            platform: 'youtube',
            kind: 'live-channel',
            originalUrl,
            canonicalUrl: `https://www.youtube.com/channel/${channelId}/live`,
            embedUrl: `https://www.youtube.com/embed/live_stream?${params.toString()}`,
            chatEmbedUrl: null,
            embeddable: true,
            requiresParentDomain: false,
            channelOrId: channelId,
            displayIdentifier: channelId,
        };
    }

    // 3. Handle de YouTube (/@usuario[/live]) — No embebible directamente sin resolver Channel ID
    if (segments[0] && YOUTUBE_HANDLE_RE.test(segments[0])) {
        const sub = segments[1]?.toLowerCase();
        if (sub && !['live', 'streams', 'videos', 'featured'].includes(sub)) return null;
        const handle = segments[0];
        return {
            platform: 'youtube',
            kind: 'channel-handle',
            originalUrl,
            canonicalUrl: `https://www.youtube.com/${handle}/live`,
            embedUrl: null,
            chatEmbedUrl: null,
            embeddable: false,
            requiresParentDomain: false,
            channelOrId: handle,
            displayIdentifier: handle,
            unavailableReason:
                'YouTube no permite incrustar iframes usando solo un @handle. Pega la URL directa del directo (youtube.com/live/ID o watch?v=ID) o el Channel ID (youtube.com/channel/UC...). En el backend con SpacetimeDB se resolverá automáticamente.',
        };
    }

    // 4. Video o directo por ?v=ID
    if (segments[0] === 'watch' || segments.length === 0) {
        const videoId = url.searchParams.get('v') ?? '';
        if (!YOUTUBE_VIDEO_ID_RE.test(videoId)) return null;
        return {
            platform: 'youtube',
            kind: 'live-video',
            originalUrl,
            canonicalUrl: `https://www.youtube.com/watch?v=${videoId}`,
            embedUrl: buildYouTubeEmbedUrl(videoId, autoplay, muted),
            chatEmbedUrl: `https://www.youtube.com/live_chat?v=${videoId}&embed_domain=${encodeURIComponent(parent)}`,
            embeddable: true,
            requiresParentDomain: false,
            channelOrId: videoId,
            displayIdentifier: videoId,
        };
    }

    // 5. /live/{id}, /embed/{id}, /v/{id}, /shorts/{id}
    if (['live', 'embed', 'v', 'shorts'].includes(segments[0] ?? '') && segments[1]) {
        const videoId = segments[1];
        if (!YOUTUBE_VIDEO_ID_RE.test(videoId)) return null;
        const isShort = segments[0] === 'shorts';
        const kind: StreamContentKind = isShort ? 'vod' : 'live-video';
        return {
            platform: 'youtube',
            kind,
            originalUrl,
            canonicalUrl: isShort
                ? `https://www.youtube.com/shorts/${videoId}`
                : `https://www.youtube.com/watch?v=${videoId}`,
            embedUrl: buildYouTubeEmbedUrl(videoId, autoplay, muted),
            chatEmbedUrl: isShort
                ? null
                : `https://www.youtube.com/live_chat?v=${videoId}&embed_domain=${encodeURIComponent(parent)}`,
            embeddable: true,
            requiresParentDomain: false,
            channelOrId: videoId,
            displayIdentifier: videoId,
        };
    }

    return null;
}

function parseTwitchUrl(
    url: URL,
    originalUrl: string,
    parent: string,
    autoplay: boolean,
    muted: boolean
): ParsedStreamUrl | null {
    const host = url.hostname.toLowerCase().replace(/^(?:www\.|m\.)/, '');
    const segments = url.pathname.split('/').filter(Boolean);

    if (host !== 'twitch.tv' && host !== 'player.twitch.tv' && host !== 'clips.twitch.tv') {
        return null;
    }

    // 1. Clips (clips.twitch.tv/{slug} | clips.twitch.tv/embed?clip={slug} | twitch.tv/{channel}/clip/{slug})
    if (host === 'clips.twitch.tv' || (host === 'twitch.tv' && segments[1]?.toLowerCase() === 'clip')) {
        const rawClip =
            host === 'clips.twitch.tv'
                ? segments[0] === 'embed'
                    ? url.searchParams.get('clip') ?? ''
                    : segments[0] ?? ''
                : segments[2] ?? '';

        if (!TWITCH_CLIP_SLUG_RE.test(rawClip)) return null;

        return {
            platform: 'twitch',
            kind: 'clip',
            originalUrl,
            canonicalUrl: `https://clips.twitch.tv/${rawClip}`,
            embedUrl: `https://clips.twitch.tv/embed?clip=${encodeURIComponent(rawClip)}&parent=${encodeURIComponent(parent)}&autoplay=${autoplay}&muted=${muted}`,
            chatEmbedUrl: null,
            embeddable: true,
            requiresParentDomain: true,
            channelOrId: rawClip,
            displayIdentifier: rawClip,
        };
    }

    // 2. VODs (twitch.tv/videos/{id} | player.twitch.tv/?video={id})
    if (
        (host === 'twitch.tv' && segments[0]?.toLowerCase() === 'videos') ||
        (host === 'player.twitch.tv' && url.searchParams.has('video'))
    ) {
        const rawVideo = host === 'twitch.tv' ? segments[1] ?? '' : url.searchParams.get('video') ?? '';
        const cleanVideoId = rawVideo.replace(/^v/i, '');
        if (!TWITCH_VIDEO_ID_RE.test(cleanVideoId)) return null;

        return {
            platform: 'twitch',
            kind: 'vod',
            originalUrl,
            canonicalUrl: `https://www.twitch.tv/videos/${cleanVideoId}`,
            embedUrl: `https://player.twitch.tv/?video=${cleanVideoId}&parent=${encodeURIComponent(parent)}&autoplay=${autoplay}&muted=${muted}`,
            chatEmbedUrl: null,
            embeddable: true,
            requiresParentDomain: true,
            channelOrId: cleanVideoId,
            displayIdentifier: `VOD ${cleanVideoId}`,
        };
    }

    // 3. Canal en vivo (twitch.tv/{channel} | player.twitch.tv/?channel={channel})
    const rawChannel =
        host === 'player.twitch.tv'
            ? url.searchParams.get('channel') ?? ''
            : segments[0] ?? '';

    const normalizedChannel = rawChannel.trim().toLowerCase();
    if (!normalizedChannel || TWITCH_RESERVED_PATHS.has(normalizedChannel)) {
        return null;
    }
    if (!TWITCH_CHANNEL_RE.test(normalizedChannel)) {
        return null;
    }

    // Rechazar subrutas no relacionadas a canal directo salvo pestañas del propio canal
    if (host === 'twitch.tv' && segments.length > 1) {
        const allowedSub = ['about', 'schedule', 'videos', 'clips', 'home'];
        if (!allowedSub.includes(segments[1].toLowerCase())) {
            return null;
        }
    }

    return {
        platform: 'twitch',
        kind: 'live-channel',
        originalUrl,
        canonicalUrl: `https://www.twitch.tv/${normalizedChannel}`,
        embedUrl: `https://player.twitch.tv/?channel=${encodeURIComponent(normalizedChannel)}&parent=${encodeURIComponent(parent)}&autoplay=${autoplay}&muted=${muted}`,
        chatEmbedUrl: `https://www.twitch.tv/embed/${encodeURIComponent(normalizedChannel)}/chat?parent=${encodeURIComponent(parent)}&darkpopout`,
        embeddable: true,
        requiresParentDomain: true,
        channelOrId: normalizedChannel,
        displayIdentifier: normalizedChannel,
    };
}

function parseKickUrl(
    url: URL,
    originalUrl: string,
    autoplay: boolean,
    muted: boolean
): ParsedStreamUrl | null {
    const host = url.hostname.toLowerCase().replace(/^(?:www\.|m\.)/, '');
    const segments = url.pathname.split('/').filter(Boolean);

    if (host !== 'kick.com' && host !== 'player.kick.com') {
        return null;
    }

    // 1. VODs de Kick (kick.com/{channel}/videos/{uuid} | kick.com/video/{uuid})
    if (
        (host === 'kick.com' && segments[0]?.toLowerCase() === 'video' && segments[1]) ||
        (host === 'kick.com' && segments[1]?.toLowerCase() === 'videos' && segments[2])
    ) {
        const vodId = segments[0].toLowerCase() === 'video' ? segments[1] : segments[2];
        return {
            platform: 'kick',
            kind: 'vod',
            originalUrl,
            canonicalUrl: url.toString(),
            embedUrl: null,
            chatEmbedUrl: null,
            embeddable: false,
            requiresParentDomain: false,
            channelOrId: vodId,
            displayIdentifier: `VOD ${vodId.slice(0, 10)}`,
            unavailableReason:
                'Los VODs de Kick no ofrecen un iframe oficial estable para sitios externos. Puedes abrir el VOD en Kick o usar la URL del canal en vivo (kick.com/usuario).',
        };
    }

    // 2. Clips de Kick (kick.com/{channel}/clips/{id} o ?clip={id})
    const queryClip = url.searchParams.get('clip');
    if ((host === 'kick.com' && segments[1]?.toLowerCase() === 'clips' && segments[2]) || queryClip) {
        const clipId = queryClip || segments[2];
        return {
            platform: 'kick',
            kind: 'clip',
            originalUrl,
            canonicalUrl: url.toString(),
            embedUrl: null,
            chatEmbedUrl: null,
            embeddable: false,
            requiresParentDomain: false,
            channelOrId: clipId,
            displayIdentifier: `Clip ${clipId.slice(0, 12)}`,
            unavailableReason:
                'Los clips de Kick no cuentan con soporte confiable para embed en iframe. Ábrelo directamente en Kick o reproduce el canal en vivo.',
        };
    }

    // 3. Canal en vivo (kick.com/{channel} | player.kick.com/{channel})
    const rawChannel = segments[0] ?? '';
    const channel = rawChannel.trim().toLowerCase();
    if (!channel || KICK_RESERVED_PATHS.has(channel)) return null;
    if (!KICK_CHANNEL_RE.test(channel)) return null;

    if (host === 'kick.com' && segments.length > 1) {
        const allowedSub = ['about', 'schedule', 'videos', 'clips', 'chatroom'];
        if (!allowedSub.includes(segments[1].toLowerCase())) {
            return null;
        }
    }

    return {
        platform: 'kick',
        kind: 'live-channel',
        originalUrl,
        canonicalUrl: `https://kick.com/${channel}`,
        embedUrl: `https://player.kick.com/${encodeURIComponent(channel)}?autoplay=${autoplay}&muted=${muted}`,
        chatEmbedUrl: `https://kick.com/${encodeURIComponent(channel)}/chatroom`,
        embeddable: true,
        requiresParentDomain: false,
        channelOrId: channel,
        displayIdentifier: channel,
    };
}

/**
 * Parsea y valida cualquier URL pública de YouTube, Twitch o Kick, generando
 * la URL de iframe embebible y chat oficial cuando la plataforma lo soporta.
 */
export function parseStreamUrl(
    rawInput: string,
    options: ParseStreamUrlOptions = {}
): ParsedStreamUrl | null {
    if (!rawInput || typeof rawInput !== 'string') return null;

    const url = normalizeUrlInput(rawInput);
    if (!url) return null;

    const parent = resolveParentHostname(options.parentHostname);
    const autoplay = options.autoplay ?? false;
    const muted = options.muted ?? false;
    const originalUrl = rawInput.trim();

    return (
        parseYouTubeUrl(url, originalUrl, parent, autoplay, muted) ??
        parseTwitchUrl(url, originalUrl, parent, autoplay, muted) ??
        parseKickUrl(url, originalUrl, autoplay, muted)
    );
}

/** Retorna `true` si la URL pertenece a un formato reconocido de YouTube, Twitch o Kick. */
export function isValidStreamUrl(rawInput: string): boolean {
    return parseStreamUrl(rawInput) !== null;
}

export interface StreamPlatformVisualMeta {
    platform: StreamPlatform;
    label: string;
    exampleUrl: string;
    badgeClasses: string;
    accentTextClass: string;
    ringClass: string;
}

const PLATFORM_META: Record<StreamPlatform, StreamPlatformVisualMeta> = {
    youtube: {
        platform: 'youtube',
        label: 'YouTube',
        exampleUrl: 'https://www.youtube.com/live/jfKfPfyJRdk',
        badgeClasses: 'bg-stream-youtube/15 text-stream-youtube border-stream-youtube/40',
        accentTextClass: 'text-stream-youtube',
        ringClass: 'ring-stream-youtube/45',
    },
    twitch: {
        platform: 'twitch',
        label: 'Twitch',
        exampleUrl: 'https://www.twitch.tv/twitch',
        badgeClasses: 'bg-stream-twitch/15 text-stream-twitch border-stream-twitch/40',
        accentTextClass: 'text-stream-twitch',
        ringClass: 'ring-stream-twitch/45',
    },
    kick: {
        platform: 'kick',
        label: 'Kick',
        exampleUrl: 'https://kick.com/kick',
        badgeClasses: 'bg-stream-kick/15 text-stream-kick border-stream-kick/40',
        accentTextClass: 'text-stream-kick',
        ringClass: 'ring-stream-kick/45',
    },
};

export function getStreamPlatformMeta(platform: StreamPlatform): StreamPlatformVisualMeta {
    return PLATFORM_META[platform];
}

export function getStreamKindLabel(kind: StreamContentKind): string {
    switch (kind) {
        case 'live-channel':
            return 'Canal en vivo';
        case 'live-video':
            return 'Directo / Video';
        case 'vod':
            return 'VOD';
        case 'clip':
            return 'Clip';
        case 'channel-handle':
            return 'Handle de canal';
    }
}

/**
 * Detecta canales de streaming compatibles (YouTube, Twitch, Kick) a partir de
 * la lista de enlaces sociales de un perfil de usuario.
 */
export function detectStreamUrlsInSocials(
    socials: Array<{ platform: string; url: string }>
): Array<{ label: string; parsed: ParsedStreamUrl }> {
    const detected: Array<{ label: string; parsed: ParsedStreamUrl }> = [];
    const seenCanonical = new Set<string>();

    for (const item of socials) {
        if (!item?.url) continue;
        const parsed = parseStreamUrl(item.url);
        if (!parsed) continue;
        if (seenCanonical.has(parsed.canonicalUrl)) continue;
        seenCanonical.add(parsed.canonicalUrl);
        detected.push({
            label: item.platform?.trim() || getStreamPlatformMeta(parsed.platform).label,
            parsed,
        });
    }

    return detected;
}
