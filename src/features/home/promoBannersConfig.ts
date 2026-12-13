export type HomePromoBannerIcon =
    | 'discord'
    | 'instagram'
    | 'youtube'
    | 'twitch'
    | 'tiktok'
    | 'x'
    | 'telegram'
    | 'whatsapp'
    | 'github'
    | 'facebook'
    | 'linkedin'
    | 'reddit'
    | 'bluesky'
    | 'threads'
    | 'steam'
    | 'itch'
    | 'patreon'
    | 'kickstarter'
    | 'globe'
    | 'star'
    | 'users'
    | 'bullhorn'
    | 'trophy'
    | 'gamepad'
    | 'heart';

export type HomePromoBannerLayoutMode = 'carousel' | 'grid';

export interface HomePromoBannerItem {
    id: string;
    enabled: boolean;
    order: number;
    eyebrow: string;
    title: string;
    description: string;
    /** Optional secondary description or community highlight note */
    secondaryText?: string;
    ctaLabel: string;
    ctaUrl: string;
    /** True for external links (opens in new tab); false for internal SPA routes */
    external?: boolean;
    icon: HomePromoBannerIcon;
    /** Primary accent hex color used for eyebrow, top bar, glow, and CTA */
    accentColor: string;
    /** Optional secondary accent hex for subtle top-stripe gradient */
    accentSecondary?: string;
    /** Optional background artwork URL configurable from Backoffice */
    backgroundImage?: string;
}

export interface HomePromoBannersConfig {
    enabled: boolean;
    autoRotateMs: number;
    layoutMode?: HomePromoBannerLayoutMode;
    seeded?: boolean;
    banners: HomePromoBannerItem[];
}

/**
 * Clave en SpacetimeDB (`site_config.key`) para los ajustes globales de la sección
 * (`enabled`, `autoRotateMs`, `layoutMode`, `seeded`). Los banners individuales viven
 * en la tabla pública `community_banner`.
 */
export const HOME_PROMO_BANNERS_CONFIG_KEY = 'home_promo_banners';

const VALID_ICON_KEYS = new Set<string>([
    'discord',
    'instagram',
    'youtube',
    'twitch',
    'tiktok',
    'x',
    'telegram',
    'whatsapp',
    'github',
    'facebook',
    'linkedin',
    'reddit',
    'bluesky',
    'threads',
    'steam',
    'itch',
    'patreon',
    'kickstarter',
    'globe',
    'star',
    'users',
    'bullhorn',
    'trophy',
    'gamepad',
    'heart',
]);

export const DEFAULT_HOME_PROMO_BANNERS_CONFIG: HomePromoBannersConfig = {
    enabled: true,
    autoRotateMs: 6500,
    layoutMode: 'carousel',
    banners: [
        {
            id: 'community-discord',
            enabled: true,
            order: 1,
            eyebrow: 'COMUNIDAD · DISCORD',
            title: 'Únete a nuestro servidor de Discord',
            description:
                'Comparte avances, busca equipo para Game Jams y conecta en tiempo real con desarrolladores venezolanos.',
            ctaLabel: 'Unirme a Discord',
            ctaUrl: 'https://discord.gg/venezuelajuega',
            external: true,
            icon: 'discord',
            accentColor: '#5865F2',
            accentSecondary: '#22D3EE',
        },
        {
            id: 'community-instagram',
            enabled: true,
            order: 2,
            eyebrow: 'COMUNIDAD · INSTAGRAM',
            title: 'Síguenos en Instagram',
            description:
                'Trailers, estrenos semanales, devlogs destacados y el pulso visual de los estudios hechos en Venezuela.',
            ctaLabel: 'Seguir en Instagram',
            ctaUrl: 'https://www.instagram.com/venezuelajuega',
            external: true,
            icon: 'instagram',
            accentColor: '#F245C0',
            accentSecondary: '#FFD02B',
        },
    ],
};

/**
 * Calcula un color de texto con contraste adecuado (#0D0A19 oscuro o #FFFFFF claro)
 * sobre un fondo hexadecimal `#RRGGBB`.
 */
export function getContrastTextColor(hexColor: string): '#0D0A19' | '#FFFFFF' {
    const clean = hexColor.trim().replace(/^#/, '');
    if (!/^[0-9a-fA-F]{6}$/.test(clean)) return '#FFFFFF';
    const toLinear = (value: number) =>
        value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    const channels = [0, 2, 4].map((offset) =>
        toLinear(parseInt(clean.slice(offset, offset + 2), 16) / 255)
    );
    const luminance = 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
    const darkLuminance = 0.2126 * toLinear(13 / 255) + 0.7152 * toLinear(10 / 255) + 0.0722 * toLinear(25 / 255);
    const lightLuminance = 1;
    const contrast = (first: number, second: number) =>
        (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
    const contrastDark = contrast(luminance, darkLuminance);
    const contrastLight = contrast(luminance, lightLuminance);
    return contrastDark >= contrastLight ? '#0D0A19' : '#FFFFFF';
}

function normalizeIconKey(raw: unknown): HomePromoBannerIcon {
    const key = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
    return (VALID_ICON_KEYS.has(key) ? key : 'globe') as HomePromoBannerIcon;
}

function isValidBannerItem(item: unknown): item is HomePromoBannerItem {
    if (!item || typeof item !== 'object') return false;
    const candidate = item as Record<string, unknown>;
    return (
        typeof candidate.id === 'string' &&
        candidate.id.trim().length > 0 &&
        typeof candidate.title === 'string' &&
        candidate.title.trim().length > 0 &&
        typeof candidate.ctaLabel === 'string' &&
        typeof candidate.ctaUrl === 'string' &&
        candidate.ctaUrl.trim().length > 0
    );
}

/**
 * Mapea una fila de la tabla `community_banner` de SpacetimeDB (camelCase o snake_case)
 * al modelo `HomePromoBannerItem`.
 */
export function mapCommunityBannerRowToItem(
    row: Record<string, unknown>
): HomePromoBannerItem | null {
    if (!row || typeof row !== 'object') return null;

    const get = (camel: string, snake: string): unknown =>
        row[camel] !== undefined ? row[camel] : row[snake];

    const slug = String(get('slug', 'slug') ?? '').trim();
    const rawId = get('id', 'id');
    const id = slug || (rawId !== undefined ? String(rawId) : '');
    const title = String(get('title', 'title') ?? '').trim();
    const ctaLabel = String(get('ctaLabel', 'cta_label') ?? '').trim();
    const ctaUrl = String(get('ctaUrl', 'cta_url') ?? '').trim();
    if (!id || !title || !ctaLabel || !ctaUrl) return null;

    const eyebrow = String(get('eyebrow', 'eyebrow') ?? '').trim();
    const description = String(get('description', 'description') ?? '').trim();
    const secondaryText = String(get('secondaryText', 'secondary_text') ?? '').trim();
    const accentColor = String(get('accentColor', 'accent_color') ?? '').trim() || '#FFD02B';
    const accentSecondary = String(get('accentSecondary', 'accent_secondary') ?? '').trim();
    const backgroundImage = String(get('backgroundImage', 'background_image') ?? '').trim();
    const sortOrder = Number(get('sortOrder', 'sort_order') ?? 0);
    const isEnabled = Boolean(get('isEnabled', 'is_enabled') ?? true);
    const isExternalRaw = get('isExternal', 'is_external');
    const external =
        typeof isExternalRaw === 'boolean' ? isExternalRaw : /^https?:\/\//i.test(ctaUrl);

    return {
        id,
        enabled: isEnabled,
        order: Number.isFinite(sortOrder) ? sortOrder : 0,
        eyebrow,
        title,
        description,
        secondaryText: secondaryText || undefined,
        ctaLabel,
        ctaUrl,
        external,
        icon: normalizeIconKey(get('iconKey', 'icon_key')),
        accentColor,
        accentSecondary: accentSecondary || undefined,
        backgroundImage: backgroundImage || undefined,
    };
}

/**
 * Resuelve la configuración de banners promocionales desde un JSON crudo
 * (ej. `siteConfigMap[HOME_PROMO_BANNERS_CONFIG_KEY]` de SpacetimeDB),
 * con fallback seguro a los valores por defecto (Discord + Instagram).
 */
export function resolveHomePromoBannersConfig(
    rawJson?: string | null
): HomePromoBannersConfig {
    if (!rawJson || !rawJson.trim()) {
        return DEFAULT_HOME_PROMO_BANNERS_CONFIG;
    }

    try {
        const parsed = JSON.parse(rawJson) as Partial<HomePromoBannersConfig>;
        if (!parsed || typeof parsed !== 'object') {
            return DEFAULT_HOME_PROMO_BANNERS_CONFIG;
        }

        const enabled =
            typeof parsed.enabled === 'boolean'
                ? parsed.enabled
                : DEFAULT_HOME_PROMO_BANNERS_CONFIG.enabled;

        const autoRotateMs =
            typeof parsed.autoRotateMs === 'number' && parsed.autoRotateMs >= 2500
                ? parsed.autoRotateMs
                : DEFAULT_HOME_PROMO_BANNERS_CONFIG.autoRotateMs;

        const layoutMode: HomePromoBannerLayoutMode =
            parsed.layoutMode === 'grid' ? 'grid' : 'carousel';

        const seeded = parsed.seeded === true;

        const banners = Array.isArray(parsed.banners)
            ? parsed.banners
                  .filter(isValidBannerItem)
                  .filter((b) => b.enabled !== false)
                  .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
            : DEFAULT_HOME_PROMO_BANNERS_CONFIG.banners;

        return {
            enabled,
            autoRotateMs,
            layoutMode,
            seeded,
            banners: banners.length > 0 ? banners : DEFAULT_HOME_PROMO_BANNERS_CONFIG.banners,
        };
    } catch {
        return DEFAULT_HOME_PROMO_BANNERS_CONFIG;
    }
}

/**
 * Combina los ajustes globales de `site_config['home_promo_banners']` con las filas
 * vivas de la tabla `community_banner` en SpacetimeDB.
 *
 * Prioridad:
 * 1. Filas activas de `community_banner` cuando existen.
 * 2. Arreglo vacío si `seeded === true` (el administrador deshabilitó o borró todos los banners).
 * 3. Fallback a `resolveHomePromoBannersConfig(rawSettingsJson)` (Discord + Instagram por defecto).
 */
export function resolveHomeCommunityBannersState(options: {
    rawSettingsJson?: string | null;
    tableItems: HomePromoBannerItem[];
    hasTableSync: boolean;
}): HomePromoBannersConfig {
    const base = resolveHomePromoBannersConfig(options.rawSettingsJson);
    const activeTableItems = options.tableItems
        .filter((b) => b.enabled !== false)
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.id.localeCompare(b.id));

    if (activeTableItems.length > 0) {
        return {
            enabled: base.enabled,
            autoRotateMs: base.autoRotateMs,
            layoutMode: base.layoutMode ?? 'carousel',
            seeded: base.seeded,
            banners: activeTableItems,
        };
    }

    if (base.seeded && options.hasTableSync) {
        return {
            enabled: base.enabled,
            autoRotateMs: base.autoRotateMs,
            layoutMode: base.layoutMode ?? 'carousel',
            seeded: true,
            banners: [],
        };
    }

    return base;
}
