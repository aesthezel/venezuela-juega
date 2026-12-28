export type JamStatus = 'draft' | 'upcoming' | 'open' | 'active' | 'voting' | 'ended';
export type JamEventLifecycleStatus = 'upcoming' | 'open' | 'active' | 'voting' | 'ended';
export type JamPublicationStatus =
    | 'draft'
    | 'pending_review'
    | 'published'
    | 'rejected'
    | 'archived';

export const JAM_PERMISSIONS = {
    JAM_CREATE_PAGE: 'jam_create_page',
    JAM_EDIT_ANY_PAGE: 'jam_edit_any_page',
    JAM_MODERATE_PAGES: 'jam_moderate_pages',
    JAM_DELETE_ANY_PAGE: 'jam_delete_any_page',
    JAM_MANAGE_ORGANIZERS: 'jam_manage_organizers',
} as const;

export type JamPermissionKey = (typeof JAM_PERMISSIONS)[keyof typeof JAM_PERMISSIONS];

export interface JamStatItem {
    label: string;
    value: number;
    suffix?: string;
}

export interface JamBaseSectionBlock {
    id: string;
    enabled?: boolean;
}

export interface JamHeroSection extends JamBaseSectionBlock {
    type: 'hero';
}

export interface JamCountdownSection extends JamBaseSectionBlock {
    type: 'countdown';
    label?: string;
    targetDate?: string;
}

export interface JamStatsSection extends JamBaseSectionBlock {
    type: 'stats';
    title?: string;
    items?: JamStatItem[];
}

export interface JamAboutSection extends JamBaseSectionBlock {
    type: 'about';
    title?: string;
    subtitle?: string;
    badge?: string;
    items?: JamObjective[];
}

export interface JamSponsorsSection extends JamBaseSectionBlock {
    type: 'sponsors';
    title?: string;
    subtitle?: string;
    items?: JamSponsor[];
}

export interface JamPrizesSection extends JamBaseSectionBlock {
    type: 'prizes';
    title?: string;
    subtitle?: string;
    items?: JamPrize[];
}

export interface JamDonationSection extends JamBaseSectionBlock {
    type: 'donation';
    title?: string;
    description?: string;
    imageUrl?: string;
    donationUrl?: string;
    goal?: string | number;
    ctaLabel?: string;
}

export interface JamScheduleItem {
    label: string;
    icon?: string;
    startDate?: string | Date | null;
    endDate?: string | Date | null;
    description?: string;
}

export interface JamScheduleSection extends JamBaseSectionBlock {
    type: 'schedule';
    title?: string;
    subtitle?: string;
    items?: JamScheduleItem[];
}

export interface JamGamesSection extends JamBaseSectionBlock {
    type: 'games';
    title?: string;
    subtitle?: string;
}

export interface JamVenueSectionBlock extends JamBaseSectionBlock {
    type: 'venue';
    title?: string;
    subtitle?: string;
    badge?: string;
    venueName?: string;
    address?: string;
    city?: string;
    state?: string;
    country?: string;
    scheduleNote?: string;
    descriptionMd?: string;
    mapUrl?: string;
    embedUrl?: string;
    onlineUrl?: string;
    theme?: JamCustomSection['theme'];
}

export interface JamMarkdownBlockSection extends JamBaseSectionBlock {
    type: 'markdown';
    title?: string;
    subtitle?: string;
    badge?: string;
    theme?: JamCustomSection['theme'];
    contentMd?: string;
}

export interface JamEmbedSection extends JamBaseSectionBlock {
    type: 'embed';
    title?: string;
    subtitle?: string;
    badge?: string;
    theme?: JamCustomSection['theme'];
    embedUrl?: string;
}

export interface JamFaqSection extends JamBaseSectionBlock {
    type: 'faq';
    title?: string;
    subtitle?: string;
    items?: JamFAQ[];
}

export interface JamCtaSection extends JamBaseSectionBlock {
    type: 'cta';
    title?: string;
    description?: string;
    icon?: string;
    primaryLabel?: string;
    primaryUrl?: string;
    secondaryLabel?: string;
    secondaryUrl?: string;
}

export type JamSectionBlock =
    | JamHeroSection
    | JamCountdownSection
    | JamStatsSection
    | JamAboutSection
    | JamSponsorsSection
    | JamPrizesSection
    | JamDonationSection
    | JamScheduleSection
    | JamGamesSection
    | JamVenueSectionBlock
    | JamMarkdownBlockSection
    | JamEmbedSection
    | JamFaqSection
    | JamCtaSection;

export interface JamSectionsDocument {
    version: 1;
    sections: JamSectionBlock[];
}

export interface JamSponsor {
    name: string;
    logo: string;
    url?: string;
    height?: number;
}

export interface JamPrize {
    category: string;
    emoji: string;
    description?: string;
    color?: string;
}

export interface JamPhase {
    label: string;
    description?: string;
    startDate?: Date | null;
    endDate?: Date | null;
    icon?: string;
}

export interface JamFAQ {
    question: string;
    answer: string;
}

export interface JamObjective {
    title: string;
    description: string;
    icon?: string;
}

export interface JamCustomSection {
    id: string;
    type: 'markdown' | 'custom' | 'embed';
    title?: string;
    subtitle?: string;
    badge?: string;
    content?: string;
    embedUrl?: string;
    theme?: 'base-100' | 'base-200' | 'base-300' | 'neutral' | 'gradient';
}

export type JamSectionType =
    | 'hero'
    | 'countdown'
    | 'stats'
    | 'about'
    | 'sponsors'
    | 'prizes'
    | 'donation'
    | 'schedule'
    | 'games'
    | 'faq'
    | 'cta'
    | string;

export interface JamEvent {
    slug: string;
    edition: string;
    name: string;
    shortName?: string;
    tagline?: string;
    status: JamStatus;
    startDate: Date | null;
    endDate: Date | null;
    submissionUrl: string | null;
    registrationUrl?: string;
    registrationLabel?: string;
    registrationOpenDate?: Date | null;
    registrationCloseDate?: Date | null;
    platform?: string;
    heroGradient?: string;
    heroImage?: string;
    accentColor?: string;
    accentTextColor?: string;
    logo?: string;
    objectives: JamObjective[];
    prizes?: JamPrize[];
    isCharity?: boolean;
    donationUrl?: string;
    donationGoal?: string | number;
    phases: JamPhase[];
    faqs: JamFAQ[];
    sponsors: JamSponsor[];
    /**
     * UID de la sede/organización en la hoja `JamSettings` del spreadsheet de
     * jams. Los juegos de la sección "Juegos de esta edición" se resuelven
     * cruzando este UID con la edición (año) de la jam.
     */
    jamUid?: string;
    /** Título personalizado de la sección de juegos de la edición */
    gamesTitle?: string;
    /** Subtítulo personalizado de la sección de juegos de la edición */
    gamesSubtitle?: string;
    stats?: {
        participants?: number;
        submissions?: number;
        countries?: number;
    };
    /**
     * Lista ordenada de identificadores de sección para renderizar en la página.
     * Si no se especifica, se utiliza el orden estándar inteligente.
     */
    layout?: JamSectionType[];
    /** Secciones de contenido personalizado adicionales o directivas libres */
    customSections?: Record<string, JamCustomSection>;
    /** Modalidad para SEO y Schema.org Event (online, offline, hybrid) */
    attendanceMode?: 'online' | 'offline' | 'hybrid';
    /** Información de sede física para eventos presenciales o híbridos */
    locationVenue?: string;
    locationAddress?: string;
    locationCity?: string;
    locationState?: string;
    locationCountry?: string;
    /** URL del espacio virtual si es online/híbrido (Discord, stream, etc.) */
    onlineUrl?: string;
    /** Nombre formal de los organizadores */
    organizerName?: string;
    /** Campos opcionales del backend SpacetimeDB (retrocompatibles) */
    id?: string;
    idBigInt?: bigint;
    slugEditionKey?: string;
    ownerId?: string;
    publicationStatus?: JamPublicationStatus;
    isPublished?: boolean;
    isFeatured?: boolean;
    sortPriority?: number;
    changeSummary?: string;
    reviewNotes?: string;
    publishedAtMs?: number;
    updatedAtMs?: number;
    sections?: JamSectionBlock[];
    hasFullContent?: boolean;
}
