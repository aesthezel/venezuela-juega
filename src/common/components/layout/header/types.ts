import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import type { Game } from '@/types';
import type { SectionStatus } from '@/spacetimedb/useSiteConfig';

export type HeaderMenuId = 'games' | 'community' | null;

export type MegaMenuTabId =
    | 'catalog'
    | 'jams'
    | 'calendar'
    | 'highlights'
    | 'demos'
    | `genre:${string}`;

export interface CatalogFilterPreset {
    category: 'genre' | 'status' | 'highlighted';
    value: string;
}

export interface SectionNavMeta {
    path: string;
    label: string;
    description: string;
    status: SectionStatus;
    maintenance: boolean;
    badge?: string | number | null;
}

export interface CommunityMenuItem extends SectionNavMeta {
    icon: IconDefinition;
    iconColorClass: string;
    iconBgClass: string;
}

export interface CalendarShowcaseEntry {
    game: Game;
    date: Date;
    isUpcoming: boolean;
}
