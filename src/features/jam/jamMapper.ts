import { parseDate } from '@/common/markdown';
import type {
    JamCustomSection,
    JamEvent,
    JamFAQ,
    JamObjective,
    JamPhase,
    JamPrize,
    JamPublicationStatus,
    JamSectionBlock,
    JamSponsor,
    JamStatus,
} from './types';

const STATUS_PRIORITY: Record<string, number> = {
    active: 1,
    open: 2,
    upcoming: 3,
    voting: 4,
    ended: 5,
    draft: 6,
};

const VALID_EVENT_STATUSES = new Set<string>([
    'draft',
    'upcoming',
    'open',
    'active',
    'voting',
    'ended',
]);

const VALID_PUBLICATION_STATUSES = new Set<string>([
    'draft',
    'pending_review',
    'published',
    'rejected',
    'archived',
]);

const VALID_SECTION_TYPES = new Set<string>([
    'hero',
    'countdown',
    'stats',
    'about',
    'sponsors',
    'prizes',
    'donation',
    'schedule',
    'games',
    'venue',
    'markdown',
    'embed',
    'faq',
    'cta',
]);

function getProp(row: Record<string, unknown>, camel: string, snake: string): unknown {
    if (typeof row[camel] !== 'undefined') return row[camel];
    if (typeof row[snake] !== 'undefined') return row[snake];
    return undefined;
}

function getStr(row: Record<string, unknown>, camel: string, snake: string): string {
    const val = getProp(row, camel, snake);
    return val === null || val === undefined ? '' : String(val);
}

function getBool(row: Record<string, unknown>, camel: string, snake: string): boolean {
    return Boolean(getProp(row, camel, snake));
}

function getNum(row: Record<string, unknown>, camel: string, snake: string, fallback = 0): number {
    const val = getProp(row, camel, snake);
    const num = Number(val);
    return Number.isFinite(num) ? num : fallback;
}

function getIdentityHex(val: unknown): string | undefined {
    if (!val) return undefined;
    if (typeof val === 'string') return val || undefined;
    if (typeof (val as { toHexString?: () => string }).toHexString === 'function') {
        return (val as { toHexString: () => string }).toHexString();
    }
    return undefined;
}

function microsToMs(val: unknown): number {
    if (!val) return 0;
    if (typeof val === 'bigint') return Number(val / 1000n);
    if (typeof val === 'number') return Number.isFinite(val) ? Math.floor(val / 1000) : 0;
    if (typeof val === 'object' && val !== null && 'microsSinceUnixEpoch' in val) {
        return microsToMs((val as { microsSinceUnixEpoch: unknown }).microsSinceUnixEpoch);
    }
    try {
        const parsed = BigInt(String(val));
        return Number(parsed / 1000n);
    } catch {
        return 0;
    }
}

function normalizeStatus(raw: string): JamStatus {
    const normalized = raw.trim().toLowerCase();
    return VALID_EVENT_STATUSES.has(normalized) ? (normalized as JamStatus) : 'upcoming';
}

function normalizePublicationStatus(raw: string): JamPublicationStatus | undefined {
    const normalized = raw.trim().toLowerCase();
    return VALID_PUBLICATION_STATUSES.has(normalized)
        ? (normalized as JamPublicationStatus)
        : undefined;
}

/**
 * Parsea `stats_json` de SpacetimeDB al shape `JamEvent['stats']`.
 */
export function parseJamStatsJson(raw: string | undefined | null): JamEvent['stats'] {
    if (!raw || !raw.trim()) return undefined;
    try {
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return undefined;
        const participants = Number(parsed.participants);
        const submissions = Number(parsed.submissions);
        const countries = Number(parsed.countries);
        const out: NonNullable<JamEvent['stats']> = {};
        if (Number.isFinite(participants) && participants > 0) out.participants = participants;
        if (Number.isFinite(submissions) && submissions > 0) out.submissions = submissions;
        if (Number.isFinite(countries) && countries > 0) out.countries = countries;
        return Object.keys(out).length > 0 ? out : undefined;
    } catch {
        return undefined;
    }
}

/**
 * Parsea `sections_json` v1 de SpacetimeDB (`{ version: 1, sections: [...] }`)
 * de forma defensiva sin lanzar errores ante JSON incompleto o tipos desconocidos.
 */
export function parseJamSectionsJson(raw: string | undefined | null): JamSectionBlock[] {
    if (!raw || !raw.trim()) return [];
    try {
        const parsed = JSON.parse(raw) as { version?: unknown; sections?: unknown };
        if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.sections)) {
            return [];
        }
        const out: JamSectionBlock[] = [];
        for (const item of parsed.sections) {
            if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
            const rec = item as Record<string, unknown>;
            const id = typeof rec.id === 'string' ? rec.id.trim() : '';
            const type = typeof rec.type === 'string' ? rec.type.trim().toLowerCase() : '';
            if (!id || !VALID_SECTION_TYPES.has(type)) continue;
            out.push({
                ...rec,
                id,
                type,
                enabled: rec.enabled === undefined ? true : Boolean(rec.enabled),
            } as JamSectionBlock);
        }
        return out;
    } catch {
        return [];
    }
}

function hydrateLegacyFieldsFromSections(sections: JamSectionBlock[]): {
    objectives: JamObjective[];
    sponsors: JamSponsor[];
    prizes: JamPrize[];
    phases: JamPhase[];
    faqs: JamFAQ[];
    customSections: Record<string, JamCustomSection>;
    layout: string[];
} {
    let objectives: JamObjective[] = [];
    let sponsors: JamSponsor[] = [];
    let prizes: JamPrize[] = [];
    let phases: JamPhase[] = [];
    let faqs: JamFAQ[] = [];
    const customSections: Record<string, JamCustomSection> = {};
    const layout: string[] = [];

    for (const sec of sections) {
        if (sec.enabled === false) continue;
        switch (sec.type) {
            case 'about':
                if (Array.isArray(sec.items) && objectives.length === 0) {
                    objectives = sec.items;
                }
                layout.push('about');
                break;
            case 'sponsors':
                if (Array.isArray(sec.items) && sponsors.length === 0) {
                    sponsors = sec.items;
                }
                layout.push('sponsors');
                break;
            case 'prizes':
                if (Array.isArray(sec.items) && prizes.length === 0) {
                    prizes = sec.items;
                }
                layout.push('prizes');
                break;
            case 'schedule':
                if (Array.isArray(sec.items) && phases.length === 0) {
                    phases = sec.items.map((item) => ({
                        label: item.label,
                        icon: item.icon,
                        description: item.description,
                        startDate:
                            item.startDate instanceof Date
                                ? item.startDate
                                : parseDate(item.startDate ?? undefined),
                        endDate:
                            item.endDate instanceof Date
                                ? item.endDate
                                : parseDate(item.endDate ?? undefined),
                    }));
                }
                layout.push('schedule');
                break;
            case 'faq':
                if (Array.isArray(sec.items) && faqs.length === 0) {
                    faqs = sec.items;
                }
                layout.push('faq');
                break;
            case 'markdown':
                customSections[sec.id] = {
                    id: sec.id,
                    type: 'markdown',
                    title: sec.title,
                    subtitle: sec.subtitle,
                    badge: sec.badge,
                    content: sec.contentMd,
                    theme: sec.theme,
                };
                layout.push(sec.id);
                break;
            case 'embed':
                customSections[sec.id] = {
                    id: sec.id,
                    type: 'embed',
                    title: sec.title,
                    subtitle: sec.subtitle,
                    badge: sec.badge,
                    embedUrl: sec.embedUrl,
                    theme: sec.theme,
                };
                layout.push(sec.id);
                break;
            default:
                layout.push(sec.type);
                break;
        }
    }

    return { objectives, sponsors, prizes, phases, faqs, customSections, layout };
}

/**
 * Mapea una fila de `public_jam_event_summaries`, `jam_event_published`, `my_jam_events`
 * o `admin_jam_events` (camelCase o snake_case) a `JamEvent`.
 */
export function mapSpacetimeJamRow(
    row: Record<string, unknown>,
    opts?: { hasFullContent?: boolean; isDraftSource?: boolean }
): JamEvent {
    const rawId = getProp(row, 'jamId', 'jam_id') ?? getProp(row, 'id', 'id');
    let idBigInt: bigint | undefined;
    let id: string | undefined;
    if (rawId !== undefined && rawId !== null && rawId !== '') {
        try {
            idBigInt = typeof rawId === 'bigint' ? rawId : BigInt(String(rawId));
            id = idBigInt.toString();
        } catch {
            id = String(rawId);
        }
    }

    const rawSectionsJson = getProp(row, 'sectionsJson', 'sections_json');
    const hasSectionsField = typeof rawSectionsJson === 'string';
    const hasFullContent = opts?.hasFullContent ?? hasSectionsField;
    const sections = hasSectionsField ? parseJamSectionsJson(rawSectionsJson) : undefined;
    const hydrated = sections
        ? hydrateLegacyFieldsFromSections(sections)
        : {
              objectives: [],
              sponsors: [],
              prizes: [],
              phases: [],
              faqs: [],
              customSections: {},
              layout: ['hero', 'games', 'about', 'schedule', 'faq'],
          };

    const rawAttendance = getStr(row, 'attendanceMode', 'attendance_mode').toLowerCase();
    const attendanceMode: JamEvent['attendanceMode'] =
        rawAttendance === 'offline' || rawAttendance === 'hybrid' || rawAttendance === 'online'
            ? rawAttendance
            : undefined;

    const rawPublicationStatus = getStr(row, 'publicationStatus', 'publication_status');
    const publicationStatus = rawPublicationStatus
        ? normalizePublicationStatus(rawPublicationStatus)
        : opts?.isDraftSource
          ? 'draft'
          : 'published';

    const slug = getStr(row, 'slug', 'slug');
    const edition = getStr(row, 'edition', 'edition') || 'i';
    const slugEditionKey =
        getStr(row, 'slugEditionKey', 'slug_edition_key') || `${slug}::${edition}`;

    const name = getStr(row, 'name', 'name') || 'Game Jam';
    const shortName = getStr(row, 'shortName', 'short_name') || name;
    const registrationOpenRaw = getStr(row, 'registrationOpenIso', 'registration_open_iso');
    const registrationCloseRaw = getStr(row, 'registrationCloseIso', 'registration_close_iso');
    const isPublishedProp = getProp(row, 'isPublished', 'is_published');

    return {
        id,
        idBigInt,
        slugEditionKey,
        ownerId: getIdentityHex(getProp(row, 'ownerId', 'owner_id')),
        slug,
        edition,
        name,
        shortName,
        tagline: getStr(row, 'tagline', 'tagline'),
        status: normalizeStatus(getStr(row, 'eventStatus', 'event_status')),
        publicationStatus,
        isPublished:
            typeof isPublishedProp === 'boolean' ? isPublishedProp : !opts?.isDraftSource,
        isFeatured: getBool(row, 'isFeatured', 'is_featured'),
        sortPriority: getNum(row, 'sortPriority', 'sort_priority', 0),
        startDate: parseDate(getStr(row, 'startDateIso', 'start_date_iso') || undefined),
        endDate: parseDate(getStr(row, 'endDateIso', 'end_date_iso') || undefined),
        submissionUrl: getStr(row, 'submissionUrl', 'submission_url') || null,
        registrationUrl: getStr(row, 'registrationUrl', 'registration_url') || undefined,
        registrationLabel: getStr(row, 'registrationLabel', 'registration_label') || undefined,
        registrationOpenDate: registrationOpenRaw ? parseDate(registrationOpenRaw) : undefined,
        registrationCloseDate: registrationCloseRaw ? parseDate(registrationCloseRaw) : undefined,
        platform: getStr(row, 'platform', 'platform') || 'itch.io',
        heroGradient: getStr(row, 'heroGradient', 'hero_gradient') || undefined,
        heroImage: getStr(row, 'heroImage', 'hero_image') || undefined,
        accentColor: getStr(row, 'accentColor', 'accent_color') || undefined,
        accentTextColor: getStr(row, 'accentTextColor', 'accent_text_color') || undefined,
        logo: getStr(row, 'logoUrl', 'logo_url') || undefined,
        isCharity: getBool(row, 'isCharity', 'is_charity'),
        donationUrl: getStr(row, 'donationUrl', 'donation_url') || undefined,
        donationGoal: getStr(row, 'donationGoal', 'donation_goal') || undefined,
        attendanceMode,
        locationVenue: getStr(row, 'locationVenue', 'location_venue') || undefined,
        locationAddress: getStr(row, 'locationAddress', 'location_address') || undefined,
        locationCity: getStr(row, 'locationCity', 'location_city') || undefined,
        locationState: getStr(row, 'locationState', 'location_state') || undefined,
        locationCountry: getStr(row, 'locationCountry', 'location_country') || undefined,
        onlineUrl: getStr(row, 'onlineUrl', 'online_url') || undefined,
        organizerName: getStr(row, 'organizerName', 'organizer_name') || undefined,
        jamUid: getStr(row, 'jamOrgUid', 'jam_org_uid') || undefined,
        gamesTitle: getStr(row, 'gamesTitle', 'games_title') || undefined,
        gamesSubtitle: getStr(row, 'gamesSubtitle', 'games_subtitle') || undefined,
        stats: parseJamStatsJson(getStr(row, 'statsJson', 'stats_json')),
        objectives: hydrated.objectives,
        prizes: hydrated.prizes,
        phases: hydrated.phases,
        faqs: hydrated.faqs,
        sponsors: hydrated.sponsors,
        customSections: hydrated.customSections,
        layout: hydrated.layout,
        sections,
        hasFullContent,
        changeSummary: getStr(row, 'changeSummary', 'change_summary') || undefined,
        reviewNotes: getStr(row, 'reviewNotes', 'review_notes') || undefined,
        publishedAtMs: microsToMs(getProp(row, 'publishedAt', 'published_at')) || undefined,
        updatedAtMs: microsToMs(getProp(row, 'updatedAt', 'updated_at')) || undefined,
    };
}

/**
 * Orden determinista para listados de Game Jams:
 * 1) Estado (active > open > upcoming > voting > ended > draft)
 * 2) Destacadas (`isFeatured`)
 * 3) Prioridad (`sortPriority` ascendente: 10 antes que 20)
 * 4) Fecha de inicio más reciente primero
 * 5) Slug alfabético
 */
export function sortJamEvents(jams: readonly JamEvent[]): JamEvent[] {
    return [...jams].sort((a, b) => {
        const priA = STATUS_PRIORITY[a.status] ?? 99;
        const priB = STATUS_PRIORITY[b.status] ?? 99;
        if (priA !== priB) return priA - priB;

        const featA = a.isFeatured ? 1 : 0;
        const featB = b.isFeatured ? 1 : 0;
        if (featA !== featB) return featB - featA;

        const spA = a.sortPriority ?? 0;
        const spB = b.sortPriority ?? 0;
        if (spA !== spB) return spA - spB;

        const dateA = a.startDate ? new Date(a.startDate).getTime() : 0;
        const dateB = b.startDate ? new Date(b.startDate).getTime() : 0;
        if (dateA !== dateB) return dateB - dateA;

        return a.slug.localeCompare(b.slug);
    });
}

/**
 * Busca una jam por `slug` y `edition` opcional (case-insensitive).
 * Si no se especifica edición, devuelve la de mayor prioridad según `sortJamEvents`.
 */
export function resolveJamBySlugAndEdition(
    jams: readonly JamEvent[],
    slug: string,
    edition?: string
): JamEvent | undefined {
    const cleanSlug = slug.trim().toLowerCase();
    if (!cleanSlug) return undefined;
    const cleanEdition = edition?.trim().toLowerCase();

    if (cleanEdition) {
        return jams.find(
            (j) =>
                j.slug.trim().toLowerCase() === cleanSlug &&
                j.edition.trim().toLowerCase() === cleanEdition
        );
    }

    const matches = jams.filter((j) => j.slug.trim().toLowerCase() === cleanSlug);
    if (matches.length === 0) return undefined;
    return sortJamEvents(matches)[0];
}

export interface CachedJamSummaryRecord {
    id?: string;
    slugEditionKey?: string;
    ownerId?: string;
    slug: string;
    edition: string;
    name: string;
    shortName?: string;
    tagline?: string;
    status: JamStatus;
    publicationStatus?: JamPublicationStatus;
    isPublished?: boolean;
    isFeatured?: boolean;
    sortPriority?: number;
    startDate: string | null;
    endDate: string | null;
    submissionUrl: string | null;
    registrationUrl?: string;
    registrationLabel?: string;
    registrationOpenDate?: string | null;
    registrationCloseDate?: string | null;
    platform?: string;
    heroGradient?: string;
    heroImage?: string;
    accentColor?: string;
    accentTextColor?: string;
    logo?: string;
    isCharity?: boolean;
    donationUrl?: string;
    donationGoal?: string | number;
    attendanceMode?: JamEvent['attendanceMode'];
    locationVenue?: string;
    locationAddress?: string;
    locationCity?: string;
    locationState?: string;
    locationCountry?: string;
    onlineUrl?: string;
    organizerName?: string;
    jamUid?: string;
    gamesTitle?: string;
    gamesSubtitle?: string;
    stats?: JamEvent['stats'];
    publishedAtMs?: number;
    updatedAtMs?: number;
}

function toIsoOrNull(val: Date | null | undefined): string | null {
    if (!val) return null;
    const d = val instanceof Date ? val : new Date(val);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export function serializeJamSummaryForCache(jam: JamEvent): CachedJamSummaryRecord {
    return {
        id: jam.id,
        slugEditionKey: jam.slugEditionKey,
        ownerId: jam.ownerId,
        slug: jam.slug,
        edition: jam.edition,
        name: jam.name,
        shortName: jam.shortName,
        tagline: jam.tagline,
        status: jam.status,
        publicationStatus: jam.publicationStatus,
        isPublished: jam.isPublished,
        isFeatured: jam.isFeatured,
        sortPriority: jam.sortPriority,
        startDate: toIsoOrNull(jam.startDate),
        endDate: toIsoOrNull(jam.endDate),
        submissionUrl: jam.submissionUrl,
        registrationUrl: jam.registrationUrl,
        registrationLabel: jam.registrationLabel,
        registrationOpenDate: toIsoOrNull(jam.registrationOpenDate),
        registrationCloseDate: toIsoOrNull(jam.registrationCloseDate),
        platform: jam.platform,
        heroGradient: jam.heroGradient,
        heroImage: jam.heroImage,
        accentColor: jam.accentColor,
        accentTextColor: jam.accentTextColor,
        logo: jam.logo,
        isCharity: jam.isCharity,
        donationUrl: jam.donationUrl,
        donationGoal: jam.donationGoal,
        attendanceMode: jam.attendanceMode,
        locationVenue: jam.locationVenue,
        locationAddress: jam.locationAddress,
        locationCity: jam.locationCity,
        locationState: jam.locationState,
        locationCountry: jam.locationCountry,
        onlineUrl: jam.onlineUrl,
        organizerName: jam.organizerName,
        jamUid: jam.jamUid,
        gamesTitle: jam.gamesTitle,
        gamesSubtitle: jam.gamesSubtitle,
        stats: jam.stats,
        publishedAtMs: jam.publishedAtMs,
        updatedAtMs: jam.updatedAtMs,
    };
}

export function deserializeJamSummaryFromCache(raw: unknown): JamEvent | null {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const rec = raw as Partial<CachedJamSummaryRecord>;
    if (typeof rec.slug !== 'string' || !rec.slug.trim()) return null;
    if (typeof rec.name !== 'string' || !rec.name.trim()) return null;

    let idBigInt: bigint | undefined;
    if (rec.id) {
        try {
            idBigInt = BigInt(rec.id);
        } catch {
            idBigInt = undefined;
        }
    }

    return {
        id: rec.id,
        idBigInt,
        slugEditionKey: rec.slugEditionKey || `${rec.slug}::${rec.edition || 'i'}`,
        ownerId: rec.ownerId,
        slug: rec.slug,
        edition: rec.edition || 'i',
        name: rec.name,
        shortName: rec.shortName || rec.name,
        tagline: rec.tagline || '',
        status: normalizeStatus(rec.status || 'upcoming'),
        publicationStatus: rec.publicationStatus
            ? normalizePublicationStatus(rec.publicationStatus)
            : 'published',
        isPublished: rec.isPublished ?? true,
        isFeatured: Boolean(rec.isFeatured),
        sortPriority: typeof rec.sortPriority === 'number' ? rec.sortPriority : 0,
        startDate: parseDate(rec.startDate ?? undefined),
        endDate: parseDate(rec.endDate ?? undefined),
        submissionUrl: rec.submissionUrl ?? null,
        registrationUrl: rec.registrationUrl,
        registrationLabel: rec.registrationLabel,
        registrationOpenDate: rec.registrationOpenDate
            ? parseDate(rec.registrationOpenDate)
            : undefined,
        registrationCloseDate: rec.registrationCloseDate
            ? parseDate(rec.registrationCloseDate)
            : undefined,
        platform: rec.platform || 'itch.io',
        heroGradient: rec.heroGradient,
        heroImage: rec.heroImage,
        accentColor: rec.accentColor,
        accentTextColor: rec.accentTextColor,
        logo: rec.logo,
        isCharity: Boolean(rec.isCharity),
        donationUrl: rec.donationUrl,
        donationGoal: rec.donationGoal,
        attendanceMode: rec.attendanceMode,
        locationVenue: rec.locationVenue,
        locationAddress: rec.locationAddress,
        locationCity: rec.locationCity,
        locationState: rec.locationState,
        locationCountry: rec.locationCountry,
        onlineUrl: rec.onlineUrl,
        organizerName: rec.organizerName,
        jamUid: rec.jamUid,
        gamesTitle: rec.gamesTitle,
        gamesSubtitle: rec.gamesSubtitle,
        stats: rec.stats,
        objectives: [],
        prizes: [],
        phases: [],
        faqs: [],
        sponsors: [],
        customSections: {},
        layout: ['hero', 'games', 'about', 'schedule', 'faq'],
        hasFullContent: false,
        publishedAtMs: rec.publishedAtMs,
        updatedAtMs: rec.updatedAtMs,
    };
}

/**
 * Comparación estructural ligera para evitar re-renders innecesarios cuando
 * llegan snapshots equivalentes desde SpacetimeDB.
 */
export function areJamListsEqual(a: readonly JamEvent[], b: readonly JamEvent[]): boolean {
    if (a === b) return true;
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
        const ja = a[i];
        const jb = b[i];
        const startA = ja.startDate ? ja.startDate.getTime() : 0;
        const startB = jb.startDate ? jb.startDate.getTime() : 0;
        const endA = ja.endDate ? ja.endDate.getTime() : 0;
        const endB = jb.endDate ? jb.endDate.getTime() : 0;
        if (
            (ja.slugEditionKey || `${ja.slug}::${ja.edition}`) !==
                (jb.slugEditionKey || `${jb.slug}::${jb.edition}`) ||
            ja.name !== jb.name ||
            (ja.tagline || '') !== (jb.tagline || '') ||
            ja.status !== jb.status ||
            ja.publicationStatus !== jb.publicationStatus ||
            ja.updatedAtMs !== jb.updatedAtMs ||
            Boolean(ja.isFeatured) !== Boolean(jb.isFeatured) ||
            (ja.sortPriority ?? 0) !== (jb.sortPriority ?? 0) ||
            (ja.logo || '') !== (jb.logo || '') ||
            (ja.heroImage || '') !== (jb.heroImage || '') ||
            startA !== startB ||
            endA !== endB
        ) {
            return false;
        }
    }
    return true;
}
