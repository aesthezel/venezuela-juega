export type SectionStatus = 'enabled' | 'maintenance' | 'disabled';

export interface SectionState {
    status: SectionStatus;
    message: string;
}

export const SITE_SECTIONS = {
    CATALOG: 'feature_catalog_enabled',
    GAME_DETAIL: 'feature_game_detail_enabled',
    JAMS: 'feature_jams_enabled',
    STREAMS: 'feature_streams_enabled',
    BLOG: 'feature_blog_enabled',
    DOCS: 'feature_docs_enabled',
    CALENDAR: 'feature_calendar_enabled',
    CHARTS: 'feature_charts_enabled',
    ABOUT: 'feature_about_enabled',
    ADD_GAME: 'feature_add_game_enabled',
    DEVELOPER: 'feature_developer_enabled',
    PROFILE: 'feature_profile_enabled',
} as const;

export type SiteSectionKey = (typeof SITE_SECTIONS)[keyof typeof SITE_SECTIONS];

export interface SiteSectionDefinition {
    id: string;
    key: SiteSectionKey;
    label: string;
    paths: readonly string[];
}

export const SITE_SECTION_DEFINITIONS: readonly SiteSectionDefinition[] = [
    {
        id: 'catalog',
        key: SITE_SECTIONS.CATALOG,
        label: 'Catálogo',
        paths: ['/games', '/game', '/catalog', '/catalogo'],
    },
    {
        id: 'game_detail',
        key: SITE_SECTIONS.GAME_DETAIL,
        label: 'Detalle de Juego',
        paths: ['/game/:gameSlug', '/games/:gameSlug'],
    },
    {
        id: 'jams',
        key: SITE_SECTIONS.JAMS,
        label: 'Game Jams',
        paths: [
            '/jams',
            '/jams/studio',
            '/jams/new',
            '/jam/:jamName/edit',
            '/jam/:jamName/:edition/edit',
            '/jam/:jamName',
            '/jam/:jamName/:edition',
        ],
    },
    {
        id: 'streams',
        key: SITE_SECTIONS.STREAMS,
        label: 'Streams',
        paths: ['/streams', '/streams/:streamSlug'],
    },
    {
        id: 'blog',
        key: SITE_SECTIONS.BLOG,
        label: 'Blog',
        paths: ['/blog', '/blog/new', '/blog/edit/:blogSlug', '/blog/:blogSlug'],
    },
    {
        id: 'docs',
        key: SITE_SECTIONS.DOCS,
        label: 'Recursos',
        paths: ['/docs', '/docs/:docSlug'],
    },
    {
        id: 'calendar',
        key: SITE_SECTIONS.CALENDAR,
        label: 'Calendario',
        paths: ['/calendar'],
    },
    {
        id: 'charts',
        key: SITE_SECTIONS.CHARTS,
        label: 'Métricas',
        paths: ['/charts'],
    },
    {
        id: 'about',
        key: SITE_SECTIONS.ABOUT,
        label: 'Créditos',
        paths: ['/about', '/credits'],
    },
    {
        id: 'add_game',
        key: SITE_SECTIONS.ADD_GAME,
        label: 'Enviar Juego',
        paths: ['/add-game', '/add-game/'],
    },
    {
        id: 'developer',
        key: SITE_SECTIONS.DEVELOPER,
        label: 'Desarrolladores',
        paths: ['/developer/:devSlug'],
    },
    {
        id: 'profile',
        key: SITE_SECTIONS.PROFILE,
        label: 'Perfil',
        paths: ['/profile'],
    },
] as const;

const VALID_STATUSES: ReadonlySet<string> = new Set(['enabled', 'maintenance', 'disabled']);

export const DEFAULT_SECTION_STATE: SectionState = {
    status: 'enabled',
    message: '',
};

/**
 * Parsea el valor JSON de `site_config` para una sección.
 * Soporta booleanos heredados (`true` → enabled, `false` → disabled)
 * y objetos `{ status: "enabled" | "maintenance" | "disabled", message?: string }`.
 * Cualquier otro valor o JSON inválido devuelve `{ status: "enabled", message: "" }`.
 */
export function parseSectionState(raw: string | undefined): SectionState {
    if (raw === undefined || raw === '') return DEFAULT_SECTION_STATE;
    let parsed: unknown;
    try {
        parsed = JSON.parse(raw);
    } catch {
        return DEFAULT_SECTION_STATE;
    }

    if (typeof parsed === 'boolean') {
        return { status: parsed ? 'enabled' : 'disabled', message: '' };
    }

    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const record = parsed as Record<string, unknown>;
        const status =
            typeof record.status === 'string' && VALID_STATUSES.has(record.status)
                ? (record.status as SectionStatus)
                : 'enabled';
        const message = typeof record.message === 'string' ? record.message : '';
        return { status, message };
    }

    return DEFAULT_SECTION_STATE;
}
