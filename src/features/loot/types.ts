import {
    faGamepad,
    faGift,
    faGlobe,
    type IconDefinition,
} from '@fortawesome/free-solid-svg-icons';
import {
    faItchIo,
    faPlaystation,
    faSteam,
    faXbox,
} from '@fortawesome/free-brands-svg-icons';

export type LootRedeemPlatform =
    | 'steam'
    | 'epic'
    | 'gog'
    | 'itch'
    | 'playstation'
    | 'xbox'
    | 'nintendo'
    | 'other';

export type LootDropStatus = 'active' | 'claimed' | 'disabled' | 'expired';

export type LootUnboxingStage =
    | 'mystery'
    | 'revealing'
    | 'cover_revealed'
    | 'case_opening'
    | 'disc_ready'
    | 'key_revealed';

export interface LootDropSlotItem {
    dropId: string;
    dropIdBigInt: bigint;
    hostGameSlug: string;
    status: LootDropStatus;
    expiresAtMs: number;
    teaserLabel: string;
    clicksRequired: number;
    updatedAtMs: number;
}

export interface LootClaimItem {
    id: string;
    idBigInt: bigint;
    dropId: string;
    hostGameSlug: string;
    hostGameTitle: string;
    claimerId: string;
    claimerName: string;
    prizeTitle: string;
    prizeImageUrl: string;
    prizeLogoUrl: string;
    serialKey: string;
    redeemPlatform: LootRedeemPlatform;
    redeemUrl: string;
    claimMessage: string;
    cardColor: string;
    clicksRequired: number;
    expiresAtMs: number;
    claimedAtMs: number;
    openedAtMs: number;
}

export interface LootPlatformMeta {
    label: string;
    icon: IconDefinition;
    defaultRedeemUrl: string;
    redeemCtaLabel: string;
}

export const LOOT_PLATFORM_META: Record<LootRedeemPlatform, LootPlatformMeta> = {
    steam: {
        label: 'Steam',
        icon: faSteam,
        defaultRedeemUrl: 'https://store.steampowered.com/account/registerkey',
        redeemCtaLabel: 'Canjear en Steam',
    },
    epic: {
        label: 'Epic Games',
        icon: faGamepad,
        defaultRedeemUrl: 'https://store.epicgames.com/redeem',
        redeemCtaLabel: 'Canjear en Epic Games',
    },
    gog: {
        label: 'GOG',
        icon: faGamepad,
        defaultRedeemUrl: 'https://www.gog.com/redeem',
        redeemCtaLabel: 'Canjear en GOG',
    },
    itch: {
        label: 'Itch.io',
        icon: faItchIo,
        defaultRedeemUrl: 'https://itch.io',
        redeemCtaLabel: 'Ir a Itch.io',
    },
    playstation: {
        label: 'PlayStation',
        icon: faPlaystation,
        defaultRedeemUrl: 'https://store.playstation.com',
        redeemCtaLabel: 'Canjear en PlayStation',
    },
    xbox: {
        label: 'Xbox',
        icon: faXbox,
        defaultRedeemUrl: 'https://redeem.microsoft.com',
        redeemCtaLabel: 'Canjear en Xbox',
    },
    nintendo: {
        label: 'Nintendo eShop',
        icon: faGamepad,
        defaultRedeemUrl: 'https://ec.nintendo.com/redeem',
        redeemCtaLabel: 'Canjear en Nintendo',
    },
    other: {
        label: 'Plataforma digital',
        icon: faGift,
        defaultRedeemUrl: '',
        redeemCtaLabel: 'Abrir plataforma de canje',
    },
};

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function normalizeLootPlatform(raw: unknown): LootRedeemPlatform {
    const val = String(raw ?? 'steam').trim().toLowerCase();
    if (
        val === 'steam' ||
        val === 'epic' ||
        val === 'gog' ||
        val === 'itch' ||
        val === 'playstation' ||
        val === 'xbox' ||
        val === 'nintendo' ||
        val === 'other'
    ) {
        return val;
    }
    return 'other';
}

export function normalizeCardColor(raw: unknown): string {
    const candidate = String(raw ?? '').trim();
    if (HEX_COLOR_RE.test(candidate)) {
        return candidate.toUpperCase();
    }
    return '#FFD02B';
}

export function getLootPlatformMeta(platform: LootRedeemPlatform): LootPlatformMeta {
    return LOOT_PLATFORM_META[platform] ?? {
        label: 'Plataforma digital',
        icon: faGlobe,
        defaultRedeemUrl: '',
        redeemCtaLabel: 'Canjear key',
    };
}

export function resolveRedeemUrl(claim: Pick<LootClaimItem, 'redeemPlatform' | 'redeemUrl'>): string {
    const direct = claim.redeemUrl.trim();
    if (direct && /^https?:\/\//i.test(direct)) return direct;
    return getLootPlatformMeta(claim.redeemPlatform).defaultRedeemUrl;
}

export function microsToMs(val: unknown): number {
    if (typeof val === 'bigint') return Number(val / 1000n);
    if (typeof val === 'number') return Math.floor(val / 1000);
    return 0;
}
