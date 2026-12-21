export const DEVELOPER_PERMISSIONS = {
    EDIT_ASSIGNED_GAMES: 'developer_edit_assigned_games',
    MANAGE_AUTHORSHIP: 'developer_manage_authorship',
} as const;

export type DeveloperSheetKind = 'main' | 'jams';
export type DeveloperRoleInGame = 'owner' | 'collaborator';
export type DeveloperClaimStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';
export type DeveloperEditStatus = 'pending_review' | 'approved_cached' | 'rejected' | 'cancelled';
export type DeveloperStudioKind = 'studio' | 'indie' | 'team' | 'collective';
export type DeveloperStudioMemberRole = 'owner' | 'member';
export type DeveloperStudioCreditRole = 'developer' | 'co_developer' | 'publisher';

export interface DeveloperStudioSocialLink {
    platform: string;
    url: string;
}

export interface DeveloperStudioItem {
    uid: string;
    handle: string;
    name: string;
    normalizedName: string;
    studioKind: DeveloperStudioKind;
    bio: string;
    logoUrl: string;
    bannerUrl: string;
    websiteUrl: string;
    country: string;
    socials: DeveloperStudioSocialLink[];
    isVerified: boolean;
    createdAtMs: number;
    updatedAtMs: number;
}

export interface DeveloperStudioGameItem {
    id: string;
    idBigInt: bigint;
    linkKey: string;
    studioUid: string;
    gameUid: string;
    sheetKind: DeveloperSheetKind;
    gameSlug: string;
    gameTitle: string;
    creditRole: DeveloperStudioCreditRole;
    updatedAtMs: number;
}

export interface DeveloperStudioMemberItem {
    id: string;
    idBigInt: bigint;
    membershipKey: string;
    studioUid: string;
    userId: string;
    memberRole: DeveloperStudioMemberRole;
    isActive: boolean;
    notes: string;
    createdAtMs: number;
    updatedAtMs: number;
}

export interface DeveloperGameAccess {
    source: 'assignment' | 'studio';
    roleLabel: string;
    studioName?: string;
    studioHandle?: string;
    studioUid?: string;
}

export const STUDIO_KIND_LABELS: Record<DeveloperStudioKind, string> = {
    studio: 'Estudio',
    indie: 'Desarrollador Indie',
    team: 'Equipo',
    collective: 'Colectivo',
};

export interface DeveloperProofLink {
    label: string;
    url: string;
}

export interface DeveloperStoreUrls {
    steam: string;
    gog: string;
    itch: string;
    nintendo: string;
    playstation: string;
    microsoft: string;
    playStore: string;
    appStore: string;
    meta: string;
    external: string;
}

export interface DeveloperCatalogRecord {
    title: string;
    platforms: string;
    genres: string;
    developers: string;
    publishers: string;
    releaseDate: string;
    lastUpdateDate: string;
    status: string;
    storesLabel: string;
    links: string;
    presskit: string;
    pitch: string;
    funding: string;
    engine: string;
    origin: string;
    languages: string;
    featured: boolean;
    featuredReason: string;
    steamAppId: string;
    googleAppId: string;
    directLink: string;
    storeUrls: DeveloperStoreUrls;
    heroUrl: string;
    coverUrl: string;
    miniImageUrl: string;
    trailerUrl: string;
    screenshots: string;
    description: string;
    uid: string;
    logoUrl?: string;
    backgroundUrl?: string;
    libraryHeaderUrl?: string;
    hero2xUrl?: string;
    cover2xUrl?: string;
    clientIconUrl?: string;
    communityIconUrl?: string;
    jamOrgUid?: string;
    jamEdition?: string;
}

export interface DeveloperAssignmentItem {
    id: string;
    idBigInt: bigint;
    assignmentKey: string;
    userId: string;
    gameUid: string;
    sheetKind: DeveloperSheetKind;
    gameSlug: string;
    gameTitle: string;
    roleInGame: DeveloperRoleInGame;
    isActive: boolean;
    notes: string;
    createdAtMs: number;
    updatedAtMs: number;
}

export interface DeveloperClaimItem {
    id: string;
    idBigInt: bigint;
    requesterId: string;
    requesterName: string;
    requesterEmail: string;
    gameUid: string;
    sheetKind: DeveloperSheetKind;
    gameSlug: string;
    gameTitle: string;
    claimedStudioName: string;
    claimedStudioUid: string;
    linkedStudioUid: string;
    claimRole: DeveloperRoleInGame;
    proofLinks: DeveloperProofLink[];
    message: string;
    status: DeveloperClaimStatus;
    reviewNotes: string;
    assignedRoleGranted: boolean;
    createdAtMs: number;
    updatedAtMs: number;
}

export interface DeveloperEditRequestItem {
    id: string;
    idBigInt: bigint;
    developerId: string;
    developerName: string;
    catalogGameId: string;
    catalogGameIdBigInt: bigint;
    gameUid: string;
    sheetKind: DeveloperSheetKind;
    gameSlug: string;
    gameTitle: string;
    baseRecord: DeveloperCatalogRecord;
    proposedRecord: DeveloperCatalogRecord;
    changedFields: string[];
    changeSummary: string;
    status: DeveloperEditStatus;
    reviewNotes: string;
    createdAtMs: number;
    updatedAtMs: number;
}

export interface AssignedCatalogGameItem {
    id: string;
    idBigInt: bigint;
    sheetKind: DeveloperSheetKind;
    sheetUid: string;
    slug: string;
    title: string;
    syncState: string;
    workingRecord: DeveloperCatalogRecord;
    updatedAtMs: number;
}

export interface DeveloperDiffEntry {
    field: string;
    label: string;
    before: string;
    after: string;
}

export const CLAIM_STATUS_META: Record<
    DeveloperClaimStatus,
    { label: string; badgeClass: string }
> = {
    pending: {
        label: 'En revisión',
        badgeClass: 'border-vj-yellow/50 bg-vj-yellow/15 text-vj-yellow',
    },
    approved: {
        label: 'Aprobada',
        badgeClass: 'border-vj-lime/50 bg-vj-lime/15 text-vj-lime',
    },
    rejected: {
        label: 'Rechazada',
        badgeClass: 'border-vj-red/50 bg-vj-red/15 text-vj-red',
    },
    cancelled: {
        label: 'Cancelada',
        badgeClass: 'border-vj-border bg-vj-surface-2 text-vj-muted',
    },
};

export const EDIT_STATUS_META: Record<
    DeveloperEditStatus,
    { label: string; badgeClass: string }
> = {
    pending_review: {
        label: 'En revisión',
        badgeClass: 'border-vj-yellow/50 bg-vj-yellow/15 text-vj-yellow',
    },
    approved_cached: {
        label: 'Aprobado · En cola al Excel',
        badgeClass: 'border-vj-lime/50 bg-vj-lime/15 text-vj-lime',
    },
    rejected: {
        label: 'Rechazado',
        badgeClass: 'border-vj-red/50 bg-vj-red/15 text-vj-red',
    },
    cancelled: {
        label: 'Cancelado',
        badgeClass: 'border-vj-border bg-vj-surface-2 text-vj-muted',
    },
};

export function microsToMs(val: unknown): number {
    if (typeof val === 'bigint') return Number(val / 1000n);
    if (typeof val === 'number' && Number.isFinite(val)) return Math.floor(val / 1000);
    return 0;
}
