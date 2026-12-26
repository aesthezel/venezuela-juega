import type { Game } from '@/types';

export type Wrap2026SlideId =
    | 'intro'
    | 'totals'
    | 'jams'
    | 'timeline'
    | 'craft'
    | 'creators'
    | 'showcase'
    | 'finale';

export type Wrap2026AccentToken = 'yellow' | 'cyan' | 'blue' | 'red' | 'lime' | 'magenta';

export interface Wrap2026SlideMeta {
    id: Wrap2026SlideId;
    label: string;
    durationSec: number;
    accentToken: Wrap2026AccentToken;
}

export interface Wrap2026MonthPoint {
    month: number;
    shortLabel: string;
    fullLabel: string;
    catalog: number;
    jams: number;
    total: number;
    pctOfMax: number;
}

export interface Wrap2026RankedItem {
    label: string;
    count: number;
    pctOfMax: number;
}

export interface Wrap2026JamVenueStat {
    uid: string;
    venue: string;
    organization: string;
    city: string;
    count: number;
    pctOfMax: number;
}

export interface Wrap2026CreatorStat {
    name: string;
    slug: string;
    total: number;
    catalogCount: number;
    jamCount: number;
}

export interface Wrap2026HighlightGame {
    game: Game;
    key: string;
    title: string;
    slug: string;
    developer: string;
    status: string;
    coverSrc: string;
    isJam: boolean;
    likes: number;
    visits: number;
}

export interface Wrap2026JamMilestone {
    slug: string;
    name: string;
    shortName: string;
    city: string | null;
    attendanceMode: string | null;
    organizerName: string | null;
}

export interface Wrap2026PlatformMilestone {
    id: string;
    title: string;
    detail: string;
    accentToken: Wrap2026AccentToken;
}

export interface Wrap2026CommunityTelemetry {
    totalVisits: number;
    totalLikes: number;
    topGame: {
        title: string;
        slug: string;
        likes: number;
        visits: number;
    } | null;
}

export interface Wrap2026BackdropAsset {
    url: string;
    gameTitle: string;
    developer: string;
    kind: 'screenshot' | 'cover';
}

export interface Wrap2026Stats {
    year: number;
    prevYear: number;
    catalogCount: number;
    jamCount: number;
    totalCount: number;
    archiveTotalCount: number;
    releasedCount: number;
    inDevCount: number;
    demoCount: number;
    otherStatusCount: number;
    prevYearCatalog: number;
    prevYearJams: number;
    prevYearTotal: number;
    yoyGrowthPct: number | null;
    jamGrowthPct: number | null;
    monthlyActivity: Wrap2026MonthPoint[];
    peakMonth: Wrap2026MonthPoint | null;
    activeMonthsCount: number;
    jamVenues: Wrap2026JamVenueStat[];
    totalActiveVenues: number;
    featuredJamMilestones: Wrap2026JamMilestone[];
    topEngines: Wrap2026RankedItem[];
    topGenres: Wrap2026RankedItem[];
    topPlatforms: Wrap2026RankedItem[];
    topStores: Wrap2026RankedItem[];
    uniqueCreatorsCount: number;
    avgTeamSize: number;
    collaborativeGamesCount: number;
    topCreators: Wrap2026CreatorStat[];
    showcaseGames: Wrap2026HighlightGame[];
    coverMosaicUrls: string[];
    slideBackdrops: Record<Wrap2026SlideId, Wrap2026BackdropAsset | null>;
    communityTelemetry: Wrap2026CommunityTelemetry;
    platformMilestones: Wrap2026PlatformMilestone[];
}
