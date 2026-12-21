import { Game } from '@/types';
import type {
    DeveloperCatalogRecord,
    DeveloperDiffEntry,
    DeveloperProofLink,
    DeveloperStoreUrls,
} from './types';

export function createEmptyDeveloperCatalogRecord(): DeveloperCatalogRecord {
    return {
        title: '',
        platforms: '',
        genres: '',
        developers: '',
        publishers: '',
        releaseDate: '',
        lastUpdateDate: '',
        status: 'En desarrollo',
        storesLabel: '',
        links: '',
        presskit: '',
        pitch: '',
        funding: 'No aplica',
        engine: '',
        origin: '',
        languages: '',
        featured: false,
        featuredReason: '',
        steamAppId: '',
        googleAppId: '',
        directLink: '',
        storeUrls: {
            steam: '',
            gog: '',
            itch: '',
            nintendo: '',
            playstation: '',
            microsoft: '',
            playStore: '',
            appStore: '',
            meta: '',
            external: '',
        },
        heroUrl: '',
        coverUrl: '',
        miniImageUrl: '',
        trailerUrl: '',
        screenshots: '',
        description: '',
        uid: '',
        jamOrgUid: '',
        jamEdition: '',
    };
}

export function parseDeveloperCatalogRecord(rawJson: string | undefined): DeveloperCatalogRecord {
    const empty = createEmptyDeveloperCatalogRecord();
    if (!rawJson || !rawJson.trim()) return empty;
    try {
        const parsed = JSON.parse(rawJson) as Partial<DeveloperCatalogRecord>;
        if (!parsed || typeof parsed !== 'object') return empty;
        return {
            ...empty,
            ...parsed,
            storeUrls: {
                ...empty.storeUrls,
                ...(parsed.storeUrls && typeof parsed.storeUrls === 'object'
                    ? parsed.storeUrls
                    : {}),
            },
        };
    } catch {
        return empty;
    }
}

export function parseProofLinksJson(rawJson: string | undefined): DeveloperProofLink[] {
    if (!rawJson || !rawJson.trim()) return [];
    try {
        const parsed = JSON.parse(rawJson);
        if (!Array.isArray(parsed)) return [];
        return parsed
            .filter((item): item is { label?: unknown; url: string } => {
                return Boolean(item && typeof item === 'object' && typeof (item as { url?: unknown }).url === 'string');
            })
            .map((item) => ({
                label: typeof item.label === 'string' && item.label.trim() ? item.label.trim() : 'Enlace',
                url: item.url.trim(),
            }))
            .filter((item) => item.url.length > 0);
    } catch {
        return [];
    }
}

export function normalizeHttpUrl(raw: string): string | null {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    try {
        const parsed = new URL(candidate);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
        if (!parsed.hostname || !parsed.hostname.includes('.')) return null;
        return parsed.toString();
    } catch {
        return null;
    }
}

function classifyStoreUrl(storeUrls: DeveloperStoreUrls, name: string, url: string): void {
    const lowerName = name.toLowerCase();
    const lowerUrl = url.toLowerCase();
    if (lowerName.includes('steam') || lowerUrl.includes('steampowered.com')) {
        storeUrls.steam = url;
    } else if (lowerName.includes('itch') || lowerUrl.includes('itch.io')) {
        storeUrls.itch = url;
    } else if (lowerName.includes('gog') || lowerUrl.includes('gog.com')) {
        storeUrls.gog = url;
    } else if (lowerName.includes('nintendo') || lowerUrl.includes('nintendo.com')) {
        storeUrls.nintendo = url;
    } else if (lowerName.includes('playstation') || lowerUrl.includes('playstation.com')) {
        storeUrls.playstation = url;
    } else if (lowerName.includes('microsoft') || lowerName.includes('xbox') || lowerUrl.includes('xbox.com') || lowerUrl.includes('microsoft.com')) {
        storeUrls.microsoft = url;
    } else if (lowerName.includes('play store') || lowerUrl.includes('play.google.com')) {
        storeUrls.playStore = url;
    } else if (lowerName.includes('app store') || lowerUrl.includes('apps.apple.com')) {
        storeUrls.appStore = url;
    } else if (lowerName.includes('meta') || lowerUrl.includes('meta.com')) {
        storeUrls.meta = url;
    } else if (!storeUrls.external) {
        storeUrls.external = url;
    }
}

/**
 * Mapea un objeto `Game` del catálogo estático al formato editable `DeveloperCatalogRecord`
 * (usado como fallback visual si el juego aún no se ha cargado desde `myAssignedCatalogGames`).
 */
export function mapGameToCatalogRecord(game: Game): DeveloperCatalogRecord {
    const rec = createEmptyDeveloperCatalogRecord();
    rec.title = game.title || '';
    rec.platforms = (game.platform || []).join(', ');
    rec.genres = (game.genre || []).join(', ');
    rec.developers = (game.developers || []).join(', ');
    rec.publishers = (game.publishers || []).join(', ');
    rec.releaseDate = game.releaseDate === 'No especificada' ? '' : game.releaseDate || '';
    rec.lastUpdateDate = game.lastUpdateDate || '';
    rec.status = String(game.status || 'En desarrollo');
    rec.storesLabel = (game.stores || []).map((s) => s.name).join(' | ');
    rec.links = (game.links || []).map((l) => l.url).filter(Boolean).join(' | ');
    rec.presskit = game.pressKitUrl || '';
    rec.pitch = game.pitch || '';
    rec.funding = game.funding || 'No aplica';
    rec.engine = game.engine === 'No especificado' ? '' : game.engine || '';
    rec.origin = game.origin ? String(game.origin) : '';
    rec.languages = (game.languages || []).join(', ');
    rec.featured = Boolean(game.isHighlighted);
    rec.featuredReason = game.highlightReason || '';
    rec.heroUrl = game.imageHero || '';
    rec.coverUrl = game.imageCover || '';
    rec.miniImageUrl = game.imageUrl || '';
    rec.trailerUrl = game.trailerUrl || '';
    rec.screenshots = (game.screenshots || []).filter(Boolean).join(', ');
    rec.description = game.description || '';
    rec.uid = game.uid || '';
    rec.jamOrgUid = game.Jam_Org_UID || '';
    rec.jamEdition = game.Jam_Edition || '';

    for (const store of game.stores || []) {
        if (store.url) {
            classifyStoreUrl(rec.storeUrls, store.name || '', store.url);
        }
    }

    return rec;
}

const EDITABLE_FIELD_LABELS: ReadonlyArray<{ key: keyof DeveloperCatalogRecord; label: string }> = [
    { key: 'title', label: 'Título' },
    { key: 'status', label: 'Estado actual' },
    { key: 'platforms', label: 'Plataformas' },
    { key: 'genres', label: 'Géneros' },
    { key: 'developers', label: 'Desarrolladores' },
    { key: 'publishers', label: 'Distribuidor' },
    { key: 'releaseDate', label: 'Fecha de lanzamiento' },
    { key: 'lastUpdateDate', label: 'Última actualización' },
    { key: 'engine', label: 'Motor' },
    { key: 'languages', label: 'Idiomas' },
    { key: 'funding', label: 'Financiamiento' },
    { key: 'origin', label: 'Origen' },
    { key: 'pitch', label: 'Pitch' },
    { key: 'description', label: 'Descripción' },
    { key: 'presskit', label: 'Presskit' },
    { key: 'links', label: 'Otros enlaces' },
    { key: 'directLink', label: 'Enlace directo' },
    { key: 'steamAppId', label: 'steam_appid' },
    { key: 'googleAppId', label: 'google_appid' },
    { key: 'heroUrl', label: 'Imagen Hero' },
    { key: 'coverUrl', label: 'Portada' },
    { key: 'miniImageUrl', label: 'Mini Image' },
    { key: 'trailerUrl', label: 'Tráiler' },
    { key: 'screenshots', label: 'Capturas' },
];

const STORE_FIELD_LABELS: ReadonlyArray<{ key: keyof DeveloperStoreUrls; label: string }> = [
    { key: 'steam', label: 'Tienda Steam' },
    { key: 'itch', label: 'Tienda Itch.io' },
    { key: 'gog', label: 'Tienda GOG' },
    { key: 'nintendo', label: 'Tienda Nintendo' },
    { key: 'playstation', label: 'Tienda PlayStation' },
    { key: 'microsoft', label: 'Tienda Microsoft / Xbox' },
    { key: 'playStore', label: 'Google Play Store' },
    { key: 'appStore', label: 'App Store' },
    { key: 'meta', label: 'Meta Store' },
    { key: 'external', label: 'Tienda externa' },
];

function norm(val: unknown): string {
    return String(val ?? '').trim();
}

export function computeClientRecordDiff(
    base: DeveloperCatalogRecord,
    next: DeveloperCatalogRecord
): DeveloperDiffEntry[] {
    const diffs: DeveloperDiffEntry[] = [];

    for (const { key, label } of EDITABLE_FIELD_LABELS) {
        const before = norm(base[key]);
        const after = norm(next[key]);
        if (before !== after) {
            diffs.push({ field: String(key), label, before, after });
        }
    }

    for (const { key, label } of STORE_FIELD_LABELS) {
        const before = norm(base.storeUrls?.[key]);
        const after = norm(next.storeUrls?.[key]);
        if (before !== after) {
            diffs.push({ field: `storeUrls.${String(key)}`, label, before, after });
        }
    }

    return diffs;
}
