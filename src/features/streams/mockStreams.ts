import type { StreamCoStreamPreset, StreamItem } from './types';

export const LOCAL_STREAMS_STORAGE_KEY = 'vj_streams_local_preview_v1';

/**
 * Dataset de vista previa (mock/stub) para explorar la experiencia de Streams
 * mientras se construye el backend en SpacetimeDB.
 * Todos los elementos de demostración tienen `isDemoStub: true` para no cargar
 * iframes de terceros automáticamente hasta que el usuario interactúe o pruebe una URL real.
 */
export const PREVIEW_STREAMS: StreamItem[] = [
    {
        id: 'demo-copa-vzla-esports',
        slug: 'copa-venezuela-esports-gran-final',
        title: 'Copa Venezuela Esports — Gran Final',
        description:
            'Transmisión oficial de la Gran Final nacional al mejor de 5 mapas. Incluye análisis táctico, marcador en vivo y participación en tiempo real con la comunidad.',
        url: 'https://www.twitch.tv/twitch',
        platform: 'twitch',
        category: 'esports',
        status: 'live',
        isHighlighted: true,
        highlightPriority: 100,
        highlightBadge: 'Torneo Oficial',
        streamer: {
            handle: 'liga_vzla_esports',
            displayName: 'Liga VZLA Esports',
            roleLabel: 'Organizador Esports',
            isVerified: true,
        },
        tags: ['Esports', 'Gran Final', 'Bo5', 'Comunidad VE'],
        viewerCount: 1240,
        thumbnailGradient: 'from-stream-twitch/35 via-brand-blue/20 to-surface-900',
        tournament: {
            name: 'Copa Venezuela Esports 2026',
            gameTitle: 'Valorant',
            stage: 'Gran Final · Bo5',
            organizer: 'Liga VZLA Esports',
            matchLabel: 'Ávila Five vs Zulianos GG',
            prizePool: '$1,500 USD',
        },
        poll: {
            id: 'poll-copa-vzla-mvp',
            question: '¿Quién se lleva el Mapa Decisivo?',
            isActive: true,
            options: [
                { id: 'opt-avila', label: 'Ávila Five (2-1)', votes: 68 },
                { id: 'opt-zulianos', label: 'Zulianos GG (remontada)', votes: 54 },
                { id: 'opt-overtime', label: 'Se define en Tiempo Extra', votes: 31 },
            ],
        },
        initialReactions: {
            fire: 142,
            clap: 89,
            trophy: 64,
            ve: 118,
            laugh: 19,
            heart: 73,
            clutch: 52,
        },
        isDemoStub: true,
        createdAt: 1796500000000,
    },
    {
        id: 'demo-showcase-jam',
        slug: 'showcase-en-vivo-demos-venezolanos',
        title: 'Showcase en Vivo: Jugando demos venezolanos',
        description:
            'Recorrido por prototipos y demos presentados en la Game Jam nacional, probando mecánicas en vivo y conversando con sus creadores.',
        url: 'https://www.youtube.com/live/jfKfPfyJRdk',
        platform: 'youtube',
        category: 'game-jam',
        status: 'live',
        isHighlighted: true,
        highlightPriority: 85,
        highlightBadge: 'Game Jam',
        streamer: {
            handle: 'venezuela_juega',
            displayName: 'Venezuela Juega Oficial',
            roleLabel: 'Curaduría',
            isVerified: true,
        },
        tags: ['Game Jam', 'Demos', 'Playtest', 'Indie VE'],
        gameSlug: 'false-oath',
        gameTitle: 'False Oath',
        jamSlug: 'venezuela-juega-game-jam-2026-2027',
        viewerCount: 415,
        thumbnailGradient: 'from-stream-youtube/30 via-brand-gold/20 to-surface-900',
        poll: {
            id: 'poll-jam-next-demo',
            question: '¿Qué probamos después de False Oath?',
            isActive: true,
            options: [
                { id: 'opt-horror', label: 'Prototipo Survival Horror', votes: 41 },
                { id: 'opt-platformer', label: 'Plataformas Pixel Art', votes: 33 },
                { id: 'opt-coop', label: 'Multijugador Local', votes: 29 },
            ],
        },
        initialReactions: {
            fire: 76,
            clap: 94,
            trophy: 21,
            ve: 88,
            laugh: 27,
            heart: 65,
            clutch: 14,
        },
        isDemoStub: true,
        createdAt: 1796490000000,
    },
    {
        id: 'demo-maraton-indie-kick',
        slug: 'maraton-indie-venezolano-kick',
        title: 'Maratón Indie Venezolano + Charla con Devs',
        description:
            'Partidas comentadas de títulos del catálogo nacional en Kick, explorando diseño de niveles, narrativa y secretos de desarrollo.',
        url: 'https://kick.com/kick',
        platform: 'kick',
        category: 'venezuelan-games',
        status: 'live',
        isHighlighted: true,
        highlightPriority: 70,
        highlightBadge: 'Destacado',
        streamer: {
            handle: 'caracas_arcade',
            displayName: 'Caracas Arcade',
            roleLabel: 'Streamer Asociado',
            isVerified: true,
        },
        tags: ['Catálogo VE', 'RPG', 'Indie', 'Kick'],
        gameSlug: 'alia-domus',
        gameTitle: 'Alia Domus',
        viewerCount: 280,
        thumbnailGradient: 'from-stream-kick/25 via-accent-teal/20 to-surface-900',
        initialReactions: {
            fire: 51,
            clap: 44,
            trophy: 15,
            ve: 63,
            laugh: 31,
            heart: 49,
            clutch: 22,
        },
        isDemoStub: true,
        createdAt: 1796480000000,
    },
    {
        id: 'demo-gamedev-godot',
        slug: 'devlog-en-vivo-combate-pixel-art-godot-4',
        title: 'Devlog en vivo: Combate y pixel art en Godot 4',
        description:
            'Programación abierta de sistema de hitboxes, shaders CRT y animación de sprites paso a paso para nuestro próximo proyecto.',
        url: 'https://www.twitch.tv/twitchdev',
        platform: 'twitch',
        category: 'gamedev',
        status: 'live',
        isHighlighted: false,
        highlightPriority: 40,
        streamer: {
            handle: 'orinoco_pixel',
            displayName: 'Orinoco Pixel Lab',
            roleLabel: 'Desarrollador Indie',
        },
        tags: ['Godot 4', 'Pixel Art', 'Devlog', 'Código en vivo'],
        viewerCount: 112,
        thumbnailGradient: 'from-accent-teal/30 via-stream-twitch/20 to-surface-900',
        initialReactions: {
            fire: 24,
            clap: 37,
            trophy: 9,
            ve: 33,
            laugh: 12,
            heart: 28,
            clutch: 6,
        },
        isDemoStub: true,
        createdAt: 1796470000000,
    },
    {
        id: 'demo-fighting-top8',
        slug: 'torneo-nacional-fighting-games-top-8',
        title: 'Torneo Nacional Fighting Games — Top 8',
        description:
            'Llaves finales de eliminación doble con los mejores competidores de la región capital y occidente.',
        url: 'https://www.youtube.com/watch?v=jfKfPfyJRdk',
        platform: 'youtube',
        category: 'esports',
        status: 'scheduled',
        isHighlighted: false,
        highlightPriority: 60,
        streamer: {
            handle: 'fgc_venezuela',
            displayName: 'FGC Venezuela',
            roleLabel: 'Organizador Esports',
            isVerified: true,
        },
        tags: ['FGC', 'Top 8', 'Fighting Games'],
        scheduledStartAt: '2026-12-12T20:00:00-04:00',
        thumbnailGradient: 'from-brand-red/30 via-brand-gold/15 to-surface-900',
        tournament: {
            name: 'Circuito FGC Venezuela',
            gameTitle: 'Street Fighter 6',
            stage: 'Top 8 · Doble Eliminación',
            organizer: 'FGC Venezuela',
            matchLabel: 'Winners Semis',
            prizePool: '$600 USD',
        },
        initialReactions: {
            fire: 39,
            clap: 18,
            trophy: 22,
            ve: 45,
            laugh: 5,
            heart: 19,
            clutch: 11,
        },
        isDemoStub: true,
        createdAt: 1796460000000,
    },
    {
        id: 'demo-podcast-steam',
        slug: 'mesa-redonda-publicar-juegos-venezolanos-steam',
        title: 'Mesa Redonda: Publicar juegos venezolanos en Steam',
        description:
            'Episodio grabado con lecciones reales sobre páginas de tienda, wishlists, demos en Steam Next Fest y marketing indie.',
        url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
        platform: 'youtube',
        category: 'podcast',
        status: 'vod',
        isHighlighted: false,
        highlightPriority: 20,
        streamer: {
            handle: 'estudio_sur_podcast',
            displayName: 'Estudio Sur Podcast',
            roleLabel: 'Comunidad',
        },
        tags: ['Podcast', 'Steam', 'Marketing Indie'],
        thumbnailGradient: 'from-brand-blue/25 via-accent-indigo/25 to-surface-900',
        initialReactions: {
            fire: 18,
            clap: 42,
            trophy: 12,
            ve: 51,
            laugh: 8,
            heart: 35,
            clutch: 3,
        },
        isDemoStub: true,
        createdAt: 1796450000000,
    },
];

/**
 * Salas Co-Stream de vista previa que enlazan dos creadores jugando/comentando
 * el mismo proyecto o evento con consentimiento mutuo simulado.
 */
export const PREVIEW_COSTREAMS: StreamCoStreamPreset[] = [
    {
        id: 'costream-indie-ve',
        slug: 'costream-indie-ve-showcase',
        title: 'Co-Stream Indie VE: YouTube + Kick',
        description:
            'Dos perspectivas simultáneas probando demos y títulos venezolanos en YouTube y Kick.',
        gameSlug: 'false-oath',
        gameTitle: 'Indie VE Showcase',
        primaryStreamId: 'demo-showcase-jam',
        secondaryStreamId: 'demo-maraton-indie-kick',
        consentStatus: 'accepted',
    },
    {
        id: 'costream-twitch-dual',
        slug: 'costream-twitch-torneo-devlog',
        title: 'Co-Stream Dual Twitch: Torneo + Devlog',
        description:
            'Vista paralela de transmisión competitiva y sesión de desarrollo en vivo en Twitch.',
        primaryStreamId: 'demo-copa-vzla-esports',
        secondaryStreamId: 'demo-gamedev-godot',
        consentStatus: 'accepted',
    },
];

export function loadLocalPreviewStreams(): StreamItem[] {
    if (typeof window === 'undefined') return [];
    try {
        const raw = window.localStorage.getItem(LOCAL_STREAMS_STORAGE_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed.filter(
            (item): item is StreamItem =>
                Boolean(
                    item &&
                        typeof item === 'object' &&
                        typeof item.id === 'string' &&
                        typeof item.url === 'string' &&
                        typeof item.title === 'string'
                )
        );
    } catch {
        return [];
    }
}

export function saveLocalPreviewStreams(streams: StreamItem[]): void {
    if (typeof window === 'undefined') return;
    try {
        const localOnly = streams.filter((s) => s.isLocalCustom);
        window.localStorage.setItem(LOCAL_STREAMS_STORAGE_KEY, JSON.stringify(localOnly));
    } catch {
        /* ignore storage quota or private mode restrictions */
    }
}
