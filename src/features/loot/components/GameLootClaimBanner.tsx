import type { ComponentType } from 'preact';
import { useState } from 'preact/hooks';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faBoxOpen,
    faClock,
    faGift,
    faKey,
    faSpinner,
    faTriangleExclamation,
} from '@fortawesome/free-solid-svg-icons';
import { useSpacetimeDB } from '@/spacetimedb/connection';
import { SITE_FEATURE_FLAGS, useSiteConfig } from '@/spacetimedb/useSiteConfig';
import { useGameLootDrop } from '../hooks/useGameLootDrop';
import { normalizeCardColor, type LootClaimItem } from '../types';

interface GameLootClaimBannerProps {
    gameSlug: string;
}

type LootBoxModalComponent = ComponentType<{
    claim: LootClaimItem;
    teaserLabel?: string;
    initialStage?: 'mystery' | 'key_revealed';
    onClose: () => void;
    onMarkOpened?: (claimId: bigint) => void;
}>;

function formatShortExpiry(expiresAtMs: number): string {
    if (!expiresAtMs || expiresAtMs <= 0) return '';
    const diffMs = expiresAtMs - Date.now();
    if (diffMs <= 0) return 'Expirando…';
    const totalMinutes = Math.floor(diffMs / 60_000);
    if (totalMinutes < 60) return `Expira en ${Math.max(1, totalMinutes)} min`;
    const hours = Math.floor(totalMinutes / 60);
    if (hours < 24) return `Expira en ${hours} h`;
    const days = Math.floor(hours / 24);
    return `Expira en ${days} d`;
}

export const GameLootClaimBanner = ({ gameSlug }: GameLootClaimBannerProps) => {
    const { isAuthenticated, myPermissions } = useSpacetimeDB();
    const { isFeatureEnabled } = useSiteConfig();
    const lootEnabled = isFeatureEnabled(SITE_FEATURE_FLAGS.LOOT_KEYS, true);
    const canClaimLoot =
        isAuthenticated &&
        (myPermissions ? myPermissions.has('loot_claim_drops') : true);

    const {
        activeSlot,
        myClaimForGame,
        claiming,
        claimError,
        claimDrop,
        markClaimOpened,
    } = useGameLootDrop(gameSlug, lootEnabled && canClaimLoot);

    const [ModalComponent, setModalComponent] = useState<LootBoxModalComponent | null>(null);
    const [activeModalClaim, setActiveModalClaim] = useState<LootClaimItem | null>(null);
    const [initialModalStage, setInitialModalStage] = useState<'mystery' | 'key_revealed'>('mystery');
    const [loadingModal, setLoadingModal] = useState(false);

    if (!isAuthenticated || !lootEnabled) {
        return null;
    }

    if ((!activeSlot || !canClaimLoot) && !myClaimForGame && !claimError) {
        return null;
    }

    const openLootModal = async (
        claim: LootClaimItem,
        stage: 'mystery' | 'key_revealed'
    ) => {
        setInitialModalStage(stage);
        setActiveModalClaim(claim);
        if (!ModalComponent) {
            setLoadingModal(true);
            try {
                const mod = await import('./LootBoxModal');
                setModalComponent(() => mod.LootBoxModal);
            } finally {
                setLoadingModal(false);
            }
        }
    };

    const handleClaimClick = async () => {
        const claimed = await claimDrop();
        if (claimed) {
            await openLootModal(claimed, 'mystery');
        }
    };

    const handleReopenClick = async () => {
        if (!myClaimForGame) return;
        const stage = myClaimForGame.openedAtMs > 0 ? 'key_revealed' : 'mystery';
        await openLootModal(myClaimForGame, stage);
    };

    const accentColor = myClaimForGame
        ? normalizeCardColor(myClaimForGame.cardColor)
        : '#FFD02B';

    return (
        <>
            <div
                className="mb-8 rounded-vj border bg-vj-surface-2/90 p-4 shadow-xl space-y-3"
                style={{
                    '--loot-accent': accentColor,
                    borderColor: accentColor,
                } as Record<string, string>}
            >
                {myClaimForGame ? (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                            <div className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-wider text-vj-yellow">
                                <FontAwesomeIcon icon={faKey} aria-hidden="true" />
                                <span>¡Premio Reclamado en este juego!</span>
                            </div>
                            <div className="text-sm font-bold text-vj-text truncate">
                                {myClaimForGame.prizeTitle}
                            </div>
                        </div>

                        <button
                            type="button"
                            disabled={loadingModal}
                            onClick={handleReopenClick}
                            className="min-h-11 px-5 rounded-vj-sm font-black text-xs uppercase tracking-wider text-vj-ink inline-flex items-center justify-center gap-2 transition-transform active:scale-95 cursor-pointer flex-shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vj-cyan"
                            style={{ backgroundColor: accentColor }}
                        >
                            <FontAwesomeIcon
                                icon={loadingModal ? faSpinner : faBoxOpen}
                                spin={loadingModal}
                                aria-hidden="true"
                            />
                            <span>
                                {myClaimForGame.openedAtMs > 0
                                    ? 'Ver mi KEY / Caja 3D'
                                    : 'Abrir mi Caja 3D'}
                            </span>
                        </button>
                    </div>
                ) : activeSlot && canClaimLoot ? (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                            <div className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-wider text-vj-yellow">
                                <FontAwesomeIcon icon={faGift} aria-hidden="true" />
                                <span>¡Encontraste una {activeSlot.teaserLabel}!</span>
                            </div>
                            <p className="text-xs text-vj-text-soft leading-relaxed">
                                Hay una copia virtual de un videojuego escondida aquí. Reclámala antes de que alguien más se la lleve.
                            </p>
                            {activeSlot.expiresAtMs > 0 && (
                                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-vj-cyan">
                                    <FontAwesomeIcon icon={faClock} aria-hidden="true" />
                                    <span>{formatShortExpiry(activeSlot.expiresAtMs)}</span>
                                </div>
                            )}
                        </div>

                        <button
                            type="button"
                            disabled={claiming || loadingModal}
                            onClick={handleClaimClick}
                            className="min-h-11 px-5 rounded-vj-sm bg-vj-yellow hover:bg-vj-yellow/90 text-vj-ink font-black text-xs uppercase tracking-wider inline-flex items-center justify-center gap-2 shadow-lg transition-transform active:scale-95 cursor-pointer disabled:opacity-60 flex-shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vj-cyan"
                        >
                            <FontAwesomeIcon
                                icon={claiming || loadingModal ? faSpinner : faGift}
                                spin={claiming || loadingModal}
                                aria-hidden="true"
                            />
                            <span>
                                {claiming ? 'Reclamando…' : 'Reclamar Juego Misterioso'}
                            </span>
                        </button>
                    </div>
                ) : null}

                {claimError && (
                    <div
                        role="alert"
                        className="flex items-center gap-2.5 rounded-vj-sm border border-vj-red/50 bg-vj-red/10 px-3 py-2 text-xs font-semibold text-vj-red"
                    >
                        <FontAwesomeIcon icon={faTriangleExclamation} aria-hidden="true" />
                        <span>{claimError}</span>
                    </div>
                )}
            </div>

            {activeModalClaim && ModalComponent && (
                <ModalComponent
                    claim={activeModalClaim}
                    teaserLabel={activeSlot?.teaserLabel || 'Carcasa Misteriosa'}
                    initialStage={initialModalStage}
                    onClose={() => setActiveModalClaim(null)}
                    onMarkOpened={markClaimOpened}
                />
            )}
        </>
    );
};
