import { createPortal } from 'preact/compat';
import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { route } from 'preact-router';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faArrowUpRightFromSquare,
    faBoxOpen,
    faCheck,
    faCompactDisc,
    faCopy,
    faGift,
    faHandPointer,
    faRotateLeft,
    faVolumeHigh,
    faVolumeXmark,
    faXmark,
} from '@fortawesome/free-solid-svg-icons';
import {
    getLootPlatformMeta,
    normalizeCardColor,
    resolveRedeemUrl,
    type LootClaimItem,
    type LootUnboxingStage,
} from '../types';
import {
    playCaseOpen,
    playCrackHit,
    playDiscExtract,
    playRevealFanfare,
} from '../utils/lootAudio';
import type { GameCase3DScene } from './GameCase3DScene';

interface LootBoxModalProps {
    claim: LootClaimItem;
    teaserLabel?: string;
    initialStage?: 'mystery' | 'key_revealed';
    onClose: () => void;
    onMarkOpened?: (claimId: bigint) => void;
}

function canUseWebGL(): boolean {
    if (typeof window === 'undefined' || typeof document === 'undefined') return false;
    if (
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
        return false;
    }
    try {
        const probe = document.createElement('canvas');
        return Boolean(probe.getContext('webgl2') || probe.getContext('webgl'));
    } catch {
        return false;
    }
}

function formatExpirationLabel(expiresAtMs: number): string {
    if (!expiresAtMs || expiresAtMs <= 0) return '';
    try {
        return new Date(expiresAtMs).toLocaleString('es-VE', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
    } catch {
        return '';
    }
}

interface FallbackCaseProps {
    stage: LootUnboxingStage;
    clicks: number;
    clicksRequired: number;
    claim: LootClaimItem;
    teaserLabel: string;
    platformLabel: string;
    accentColor: string;
    onCaseClick: () => void;
    onDiscClick: () => void;
}

const FallbackGameCase2D = ({
    stage,
    clicks,
    clicksRequired,
    claim,
    teaserLabel,
    platformLabel,
    accentColor,
    onCaseClick,
    onDiscClick,
}: FallbackCaseProps) => {
    const progressPct = Math.round((clicks / Math.max(1, clicksRequired)) * 100);
    const isMystery = stage === 'mystery' || stage === 'revealing';
    const isOpen = stage === 'case_opening' || stage === 'disc_ready';

    return (
        <div
            className="relative flex items-center justify-center w-full h-full p-6 select-none"
            style={{ '--loot-accent': accentColor } as Record<string, string>}
        >
            {isMystery ? (
                <button
                    type="button"
                    onClick={onCaseClick}
                    aria-label={`Tocar carcasa misteriosa (${clicks} de ${clicksRequired})`}
                    className="group relative w-60 sm:w-72 aspect-[2.1/2.95] rounded-vj border-2 bg-vj-surface-2/95 shadow-2xl flex flex-col items-center justify-between p-5 transition-transform active:scale-95 hover:scale-[1.03] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-vj-cyan"
                    style={{ borderColor: accentColor }}
                >
                    <div
                        className="w-full py-1.5 rounded-vj-sm text-vj-ink font-black text-xs uppercase tracking-widest text-center"
                        style={{ backgroundColor: accentColor }}
                    >
                        Venezuela Juega · Loot
                    </div>
                    <div className="flex flex-col items-center gap-3 my-auto">
                        <div
                            className="w-24 h-24 rounded-full border-2 flex items-center justify-center text-5xl font-black text-vj-text shadow-lg"
                            style={{
                                borderColor: accentColor,
                                backgroundColor: 'color-mix(in srgb, var(--loot-accent) 18%, transparent)',
                            }}
                        >
                            ?
                        </div>
                        <div className="text-sm font-black uppercase tracking-wide text-vj-text text-center">
                            {teaserLabel}
                        </div>
                        <div className="text-xs font-bold text-vj-cyan">
                            Brillo: {progressPct}%
                        </div>
                    </div>
                    <div className="text-xs font-bold uppercase tracking-wider text-vj-muted">
                        Toca para desbloquear tu premio
                    </div>
                </button>
            ) : isOpen ? (
                <div className="flex items-center justify-center gap-4 sm:gap-6">
                    <div
                        className="hidden sm:flex w-44 aspect-[2.1/2.95] rounded-vj border bg-vj-surface/95 p-4 flex-col justify-between text-center opacity-90"
                        style={{ borderColor: accentColor }}
                    >
                        <div className="text-xs font-black uppercase tracking-wider text-vj-yellow">
                            Venezuela Juega
                        </div>
                        <p className="text-xs text-vj-text-soft leading-relaxed line-clamp-6">
                            {claim.claimMessage}
                        </p>
                        <div className="text-xs font-bold text-vj-cyan">Manual digital</div>
                    </div>

                    <button
                        type="button"
                        onClick={onDiscClick}
                        aria-label="Tocar disco para extraer tu KEY"
                        className="relative w-60 sm:w-72 aspect-[2.1/2.95] rounded-vj border-2 bg-vj-bg-deep/95 p-5 flex flex-col items-center justify-center gap-4 shadow-2xl hover:scale-[1.03] transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-vj-cyan"
                        style={{ borderColor: accentColor }}
                    >
                        <div
                            className="w-40 h-40 rounded-full border-4 flex flex-col items-center justify-center p-4 text-center shadow-xl"
                            style={{
                                borderColor: accentColor,
                                backgroundColor: 'color-mix(in srgb, var(--loot-accent) 16%, transparent)',
                            }}
                        >
                            {claim.prizeLogoUrl ? (
                                <img
                                    src={claim.prizeLogoUrl}
                                    alt={claim.prizeTitle}
                                    className="max-h-14 max-w-[120px] object-contain mb-1.5 drop-shadow"
                                />
                            ) : (
                                <FontAwesomeIcon
                                    icon={faCompactDisc}
                                    className="text-4xl text-vj-text mb-1"
                                    aria-hidden="true"
                                />
                            )}
                            <span className="text-xs font-black text-vj-text line-clamp-2">
                                {claim.prizeTitle}
                            </span>
                        </div>
                        <span className="text-xs font-black uppercase tracking-wider text-vj-cyan">
                            Toca el disco para extraer tu KEY
                        </span>
                    </button>
                </div>
            ) : (
                <button
                    type="button"
                    onClick={onCaseClick}
                    aria-label="Abrir carcasa del juego"
                    className="relative w-60 sm:w-72 aspect-[2.1/2.95] rounded-vj border-2 bg-vj-surface/95 overflow-hidden shadow-2xl flex flex-col justify-between hover:scale-[1.03] transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-vj-cyan"
                    style={{ borderColor: accentColor }}
                >
                    <div
                        className="px-3 py-2 text-xs font-black uppercase tracking-wider text-vj-ink flex items-center justify-between"
                        style={{ backgroundColor: accentColor }}
                    >
                        <span>{platformLabel}</span>
                        <span>Premio</span>
                    </div>
                    {claim.prizeImageUrl ? (
                        <img
                            src={claim.prizeImageUrl}
                            alt={claim.prizeTitle}
                            className="w-full flex-1 object-cover min-h-0"
                        />
                    ) : (
                        <div className="flex-1 flex items-center justify-center p-4">
                            <FontAwesomeIcon
                                icon={faGift}
                                className="text-5xl text-vj-yellow"
                                aria-hidden="true"
                            />
                        </div>
                    )}
                    <div className="p-3 bg-vj-bg-deep/95 text-center">
                        <div className="text-sm font-black text-vj-text truncate">
                            {claim.prizeTitle}
                        </div>
                        <div className="text-xs font-bold text-vj-cyan mt-0.5">
                            Click para abrir carcasa
                        </div>
                    </div>
                </button>
            )}
        </div>
    );
};

export const LootBoxModal = ({
    claim,
    teaserLabel = 'Carcasa Misteriosa',
    initialStage = 'mystery',
    onClose,
    onMarkOpened,
}: LootBoxModalProps) => {
    const clicksRequired = Math.min(10, Math.max(3, claim.clicksRequired || 5));
    const accentColor = useMemo(() => normalizeCardColor(claim.cardColor), [claim.cardColor]);
    const platformMeta = useMemo(
        () => getLootPlatformMeta(claim.redeemPlatform),
        [claim.redeemPlatform]
    );
    const redeemUrl = useMemo(() => resolveRedeemUrl(claim), [claim]);
    const expirationLabel = useMemo(
        () => formatExpirationLabel(claim.expiresAtMs),
        [claim.expiresAtMs]
    );

    const [stage, setStage] = useState<LootUnboxingStage>(initialStage);
    const [clicks, setClicks] = useState(initialStage === 'key_revealed' ? clicksRequired : 0);
    const [muted, setMuted] = useState(false);
    const [copied, setCopied] = useState(false);
    const [showIdleTapHint, setShowIdleTapHint] = useState(false);
    const [useWebGL, setUseWebGL] = useState<boolean>(() => canUseWebGL());

    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const sceneRef = useRef<GameCase3DScene | null>(null);
    const stageRef = useRef<LootUnboxingStage>(stage);
    const clicksRef = useRef<number>(clicks);
    const mutedRef = useRef<boolean>(muted);
    const markedOpenedRef = useRef<string | null>(null);

    stageRef.current = stage;
    clicksRef.current = clicks;
    mutedRef.current = muted;

    const prevInitKeyRef = useRef(`${claim.id}|${initialStage}|${clicksRequired}`);
    useEffect(() => {
        const nextKey = `${claim.id}|${initialStage}|${clicksRequired}`;
        if (prevInitKeyRef.current === nextKey) return;
        prevInitKeyRef.current = nextKey;
        setStage(initialStage);
        setClicks(initialStage === 'key_revealed' ? clicksRequired : 0);
    }, [claim.id, initialStage, clicksRequired]);

    // Lock background scroll while overlay is active
    useEffect(() => {
        if (typeof document === 'undefined') return;
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            document.body.style.overflow = prevOverflow;
        };
    }, []);

    // Mark as opened on server once the user reaches key_revealed
    useEffect(() => {
        if (stage !== 'key_revealed') return;
        if (markedOpenedRef.current === claim.id) return;
        markedOpenedRef.current = claim.id;
        if (claim.openedAtMs === 0) {
            onMarkOpened?.(claim.idBigInt);
        }
    }, [stage, claim.id, claim.idBigInt, claim.openedAtMs, onMarkOpened]);

    // Escape key closes overlay
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                e.preventDefault();
                onClose();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [onClose]);

    // Show a semi-transparent tapping hand over the case after 3s of no user input
    useEffect(() => {
        const isInteractiveStage =
            stage === 'mystery' || stage === 'cover_revealed' || stage === 'disc_ready';
        if (!isInteractiveStage) {
            setShowIdleTapHint(false);
            return;
        }

        let timerId: number | null = null;
        const scheduleHint = () => {
            if (timerId !== null) window.clearTimeout(timerId);
            setShowIdleTapHint(false);
            timerId = window.setTimeout(() => {
                setShowIdleTapHint(true);
            }, 3000);
        };

        scheduleHint();
        window.addEventListener('pointerdown', scheduleHint, { passive: true });
        window.addEventListener('keydown', scheduleHint);
        window.addEventListener('touchstart', scheduleHint, { passive: true });

        return () => {
            if (timerId !== null) window.clearTimeout(timerId);
            window.removeEventListener('pointerdown', scheduleHint);
            window.removeEventListener('keydown', scheduleHint);
            window.removeEventListener('touchstart', scheduleHint);
        };
    }, [stage, clicks]);

    const handleCaseInteraction = useCallback(() => {
        const curStage = stageRef.current;
        if (curStage === 'mystery') {
            const nextClicks = clicksRef.current + 1;
            setClicks(nextClicks);

            if (nextClicks < clicksRequired) {
                playCrackHit(nextClicks, clicksRequired, mutedRef.current);
                sceneRef.current?.triggerCrackHit(nextClicks, clicksRequired);
            } else {
                playRevealFanfare(mutedRef.current);
                if (sceneRef.current) {
                    setStage('revealing');
                    sceneRef.current.playRevealAnimation(() => {
                        setStage('cover_revealed');
                    });
                } else {
                    setStage('cover_revealed');
                }
            }
        } else if (curStage === 'cover_revealed') {
            playCaseOpen(mutedRef.current);
            if (sceneRef.current) {
                setStage('case_opening');
                sceneRef.current.playOpenCaseAnimation(() => {
                    setStage('disc_ready');
                });
            } else {
                setStage('disc_ready');
            }
        }
    }, [clicksRequired]);

    const handleDiscInteraction = useCallback(() => {
        if (stageRef.current !== 'disc_ready') return;
        playDiscExtract(mutedRef.current);
        if (sceneRef.current) {
            sceneRef.current.playExtractDiscAnimation(() => {
                setStage('key_revealed');
            });
        } else {
            setStage('key_revealed');
        }
    }, []);

    // Dynamically import and mount Three.js scene when WebGL is supported
    useEffect(() => {
        if (!useWebGL || !canvasRef.current) return;
        let disposed = false;
        let activeScene: GameCase3DScene | null = null;

        import('./GameCase3DScene')
            .then(({ GameCase3DScene: SceneCtor }) => {
                if (disposed || !canvasRef.current) return;
                try {
                    activeScene = new SceneCtor({
                        canvas: canvasRef.current,
                        prizeTitle: claim.prizeTitle,
                        prizeImageUrl: claim.prizeImageUrl,
                        prizeLogoUrl: claim.prizeLogoUrl,
                        platform: claim.redeemPlatform,
                        platformLabel: platformMeta.label,
                        teaserLabel,
                        claimMessage: claim.claimMessage,
                        cardColor: accentColor,
                        initialStage: stageRef.current,
                        onCaseClick: handleCaseInteraction,
                        onDiscClick: handleDiscInteraction,
                    });
                    sceneRef.current = activeScene;
                } catch {
                    setUseWebGL(false);
                }
            })
            .catch(() => {
                if (!disposed) setUseWebGL(false);
            });

        return () => {
            disposed = true;
            if (activeScene) {
                activeScene.dispose();
                activeScene = null;
            }
            sceneRef.current = null;
        };
    }, [
        useWebGL,
        claim.id,
        claim.prizeTitle,
        claim.prizeImageUrl,
        claim.prizeLogoUrl,
        claim.redeemPlatform,
        claim.claimMessage,
        platformMeta.label,
        teaserLabel,
        accentColor,
        handleCaseInteraction,
        handleDiscInteraction,
    ]);

    const handleReplay = () => {
        setClicks(0);
        setStage('mystery');
        sceneRef.current?.resetToMystery();
    };

    const handleCopyKey = async () => {
        try {
            if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(claim.serialKey);
            }
            setCopied(true);
            setTimeout(() => setCopied(false), 2400);
        } catch {
            /* fallback silently */
        }
    };

    const handleGoToProfileRewards = () => {
        onClose();
        route('/profile?tab=rewards');
    };

    const haloOpacity =
        stage === 'mystery' || stage === 'revealing'
            ? 0.14 + (clicks / Math.max(1, clicksRequired)) * 0.36
            : 0.2;

    const overlayContent = (
        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="lootbox-modal-title"
            className="fixed inset-0 z-[100] overflow-hidden bg-vj-bg-deep/55 backdrop-blur-lg"
            style={{ '--loot-accent': accentColor } as Record<string, string>}
        >
            {/* Subtle centered accent halo behind the 3D case over the blurred website */}
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 flex items-center justify-center"
            >
                <div
                    className="w-[min(86vw,640px)] h-[min(86vw,640px)] rounded-full blur-3xl transition-opacity duration-300"
                    style={{ backgroundColor: accentColor, opacity: haloOpacity }}
                />
            </div>

            {/* Full-viewport 3D Canvas or CSS 3D Fallback */}
            <div className="absolute inset-0">
                {useWebGL ? (
                    <canvas
                        ref={canvasRef}
                        className="block w-full h-full touch-none cursor-pointer active:cursor-grabbing"
                        aria-label="Escena 3D interactiva de carcasa de videojuego"
                    />
                ) : (
                    <div
                        className={
                            stage === 'key_revealed'
                                ? 'hidden'
                                : 'w-full h-full flex items-center justify-center pt-20 pb-24'
                        }
                    >
                        <FallbackGameCase2D
                            stage={stage}
                            clicks={clicks}
                            clicksRequired={clicksRequired}
                            claim={claim}
                            teaserLabel={teaserLabel}
                            platformLabel={platformMeta.label}
                            accentColor={accentColor}
                            onCaseClick={handleCaseInteraction}
                            onDiscClick={handleDiscInteraction}
                        />
                    </div>
                )}
            </div>

            {/* Top-Right Floating Controls (Mute + Prominent Close) */}
            <div className="pointer-events-none fixed top-4 right-4 sm:top-6 sm:right-6 z-30 flex items-center gap-2">
                <button
                    type="button"
                    onClick={() => setMuted((m) => !m)}
                    aria-label={muted ? 'Activar sonido' : 'Silenciar efectos'}
                    title={muted ? 'Activar sonido' : 'Silenciar efectos'}
                    className="pointer-events-auto min-w-11 min-h-11 px-3 rounded-vj-pill border border-vj-border/80 bg-vj-bg-deep/80 backdrop-blur-md text-vj-text hover:border-vj-cyan transition-colors cursor-pointer shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vj-cyan"
                >
                    <FontAwesomeIcon
                        icon={muted ? faVolumeXmark : faVolumeHigh}
                        aria-hidden="true"
                    />
                </button>
                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Cerrar ventana de caja misteriosa"
                    title="Tu key ya está asegurada y guardada en tu perfil"
                    className="pointer-events-auto min-h-11 px-4 rounded-vj-pill border border-vj-border/80 bg-vj-bg-deep/80 backdrop-blur-md text-vj-text hover:border-vj-red hover:text-vj-red inline-flex items-center gap-2 text-xs font-black uppercase tracking-wider transition-colors cursor-pointer shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vj-cyan"
                >
                    <FontAwesomeIcon icon={faXmark} aria-hidden="true" />
                    <span>Cerrar</span>
                </button>
            </div>

            {/* Screen-reader accessible title for Stages 1-3 (no bulky top banner) */}
            {stage !== 'key_revealed' && (
                <h2 id="lootbox-modal-title" className="sr-only">
                    {stage === 'mystery' || stage === 'revealing'
                        ? teaserLabel
                        : claim.prizeTitle}
                </h2>
            )}

            {/* Semi-transparent tapping hand hint after 3s without input */}
            {showIdleTapHint && (
                <div
                    aria-hidden="true"
                    data-testid="loot-idle-tap-hint"
                    className={`pointer-events-none fixed inset-0 z-20 flex items-center justify-center transition-opacity duration-300 ${
                        stage === 'disc_ready' ? 'sm:translate-x-24' : 'translate-y-4'
                    }`}
                >
                    <div className="relative flex items-center justify-center opacity-65">
                        <span
                            className="vj-loot-tap-ripple absolute -top-3 -left-2 w-12 h-12 rounded-full border-2"
                            style={{ borderColor: accentColor }}
                        />
                        <FontAwesomeIcon
                            icon={faHandPointer}
                            className="vj-loot-hand-tap text-4xl sm:text-5xl text-vj-text drop-shadow-lg"
                        />
                    </div>
                </div>
            )}

            {/* Bottom-Center Floating Progress & CTA Bar (Stages 1-3) */}
            {stage !== 'key_revealed' && (
                <div className="pointer-events-none fixed bottom-5 inset-x-4 sm:bottom-8 z-20 flex flex-col items-center gap-3">
                    {stage === 'mystery' || stage === 'revealing' ? (
                        <div className="pointer-events-auto flex flex-col sm:flex-row items-center gap-3 px-4 py-3 rounded-vj border border-vj-border/80 bg-vj-bg-deep/85 backdrop-blur-md shadow-2xl">
                            <div className="flex items-center gap-1.5" aria-hidden="true">
                                {Array.from({ length: clicksRequired }, (_, i) => (
                                    <span
                                        key={i}
                                        className={`h-2.5 w-6 rounded-vj-pill transition-all ${
                                            i < clicks
                                                ? 'bg-vj-yellow'
                                                : 'bg-vj-surface-2 border border-vj-border'
                                        }`}
                                    />
                                ))}
                            </div>
                            <button
                                type="button"
                                disabled={stage === 'revealing'}
                                onClick={handleCaseInteraction}
                                className="min-h-11 px-6 rounded-vj-sm font-black text-xs uppercase tracking-wider text-vj-ink inline-flex items-center gap-2 transition-transform active:scale-95 cursor-pointer disabled:opacity-60 shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vj-cyan"
                                style={{ backgroundColor: accentColor }}
                            >
                                <FontAwesomeIcon icon={faGift} aria-hidden="true" />
                                <span>Tocar carcasa ({clicks}/{clicksRequired})</span>
                            </button>
                        </div>
                    ) : stage === 'cover_revealed' || stage === 'case_opening' ? (
                        <button
                            type="button"
                            disabled={stage === 'case_opening'}
                            onClick={handleCaseInteraction}
                            className="pointer-events-auto min-h-12 px-7 rounded-vj-pill font-black text-xs sm:text-sm uppercase tracking-wider text-vj-ink inline-flex items-center gap-2.5 transition-transform active:scale-95 hover:scale-[1.03] cursor-pointer disabled:opacity-60 shadow-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vj-cyan"
                            style={{ backgroundColor: accentColor }}
                        >
                            <FontAwesomeIcon icon={faBoxOpen} aria-hidden="true" />
                            <span>Abrir carcasa y ver disco</span>
                        </button>
                    ) : (
                        <button
                            type="button"
                            onClick={handleDiscInteraction}
                            className="pointer-events-auto min-h-12 px-7 rounded-vj-pill font-black text-xs sm:text-sm uppercase tracking-wider text-vj-ink inline-flex items-center gap-2.5 transition-transform active:scale-95 hover:scale-[1.03] cursor-pointer shadow-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vj-cyan"
                            style={{ backgroundColor: accentColor }}
                        >
                            <FontAwesomeIcon icon={faCompactDisc} aria-hidden="true" />
                            <span>Extraer disco y revelar KEY</span>
                        </button>
                    )}
                </div>
            )}

            {/* Stage 4: Centered Stylized Key Card slightly below the spinning 3D CD */}
            {stage === 'key_revealed' && (
                <div className="pointer-events-none relative z-20 w-full h-full overflow-y-auto flex items-center justify-center p-4 sm:p-8">
                    <div className="pointer-events-auto mt-44 sm:mt-48 w-full max-w-xl flex flex-col items-center gap-3 animate-in zoom-in-95 duration-300">
                        <div
                            className="w-full rounded-vj border-2 bg-vj-bg-deep/90 backdrop-blur-md shadow-2xl overflow-hidden"
                            style={{ borderColor: accentColor }}
                        >
                            <div className="p-3.5 sm:p-6 space-y-3 sm:space-y-4">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span
                                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-vj-sm text-xs font-black uppercase tracking-wider text-vj-ink"
                                            style={{ backgroundColor: accentColor }}
                                        >
                                            <FontAwesomeIcon
                                                icon={platformMeta.icon}
                                                aria-hidden="true"
                                            />
                                            <span>{platformMeta.label}</span>
                                        </span>
                                        <span className="inline-flex items-center px-2.5 py-1 rounded-vj-sm border border-vj-border bg-vj-surface-2 text-xs font-bold text-vj-cyan">
                                            Key desbloqueada
                                        </span>
                                    </div>
                                    {expirationLabel && (
                                        <span className="text-xs font-bold text-vj-yellow">
                                            Válida hasta: {expirationLabel}
                                        </span>
                                    )}
                                </div>

                                <div className="space-y-1">
                                    <h2
                                        id="lootbox-modal-title"
                                        className="text-lg sm:text-xl font-black text-vj-text leading-tight"
                                    >
                                        {claim.prizeTitle}
                                    </h2>
                                    {claim.claimMessage && (
                                        <p className="text-xs sm:text-sm text-vj-text-soft leading-relaxed">
                                            {claim.claimMessage}
                                        </p>
                                    )}
                                </div>

                                {/* Serial Key Bar */}
                                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 rounded-vj border border-vj-border bg-vj-surface/90 p-2.5">
                                    <code
                                        data-testid="loot-serial-key"
                                        className="flex-1 px-3 py-2 rounded-vj-sm bg-vj-bg-deep border border-vj-border font-mono text-sm sm:text-base font-black text-vj-text tracking-wider select-all text-center sm:text-left break-all"
                                    >
                                        {claim.serialKey}
                                    </code>
                                    <button
                                        type="button"
                                        onClick={handleCopyKey}
                                        className="min-h-11 px-5 rounded-vj-sm font-black text-xs uppercase tracking-wider text-vj-ink inline-flex items-center justify-center gap-2 transition-transform active:scale-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vj-cyan"
                                        style={{ backgroundColor: accentColor }}
                                    >
                                        <FontAwesomeIcon
                                            icon={copied ? faCheck : faCopy}
                                            aria-hidden="true"
                                        />
                                        <span>{copied ? '¡KEY copiada!' : 'Copiar KEY'}</span>
                                    </button>
                                </div>

                                {/* Primary Action Row */}
                                <div className="flex flex-wrap items-center gap-2.5">
                                    {redeemUrl && (
                                        <a
                                            href={redeemUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="min-h-11 px-4 rounded-vj-sm bg-vj-yellow hover:bg-vj-yellow/90 text-vj-ink text-xs font-black uppercase tracking-wider inline-flex items-center gap-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vj-cyan"
                                        >
                                            <FontAwesomeIcon
                                                icon={platformMeta.icon}
                                                aria-hidden="true"
                                            />
                                            <span>{platformMeta.redeemCtaLabel}</span>
                                            <FontAwesomeIcon
                                                icon={faArrowUpRightFromSquare}
                                                aria-hidden="true"
                                            />
                                        </a>
                                    )}
                                    <button
                                        type="button"
                                        onClick={handleGoToProfileRewards}
                                        className="min-h-11 px-4 rounded-vj-sm border border-vj-border bg-vj-surface-2 hover:border-vj-cyan text-vj-text text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vj-cyan"
                                    >
                                        <span>Ver todos mis premios</span>
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Floating Replay Button right below the box */}
                        <button
                            type="button"
                            onClick={handleReplay}
                            className="min-h-11 px-5 rounded-vj-pill border border-vj-border/80 bg-vj-bg-deep/85 backdrop-blur-md hover:border-vj-yellow text-vj-text-soft hover:text-vj-text text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 shadow-lg transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vj-cyan"
                        >
                            <FontAwesomeIcon icon={faRotateLeft} aria-hidden="true" />
                            <span>Repetir apertura 3D</span>
                        </button>
                    </div>
                </div>
            )}
        </div>
    );

    if (typeof document !== 'undefined') {
        return createPortal(overlayContent, document.body);
    }

    return overlayContent;
};

export default LootBoxModal;
