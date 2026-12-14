import type { ComponentType } from 'preact';
import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { route, type RoutableProps } from 'preact-router';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faArrowUpRightFromSquare,
    faBoxOpen,
    faCheck,
    faCircleCheck,
    faCopy,
    faGift,
    faKey,
    faRightToBracket,
    faSpinner,
    faTriangleExclamation,
} from '@fortawesome/free-solid-svg-icons';
import { useSpacetimeDB } from '@/spacetimedb/connection';
import { tables, type SubscriptionHandle } from '@/spacetimedb/module_bindings';
import {
    getLootPlatformMeta,
    normalizeCardColor,
    resolveRedeemUrl,
    type LootClaimItem,
} from '@/features/loot';
import { mapLootClaimRow } from '@/features/loot/hooks/useMyLootClaims';

interface MagicLootClaimPageProps extends RoutableProps {
    token?: string;
}

type LootBoxModalComponent = ComponentType<{
    claim: LootClaimItem;
    teaserLabel?: string;
    initialStage?: 'mystery' | 'key_revealed';
    onClose: () => void;
    onMarkOpened?: (claimId: bigint) => void;
}>;

const STORAGE_PREFIX = 'vj_magic_claim_drop_';

export const MagicLootClaimPage = ({ token = '' }: MagicLootClaimPageProps) => {
    const cleanToken = token.trim();
    const {
        connection,
        isConnected,
        isAuthenticated,
        isAuthConfigured,
        login,
    } = useSpacetimeDB();

    const [claims, setClaims] = useState<LootClaimItem[]>([]);
    const [claimedDropId, setClaimedDropId] = useState<string | null>(() => {
        if (typeof window === 'undefined' || !cleanToken) return null;
        try {
            return sessionStorage.getItem(`${STORAGE_PREFIX}${cleanToken}`);
        } catch {
            return null;
        }
    });
    const [claiming, setClaiming] = useState(false);
    const [claimError, setClaimError] = useState<string | null>(null);
    const [copied, setCopied] = useState(false);
    const [loginBusy, setLoginBusy] = useState(false);
    const [ModalComponent, setModalComponent] = useState<LootBoxModalComponent | null>(null);
    const [showModal, setShowModal] = useState(false);
    const [modalStage, setModalStage] = useState<'mystery' | 'key_revealed'>('mystery');

    const claimsRef = useRef<LootClaimItem[]>(claims);
    claimsRef.current = claims;

    // Subscribe to myLootClaims + myLootMedia (especially needed for guests who haven't logged in yet)
    useEffect(() => {
        if (!connection || !isConnected) return;

        const db = connection.db as unknown as {
            myLootClaims?: {
                iter(): Iterable<Record<string, unknown>>;
                onInsert(cb: () => void): void;
                onUpdate(cb: () => void): void;
                onDelete(cb: () => void): void;
                removeOnInsert(cb: () => void): void;
                removeOnUpdate(cb: () => void): void;
                removeOnDelete(cb: () => void): void;
            };
            myLootMedia?: {
                iter(): Iterable<Record<string, unknown>>;
                onInsert(cb: () => void): void;
                onUpdate(cb: () => void): void;
                onDelete(cb: () => void): void;
                removeOnInsert(cb: () => void): void;
                removeOnUpdate(cb: () => void): void;
                removeOnDelete(cb: () => void): void;
            };
        };
        if (!db?.myLootClaims) return;

        let disposed = false;
        let subHandle: SubscriptionHandle | null = null;

        const readAll = () => {
            if (disposed) return;
            const mediaByDropId = new Map<string, string>();
            if (db.myLootMedia) {
                for (const m of db.myLootMedia.iter()) {
                    const dropId = String(m.dropId ?? m.drop_id ?? '');
                    const logoUrl = String(m.prizeLogoUrl ?? m.prize_logo_url ?? '').trim();
                    if (dropId && logoUrl) mediaByDropId.set(dropId, logoUrl);
                }
            }
            const next: LootClaimItem[] = [];
            for (const row of db.myLootClaims!.iter()) {
                next.push(mapLootClaimRow(row, mediaByDropId));
            }
            next.sort((a, b) => b.claimedAtMs - a.claimedAtMs || Number(b.idBigInt - a.idBigInt));
            setClaims(next);
        };

        readAll();
        db.myLootClaims.onInsert(readAll);
        db.myLootClaims.onUpdate(readAll);
        db.myLootClaims.onDelete(readAll);
        db.myLootMedia?.onInsert(readAll);
        db.myLootMedia?.onUpdate(readAll);
        db.myLootMedia?.onDelete(readAll);

        if (!isAuthenticated) {
            try {
                subHandle = connection
                    .subscriptionBuilder()
                    .onApplied(readAll)
                    .subscribe([tables.myLootClaims, tables.myLootMedia]);
            } catch {
                /* ignore on transient disconnect */
            }
        }

        return () => {
            disposed = true;
            try {
                db.myLootClaims?.removeOnInsert(readAll);
                db.myLootClaims?.removeOnUpdate(readAll);
                db.myLootClaims?.removeOnDelete(readAll);
                db.myLootMedia?.removeOnInsert(readAll);
                db.myLootMedia?.removeOnUpdate(readAll);
                db.myLootMedia?.removeOnDelete(readAll);
            } catch {
                /* ignore cleanup */
            }
            if (subHandle && !subHandle.isEnded()) {
                try {
                    subHandle.unsubscribe();
                } catch {
                    /* ignore */
                }
            }
        };
    }, [connection, isConnected, isAuthenticated]);

    const activeClaim = useMemo(() => {
        if (!claimedDropId) return null;
        return claims.find((c) => c.dropId === claimedDropId) ?? null;
    }, [claims, claimedDropId]);

    const markClaimOpened = useCallback(
        async (claimId: bigint) => {
            if (!connection) return;
            try {
                await connection.reducers.markLootClaimOpened({ claimId });
            } catch {
                /* non-fatal */
            }
        },
        [connection]
    );

    const ensureModalLoaded = async () => {
        if (!ModalComponent) {
            const mod = await import('@/features/loot/components/LootBoxModal');
            setModalComponent(() => mod.LootBoxModal);
        }
    };

    const handleClaimMagicLink = async () => {
        if (!cleanToken) {
            setClaimError('El enlace mágico está incompleto.');
            return;
        }
        if (!connection || !isConnected) {
            setClaimError('Conectando con Venezuela Juega… intenta de nuevo en un segundo.');
            return;
        }

        setClaimError(null);
        setClaiming(true);
        const existingIdsBefore = new Set(claimsRef.current.map((c) => c.id));

        try {
            await connection.reducers.claimLootByMagicLink({ token: cleanToken });

            // Wait for my_loot_claims to deliver the claimed item
            const startedAt = Date.now();
            let resolved: LootClaimItem | null = null;
            while (Date.now() - startedAt < 4500) {
                const currentList = claimsRef.current;
                const brandNew = currentList.find((c) => !existingIdsBefore.has(c.id));
                if (brandNew) {
                    resolved = brandNew;
                    break;
                }
                if (claimedDropId) {
                    const prev = currentList.find((c) => c.dropId === claimedDropId);
                    if (prev) {
                        resolved = prev;
                        break;
                    }
                }
                if (currentList.length > 0 && Date.now() - startedAt > 700) {
                    resolved = currentList[0];
                    break;
                }
                await new Promise((r) => setTimeout(r, 70));
            }

            if (resolved) {
                setClaimedDropId(resolved.dropId);
                try {
                    sessionStorage.setItem(`${STORAGE_PREFIX}${cleanToken}`, resolved.dropId);
                } catch {
                    /* ignore storage limits */
                }
                setModalStage(resolved.openedAtMs > 0 ? 'key_revealed' : 'mystery');
                await ensureModalLoaded();
                setShowModal(true);
            } else {
                setClaimError('Tu premio fue reclamado, pero tardó en sincronizar. Recarga la página para verlo.');
            }
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            setClaimError(msg || 'No se pudo reclamar este enlace mágico.');
        } finally {
            setClaiming(false);
        }
    };

    const handleOpen3D = async () => {
        if (!activeClaim) return;
        setModalStage(activeClaim.openedAtMs > 0 ? 'key_revealed' : 'mystery');
        await ensureModalLoaded();
        setShowModal(true);
    };

    const handleCopyKey = async () => {
        if (!activeClaim) return;
        try {
            if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(activeClaim.serialKey);
            }
            setCopied(true);
            if (activeClaim.openedAtMs === 0) {
                markClaimOpened(activeClaim.idBigInt);
            }
            setTimeout(() => setCopied(false), 2400);
        } catch {
            /* ignore clipboard errors */
        }
    };

    const handleLoginToSave = async () => {
        if (loginBusy) return;
        setLoginBusy(true);
        try {
            await login();
        } finally {
            setLoginBusy(false);
        }
    };

    const accentColor = activeClaim ? normalizeCardColor(activeClaim.cardColor) : '#FFD02B';
    const platformMeta = activeClaim ? getLootPlatformMeta(activeClaim.redeemPlatform) : null;
    const redeemUrl = activeClaim ? resolveRedeemUrl(activeClaim) : '';

    return (
        <>
            <section className="mx-auto max-w-2xl px-4 py-10 sm:py-16">
                {!activeClaim ? (
                    <div className="rounded-vj border border-vj-border bg-vj-surface/95 shadow-2xl overflow-hidden">
                        <div className="h-1.5 w-full bg-vj-yellow" />
                        <div className="p-6 sm:p-8 flex flex-col sm:flex-row items-center gap-6">
                            <div className="w-40 sm:w-44 aspect-[2/3] rounded-vj overflow-hidden border-2 border-vj-yellow/70 shadow-xl flex-shrink-0 bg-vj-bg-deep">
                                <img
                                    src={`${import.meta.env.BASE_URL}images/loot-mystery-cover.webp`}
                                    alt="Carcasa misteriosa de Venezuela Juega"
                                    className="w-full h-full object-cover"
                                />
                            </div>

                            <div className="flex-1 text-center sm:text-left space-y-4">
                                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-vj-pill bg-vj-surface-2 border border-vj-border text-xs font-black uppercase tracking-wider text-vj-yellow">
                                    <FontAwesomeIcon icon={faGift} aria-hidden="true" />
                                    <span>Enlace Mágico de Premio</span>
                                </div>

                                <h1 className="text-2xl sm:text-3xl font-black text-vj-text tracking-tight">
                                    ¡Tienes una Caja Misteriosa esperándote!
                                </h1>

                                <p className="text-sm text-vj-text-soft leading-relaxed">
                                    Ábrela para descubrir tu videojuego en 3D y obtener tu código de canje.
                                    {!isAuthenticated
                                        ? ' No necesitas cuenta para reclamarla, y si inicias sesión después quedará guardada en tu perfil.'
                                        : ' Al abrirla quedará guardada automáticamente en tu cuenta.'}
                                </p>

                                {claimError && (
                                    <div
                                        role="alert"
                                        className="flex items-center gap-2.5 rounded-vj-sm border border-vj-red/50 bg-vj-red/10 px-3.5 py-2.5 text-xs font-semibold text-vj-red text-left"
                                    >
                                        <FontAwesomeIcon icon={faTriangleExclamation} aria-hidden="true" />
                                        <span>{claimError}</span>
                                    </div>
                                )}

                                <div className="pt-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                                    <button
                                        type="button"
                                        disabled={claiming || !isConnected}
                                        onClick={handleClaimMagicLink}
                                        className="min-h-12 px-6 rounded-vj-sm bg-vj-yellow hover:bg-vj-yellow/90 text-vj-ink font-black text-xs sm:text-sm uppercase tracking-wider inline-flex items-center justify-center gap-2 shadow-xl transition-transform active:scale-95 cursor-pointer disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vj-cyan"
                                    >
                                        <FontAwesomeIcon
                                            icon={claiming || !isConnected ? faSpinner : faBoxOpen}
                                            spin={claiming || !isConnected}
                                            aria-hidden="true"
                                        />
                                        <span>
                                            {!isConnected
                                                ? 'Conectando…'
                                                : claiming
                                                  ? 'Reclamando premio…'
                                                  : 'Reclamar y Abrir Caja 3D'}
                                        </span>
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                ) : (
                    <div
                        className="rounded-vj border-2 bg-vj-surface/95 shadow-2xl overflow-hidden"
                        style={{
                            '--loot-accent': accentColor,
                            borderColor: accentColor,
                        } as Record<string, string>}
                    >
                        <div className="h-2 w-full" style={{ backgroundColor: accentColor }} />
                        <div className="p-6 sm:p-8 space-y-6">
                            <div className="flex flex-col sm:flex-row gap-5 items-start">
                                {activeClaim.prizeImageUrl ? (
                                    <img
                                        src={activeClaim.prizeImageUrl}
                                        alt={activeClaim.prizeTitle}
                                        className="w-full sm:w-36 aspect-[2/3] object-cover rounded-vj border border-vj-border flex-shrink-0 shadow-lg"
                                    />
                                ) : (
                                    <div
                                        className="w-full sm:w-36 aspect-[2/3] rounded-vj border border-vj-border flex items-center justify-center flex-shrink-0"
                                        style={{
                                            backgroundColor:
                                                'color-mix(in srgb, var(--loot-accent) 18%, transparent)',
                                        }}
                                    >
                                        <FontAwesomeIcon
                                            icon={faKey}
                                            className="text-4xl text-vj-yellow"
                                            aria-hidden="true"
                                        />
                                    </div>
                                )}

                                <div className="flex-1 min-w-0 space-y-3">
                                    <div className="flex flex-wrap items-center gap-2">
                                        {platformMeta && (
                                            <span
                                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-vj-sm text-xs font-black uppercase tracking-wider text-vj-ink"
                                                style={{ backgroundColor: accentColor }}
                                            >
                                                <FontAwesomeIcon icon={platformMeta.icon} aria-hidden="true" />
                                                <span>{platformMeta.label}</span>
                                            </span>
                                        )}
                                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-vj-sm border border-vj-border bg-vj-surface-2 text-xs font-bold text-vj-lime">
                                            <FontAwesomeIcon icon={faCircleCheck} aria-hidden="true" />
                                            <span>Premio reclamado</span>
                                        </span>
                                    </div>

                                    <h1 className="text-2xl font-black text-vj-text leading-tight">
                                        {activeClaim.prizeTitle}
                                    </h1>

                                    <p className="text-sm text-vj-text-soft leading-relaxed">
                                        {activeClaim.claimMessage}
                                    </p>
                                </div>
                            </div>

                            {/* Serial Key Box */}
                            <div className="rounded-vj border border-vj-border bg-vj-surface-2 p-4 space-y-3">
                                <div className="text-xs font-bold uppercase tracking-wider text-vj-muted">
                                    Tu código de canje
                                </div>
                                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                                    <code
                                        data-testid="magic-loot-serial-key"
                                        className="flex-1 px-4 py-3 rounded-vj-sm bg-vj-bg-deep border border-vj-border font-mono text-base font-black text-vj-text tracking-wider select-all text-center sm:text-left break-all"
                                    >
                                        {activeClaim.serialKey}
                                    </code>
                                    <button
                                        type="button"
                                        onClick={handleCopyKey}
                                        className="min-h-11 px-5 rounded-vj-sm font-black text-xs uppercase tracking-wider text-vj-ink inline-flex items-center justify-center gap-2 transition-transform active:scale-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vj-cyan"
                                        style={{ backgroundColor: accentColor }}
                                    >
                                        <FontAwesomeIcon icon={copied ? faCheck : faCopy} aria-hidden="true" />
                                        <span>{copied ? '¡Código copiado!' : 'Copiar código'}</span>
                                    </button>
                                </div>
                            </div>

                            {/* Guest CTA to link key permanently to their account */}
                            {!isAuthenticated ? (
                                <div className="rounded-vj border border-vj-cyan/40 bg-vj-surface-2 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                    <div className="space-y-1">
                                        <h2 className="text-sm font-black text-vj-text">
                                            Guarda esta key en tu cuenta para siempre
                                        </h2>
                                        <p className="text-xs text-vj-text-soft leading-relaxed">
                                            Si inicias sesión ahora, este premio se vinculará automáticamente a tu perfil de Venezuela Juega para que puedas consultarlo cuando quieras.
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        disabled={!isAuthConfigured || loginBusy}
                                        onClick={handleLoginToSave}
                                        className="min-h-11 px-5 rounded-vj-sm bg-vj-cyan text-vj-ink font-black text-xs uppercase tracking-wider inline-flex items-center justify-center gap-2 flex-shrink-0 cursor-pointer disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vj-yellow"
                                    >
                                        <FontAwesomeIcon icon={faRightToBracket} aria-hidden="true" />
                                        <span>{loginBusy ? 'Redirigiendo…' : 'Iniciar sesión y guardar'}</span>
                                    </button>
                                </div>
                            ) : (
                                <div className="rounded-vj border border-vj-lime/35 bg-vj-surface-2 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                                    <span className="text-xs font-bold text-vj-lime inline-flex items-center gap-2">
                                        <FontAwesomeIcon icon={faCircleCheck} aria-hidden="true" />
                                        <span>Esta key ya está guardada en tu cuenta.</span>
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => route('/profile?tab=rewards')}
                                        className="min-h-9 px-3.5 rounded-vj-sm border border-vj-border hover:border-vj-cyan text-xs font-bold text-vj-text cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vj-cyan"
                                    >
                                        Ver todos mis premios
                                    </button>
                                </div>
                            )}

                            {/* Action Row */}
                            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                                <button
                                    type="button"
                                    onClick={handleOpen3D}
                                    className="min-h-11 px-4 rounded-vj-sm border border-vj-border hover:border-vj-cyan bg-vj-surface-2 text-xs font-bold uppercase tracking-wider text-vj-text inline-flex items-center gap-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vj-cyan"
                                >
                                    <FontAwesomeIcon icon={faBoxOpen} aria-hidden="true" />
                                    <span>Abrir caja en 3D</span>
                                </button>

                                {redeemUrl && platformMeta && (
                                    <a
                                        href={redeemUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="min-h-11 px-5 rounded-vj-sm bg-vj-yellow hover:bg-vj-yellow/90 text-vj-ink text-xs font-black uppercase tracking-wider inline-flex items-center gap-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vj-cyan"
                                    >
                                        <FontAwesomeIcon icon={platformMeta.icon} aria-hidden="true" />
                                        <span>{platformMeta.redeemCtaLabel}</span>
                                        <FontAwesomeIcon icon={faArrowUpRightFromSquare} aria-hidden="true" />
                                    </a>
                                )}
                            </div>
                        </div>
                    </div>
                )}
            </section>

            {showModal && activeClaim && ModalComponent && (
                <ModalComponent
                    claim={activeClaim}
                    teaserLabel="Caja Misteriosa"
                    initialStage={modalStage}
                    onClose={() => setShowModal(false)}
                    onMarkOpened={markClaimOpened}
                />
            )}
        </>
    );
};

export default MagicLootClaimPage;
