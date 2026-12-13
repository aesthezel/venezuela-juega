import type { ComponentType } from 'preact';
import { useState } from 'preact/hooks';
import { route } from 'preact-router';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faArrowUpRightFromSquare,
    faBoxOpen,
    faCheck,
    faCopy,
    faEye,
    faEyeSlash,
    faGift,
} from '@fortawesome/free-solid-svg-icons';
import {
    getLootPlatformMeta,
    normalizeCardColor,
    resolveRedeemUrl,
    type LootClaimItem,
} from '../types';

interface ProfileLootRewardsSectionProps {
    claims: readonly LootClaimItem[];
    onMarkOpened?: (claimId: bigint) => void;
}

type LootBoxModalComponent = ComponentType<{
    claim: LootClaimItem;
    teaserLabel?: string;
    initialStage?: 'mystery' | 'key_revealed';
    onClose: () => void;
    onMarkOpened?: (claimId: bigint) => void;
}>;

function maskSerial(serial: string): string {
    const trimmed = serial.trim();
    if (trimmed.length <= 4) return '••••';
    return `••••-••••-${trimmed.slice(-4)}`;
}

function formatClaimedDate(ms: number): string {
    if (!ms) return '';
    try {
        return new Date(ms).toLocaleDateString('es-VE', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
        });
    } catch {
        return '';
    }
}

export const ProfileLootRewardsSection = ({
    claims,
    onMarkOpened,
}: ProfileLootRewardsSectionProps) => {
    const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
    const [copiedId, setCopiedId] = useState<string | null>(null);
    const [ModalComponent, setModalComponent] = useState<LootBoxModalComponent | null>(null);
    const [selectedClaim, setSelectedClaim] = useState<LootClaimItem | null>(null);

    const toggleReveal = (claim: LootClaimItem) => {
        const nextRevealed = !revealedIds[claim.id];
        setRevealedIds((prev) => ({ ...prev, [claim.id]: nextRevealed }));
        if (nextRevealed && claim.openedAtMs === 0) {
            onMarkOpened?.(claim.idBigInt);
        }
    };

    const handleCopy = async (claim: LootClaimItem) => {
        try {
            if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(claim.serialKey);
            }
            setCopiedId(claim.id);
            if (claim.openedAtMs === 0) {
                onMarkOpened?.(claim.idBigInt);
            }
            setTimeout(() => setCopiedId((prev) => (prev === claim.id ? null : prev)), 2200);
        } catch {
            /* ignore clipboard restrictions */
        }
    };

    const handleOpen3D = async (claim: LootClaimItem) => {
        setSelectedClaim(claim);
        if (!ModalComponent) {
            const mod = await import('./LootBoxModal');
            setModalComponent(() => mod.LootBoxModal);
        }
    };

    return (
        <>
            <section className="rounded-vj border border-surface-700 bg-base-200 p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-base font-black text-white flex items-center gap-2">
                        <FontAwesomeIcon icon={faGift} className="text-vj-yellow" aria-hidden="true" />
                        <span>Mis Premios y Keys ({claims.length})</span>
                    </h2>
                    <span className="text-xs text-vj-muted">
                        Cajas misteriosas desbloqueadas en sorteos y fichas del catálogo
                    </span>
                </div>

                {claims.length === 0 ? (
                    <div className="py-12 text-center space-y-3">
                        <p className="text-sm text-vj-text-soft">
                            Todavía no has reclamado ninguna caja misteriosa.
                        </p>
                        <button
                            type="button"
                            onClick={() => route('/games')}
                            className="min-h-11 px-5 rounded-vj-sm bg-vj-yellow text-vj-ink text-xs font-black uppercase tracking-wider cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vj-cyan"
                        >
                            Explorar juegos
                        </button>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {claims.map((claim) => {
                            const accent = normalizeCardColor(claim.cardColor);
                            const platformMeta = getLootPlatformMeta(claim.redeemPlatform);
                            const redeemUrl = resolveRedeemUrl(claim);
                            const isRevealed = Boolean(revealedIds[claim.id]);

                            return (
                                <article
                                    key={claim.id}
                                    className="rounded-vj border bg-vj-surface-2 overflow-hidden shadow-lg flex flex-col"
                                    style={{
                                        '--loot-accent': accent,
                                        borderColor: accent,
                                    } as Record<string, string>}
                                >
                                    <div
                                        className="h-1.5 w-full"
                                        style={{ backgroundColor: accent }}
                                    />
                                    <div className="p-4 flex-1 flex flex-col gap-3">
                                        <div className="flex items-start gap-3">
                                            {claim.prizeImageUrl ? (
                                                <img
                                                    src={claim.prizeImageUrl}
                                                    alt={claim.prizeTitle}
                                                    className="w-16 h-20 rounded-vj-sm object-cover border border-vj-border flex-shrink-0"
                                                />
                                            ) : (
                                                <div
                                                    className="w-16 h-20 rounded-vj-sm border border-vj-border flex items-center justify-center flex-shrink-0"
                                                    style={{
                                                        backgroundColor:
                                                            'color-mix(in srgb, var(--loot-accent) 18%, transparent)',
                                                    }}
                                                >
                                                    <FontAwesomeIcon
                                                        icon={faGift}
                                                        className="text-xl text-vj-yellow"
                                                        aria-hidden="true"
                                                    />
                                                </div>
                                            )}

                                            <div className="min-w-0 flex-1 space-y-1">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span
                                                        className="px-2 py-0.5 rounded-vj-sm text-xs font-black uppercase text-vj-ink inline-flex items-center gap-1"
                                                        style={{ backgroundColor: accent }}
                                                    >
                                                        <FontAwesomeIcon
                                                            icon={platformMeta.icon}
                                                            aria-hidden="true"
                                                        />
                                                        <span>{platformMeta.label}</span>
                                                    </span>
                                                    {claim.claimedAtMs > 0 && (
                                                        <span className="text-xs text-vj-muted">
                                                            {formatClaimedDate(claim.claimedAtMs)}
                                                        </span>
                                                    )}
                                                </div>
                                                <h3 className="text-base font-black text-vj-text truncate">
                                                    {claim.prizeTitle}
                                                </h3>
                                                <p className="text-xs text-vj-text-soft line-clamp-2">
                                                    {claim.claimMessage}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-2 rounded-vj-sm bg-vj-bg-deep border border-vj-border px-3 py-2">
                                            <code className="flex-1 font-mono text-xs font-bold text-vj-text truncate">
                                                {isRevealed ? claim.serialKey : maskSerial(claim.serialKey)}
                                            </code>
                                            <button
                                                type="button"
                                                onClick={() => toggleReveal(claim)}
                                                aria-label={isRevealed ? 'Ocultar key' : 'Mostrar key'}
                                                className="min-w-9 min-h-9 px-2 rounded-vj-sm text-vj-text-soft hover:text-vj-text cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vj-cyan"
                                            >
                                                <FontAwesomeIcon
                                                    icon={isRevealed ? faEyeSlash : faEye}
                                                    aria-hidden="true"
                                                />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleCopy(claim)}
                                                aria-label={`Copiar key de ${claim.prizeTitle}`}
                                                className="min-h-9 px-3 rounded-vj-sm font-bold text-xs text-vj-ink inline-flex items-center gap-1.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vj-cyan"
                                                style={{ backgroundColor: accent }}
                                            >
                                                <FontAwesomeIcon
                                                    icon={copiedId === claim.id ? faCheck : faCopy}
                                                    aria-hidden="true"
                                                />
                                                <span>{copiedId === claim.id ? 'Copiada' : 'Copiar'}</span>
                                            </button>
                                        </div>

                                        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-1">
                                            <button
                                                type="button"
                                                onClick={() => handleOpen3D(claim)}
                                                className="min-h-11 px-3.5 rounded-vj-sm border border-vj-border hover:border-vj-cyan bg-vj-surface text-xs font-bold text-vj-text inline-flex items-center gap-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vj-cyan"
                                            >
                                                <FontAwesomeIcon icon={faBoxOpen} aria-hidden="true" />
                                                <span>Abrir en 3D</span>
                                            </button>

                                            {redeemUrl && (
                                                <a
                                                    href={redeemUrl}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="min-h-11 px-3.5 rounded-vj-sm text-xs font-bold text-vj-cyan hover:underline inline-flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vj-cyan"
                                                >
                                                    <span>{platformMeta.redeemCtaLabel}</span>
                                                    <FontAwesomeIcon
                                                        icon={faArrowUpRightFromSquare}
                                                        aria-hidden="true"
                                                    />
                                                </a>
                                            )}
                                        </div>
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                )}
            </section>

            {selectedClaim && ModalComponent && (
                <ModalComponent
                    claim={selectedClaim}
                    initialStage={selectedClaim.openedAtMs > 0 ? 'key_revealed' : 'mystery'}
                    onClose={() => setSelectedClaim(null)}
                    onMarkOpened={onMarkOpened}
                />
            )}
        </>
    );
};
