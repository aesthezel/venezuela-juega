import type { JamPublicationStatus } from '../../types';

export const JAM_INPUT_CLASS =
    'w-full min-h-[44px] px-3.5 rounded-vj-sm bg-vj-bg-deep border border-vj-border text-sm text-vj-text placeholder:text-vj-muted transition-colors focus:border-vj-cyan hover:border-vj-text-soft/45 disabled:opacity-55 disabled:cursor-not-allowed';

export const JAM_INPUT_COMPACT_CLASS =
    'w-full min-h-[40px] px-3 rounded-vj-sm bg-vj-bg-deep border border-vj-border text-xs text-vj-text placeholder:text-vj-muted transition-colors focus:border-vj-cyan hover:border-vj-text-soft/45 disabled:opacity-55 disabled:cursor-not-allowed';

export const JAM_SELECT_CLASS =
    'w-full min-h-[44px] px-3.5 rounded-vj-sm bg-vj-bg-deep border border-vj-border text-sm text-vj-text transition-colors focus:border-vj-cyan hover:border-vj-text-soft/45 disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer';

export const JAM_TEXTAREA_CLASS =
    'w-full p-3.5 rounded-vj-sm bg-vj-bg-deep border border-vj-border text-sm text-vj-text placeholder:text-vj-muted leading-relaxed resize-y transition-colors focus:border-vj-cyan hover:border-vj-text-soft/45 disabled:opacity-55 disabled:cursor-not-allowed';

export const JAM_LABEL_CLASS = 'block text-xs font-bold text-vj-text-soft tracking-[0.01em]';

export const JAM_HINT_CLASS = 'text-xs text-vj-muted leading-snug';

export const JAM_CARD_CLASS = 'rounded-vj border border-vj-border bg-vj-surface p-5 sm:p-6 space-y-4';

export const PUBLICATION_STATUS_META: Record<
    JamPublicationStatus,
    { label: string; badgeClass: string; description: string }
> = {
    draft: {
        label: 'Borrador',
        badgeClass: 'bg-vj-surface-2 border-vj-border text-vj-text-soft',
        description: 'Solo visible para ti y tu equipo hasta enviarlo a moderación.',
    },
    pending_review: {
        label: 'En revisión',
        badgeClass: 'bg-vj-yellow/15 border-vj-yellow/45 text-vj-yellow',
        description: 'Esperando revisión del equipo moderador de Venezuela Juega.',
    },
    published: {
        label: 'Publicada',
        badgeClass: 'bg-vj-lime/15 border-vj-lime/45 text-vj-lime',
        description: 'Aprobada y visible públicamente en el sitio web.',
    },
    rejected: {
        label: 'Rechazada',
        badgeClass: 'bg-vj-red/15 border-vj-red/45 text-vj-red',
        description: 'Revisa las observaciones de moderación, corrige y reenvía.',
    },
    archived: {
        label: 'Archivada',
        badgeClass: 'bg-vj-surface-2 border-vj-border text-vj-muted',
        description: 'Oculta del listado público por moderación.',
    },
};

export const EVENT_STATUS_LABELS: Record<string, string> = {
    upcoming: 'Próximamente',
    open: 'Inscripciones abiertas',
    active: 'En curso',
    voting: 'En votación',
    ended: 'Finalizada',
};
