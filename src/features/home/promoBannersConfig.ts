export type HomePromoBannerIcon =
    | 'discord'
    | 'instagram'
    | 'youtube'
    | 'twitch'
    | 'globe'
    | 'star';

export interface HomePromoBannerItem {
    id: string;
    enabled: boolean;
    order: number;
    eyebrow: string;
    title: string;
    description: string;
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
    banners: HomePromoBannerItem[];
}

/**
 * Clave reservada en SpacetimeDB (`site_config.key`) para configurar estos banners
 * desde el Backoffice. Cuando se active en backend/backoffice, basta con incluir
 * esta clave en `FRONTEND_SITE_CONFIG_KEYS` (`src/spacetimedb/useSiteConfig.ts`)
 * o reemplazar `resolveHomePromoBannersConfig` por una tabla dedicada en SpacetimeDB.
 */
export const HOME_PROMO_BANNERS_CONFIG_KEY = 'home_promo_banners';

export const DEFAULT_HOME_PROMO_BANNERS_CONFIG: HomePromoBannersConfig = {
    enabled: true,
    autoRotateMs: 6500,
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

        const banners = Array.isArray(parsed.banners)
            ? parsed.banners
                  .filter(isValidBannerItem)
                  .filter((b) => b.enabled !== false)
                  .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
            : DEFAULT_HOME_PROMO_BANNERS_CONFIG.banners;

        return {
            enabled,
            autoRotateMs,
            banners: banners.length > 0 ? banners : DEFAULT_HOME_PROMO_BANNERS_CONFIG.banners,
        };
    } catch {
        return DEFAULT_HOME_PROMO_BANNERS_CONFIG;
    }
}
