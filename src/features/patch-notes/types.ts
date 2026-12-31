export type PatchNoteCategory = 'major' | 'feature' | 'improvement' | 'fix' | 'announcement';

export interface PatchNoteItem {
    id: string;
    idBigInt: bigint;
    slug: string;
    version: string;
    title: string;
    summary: string;
    category: PatchNoteCategory;
    coverImage: string;
    contentMd: string;
    hasFullContent: boolean;
    isPinned: boolean;
    publishedAtMs: number;
    updatedAtMs: number;
}

export interface PatchCategoryMeta {
    label: string;
    shortLabel: string;
    badgeClass: string;
    accentColor: string;
}

export const PATCH_CATEGORY_META: Record<PatchNoteCategory, PatchCategoryMeta> = {
    major: {
        label: 'Actualización Mayor',
        shortLabel: 'Mayor',
        badgeClass: 'bg-brand-gold/20 text-brand-gold border-brand-gold/40',
        accentColor: '#f2b63d',
    },
    feature: {
        label: 'Nueva Función',
        shortLabel: 'Función',
        badgeClass: 'bg-accent-teal/20 text-accent-teal border-accent-teal/40',
        accentColor: '#06b6d4',
    },
    improvement: {
        label: 'Mejora',
        shortLabel: 'Mejora',
        badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
        accentColor: '#10b981',
    },
    fix: {
        label: 'Corrección',
        shortLabel: 'Fix',
        badgeClass: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
        accentColor: '#f43f5e',
    },
    announcement: {
        label: 'Anuncio',
        shortLabel: 'Anuncio',
        badgeClass: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40',
        accentColor: '#818cf8',
    },
};

export function getPatchCategoryMeta(category: string): PatchCategoryMeta {
    return PATCH_CATEGORY_META[category as PatchNoteCategory] ?? PATCH_CATEGORY_META.feature;
}
