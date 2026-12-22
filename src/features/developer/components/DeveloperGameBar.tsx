import { useState } from 'preact/hooks';
import { route } from 'preact-router';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faClock,
    faCodeBranch,
    faPenToSquare,
    faShieldHalved,
    faTriangleExclamation,
} from '@fortawesome/free-solid-svg-icons';
import { Game } from '@/types';
import { useSpacetimeDB } from '@/spacetimedb/connection';
import { useDeveloperWorkspace } from '../hooks/useDeveloperWorkspace';
import { ClaimAuthorshipModal } from './ClaimAuthorshipModal';
import { CLAIM_STATUS_META, EDIT_STATUS_META } from '../types';

export interface DeveloperGameBarProps {
    game: Game;
}

export const DeveloperGameBar = ({ game }: DeveloperGameBarProps) => {
    const { isAuthenticated } = useSpacetimeDB();
    const {
        canEditAssignedGames,
        findAssignmentForGame,
        findEditAccessForGame,
        isGameClaimedByAnyUser,
        findLatestClaimForGame,
        findPendingEditForGame,
        submitAuthorshipClaim,
    } = useDeveloperWorkspace({ includeCatalogRecords: false });

    const [claimModalOpen, setClaimModalOpen] = useState(false);

    if (!isAuthenticated) {
        return null;
    }

    const editAccess =
        typeof findEditAccessForGame === 'function'
            ? findEditAccessForGame(game)
            : (() => {
                  const assignment = findAssignmentForGame(game);
                  return assignment
                      ? {
                            source: 'assignment' as const,
                            roleLabel:
                                assignment.roleInGame === 'collaborator'
                                    ? 'Colaborador verificado'
                                    : 'Desarrollador verificado',
                        }
                      : null;
              })();
    const latestClaim = findLatestClaimForGame(game);
    const pendingEdit = findPendingEditForGame(game);
    const isGameAlreadyClaimed =
        typeof isGameClaimedByAnyUser === 'function' ? isGameClaimedByAnyUser(game) : false;

    // State 1: Assigned developer (direct or inherited via studio)
    if (editAccess) {
        return (
            <div
                data-testid="developer-game-bar-assigned"
                className="mt-12 rounded-vj border border-vj-cyan/45 bg-vj-surface shadow-lg px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
                <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-vj-sm border border-vj-cyan/45 bg-vj-cyan/15 text-vj-cyan text-xs font-black uppercase tracking-wider shrink-0">
                        <FontAwesomeIcon icon={faShieldHalved} aria-hidden="true" />
                        <span>
                            {editAccess.source === 'studio'
                                ? `Desarrollador · ${editAccess.studioName || editAccess.roleLabel}`
                                : editAccess.roleLabel}
                        </span>
                    </span>

                    {pendingEdit && (
                        <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-vj-sm border text-xs font-bold ${EDIT_STATUS_META[pendingEdit.status].badgeClass}`}
                        >
                            <FontAwesomeIcon icon={faClock} aria-hidden="true" />
                            <span>Revisión pendiente ({pendingEdit.changedFields.length} campos)</span>
                        </span>
                    )}

                    {!canEditAssignedGames && (
                        <span className="text-xs text-vj-muted">
                            Tu permiso de edición está deshabilitado temporalmente.
                        </span>
                    )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                        type="button"
                        onClick={() => route('/profile?tab=developer')}
                        className="btn btn-ghost min-h-[40px] rounded-vj-sm text-xs font-bold text-vj-text-soft hover:text-vj-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vj-cyan"
                    >
                        <FontAwesomeIcon icon={faCodeBranch} aria-hidden="true" />
                        <span>Mis juegos</span>
                    </button>
                    {canEditAssignedGames && (
                        <button
                            type="button"
                            onClick={() => route(`/game/${game.slug}/edit`)}
                            className="btn btn-primary min-h-[40px] rounded-vj-sm text-xs font-black uppercase tracking-wider gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vj-cyan"
                        >
                            <FontAwesomeIcon icon={faPenToSquare} aria-hidden="true" />
                            <span>{pendingEdit ? 'Editar revisión' : 'Editar ficha del juego'}</span>
                        </button>
                    )}
                </div>
            </div>
        );
    }

    // State 2: Pending claim
    if (latestClaim?.status === 'pending') {
        return (
            <div
                data-testid="developer-game-bar-pending-claim"
                className="mt-12 rounded-vj border border-vj-yellow/45 bg-vj-surface px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
                <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-vj-sm border font-black ${CLAIM_STATUS_META.pending.badgeClass}`}>
                        <FontAwesomeIcon icon={faClock} aria-hidden="true" />
                        <span>Solicitud de autoría en revisión</span>
                    </span>
                    <span className="text-vj-text-soft">
                        Nuestro equipo está verificando tus datos.
                    </span>
                </div>
                <button
                    type="button"
                    onClick={() => route('/profile?tab=developer')}
                    className="text-xs font-bold text-vj-cyan hover:underline cursor-pointer self-start sm:self-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vj-cyan rounded-vj-sm"
                >
                    Ver estado en Mis Juegos →
                </button>
            </div>
        );
    }

    // State 3: If another user is already assigned to this game, do not show the claim announcement
    if (isGameAlreadyClaimed) {
        return null;
    }

    // Discreet footer-level trigger for eligible developers seeking authorship
    return (
        <>
            <div
                data-testid="developer-game-bar-claim"
                className="mt-14 pt-5 border-t border-vj-border/25 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-vj-muted opacity-55 hover:opacity-100 focus-within:opacity-100 transition-opacity"
            >
                <div className="space-y-0.5">
                    {latestClaim?.status === 'rejected' ? (
                        <>
                            <span className="inline-flex items-center gap-1.5 font-semibold text-vj-red/85">
                                <FontAwesomeIcon icon={faTriangleExclamation} aria-hidden="true" />
                                <span>Tu solicitud anterior de autoría fue rechazada.</span>
                            </span>
                            {latestClaim.reviewNotes && (
                                <p className="text-vj-muted/80">Motivo: {latestClaim.reviewNotes}</p>
                            )}
                        </>
                    ) : (
                        <span>
                            ¿Formas parte del equipo de <span className="font-semibold text-vj-text-soft">{game.title}</span>?
                        </span>
                    )}
                </div>

                <button
                    type="button"
                    onClick={() => setClaimModalOpen(true)}
                    className="inline-flex items-center gap-1.5 py-1 text-[11px] font-semibold text-vj-muted hover:text-vj-cyan underline-offset-4 hover:underline transition-colors cursor-pointer self-start sm:self-center shrink-0 rounded-vj-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vj-cyan"
                >
                    <FontAwesomeIcon icon={faShieldHalved} className="text-[10px]" aria-hidden="true" />
                    <span>{latestClaim?.status === 'rejected' ? 'Solicitar autoría de nuevo' : 'Solicitar autoría'}</span>
                </button>
            </div>

            <ClaimAuthorshipModal
                isOpen={claimModalOpen}
                game={game}
                onClose={() => setClaimModalOpen(false)}
                onSubmit={submitAuthorshipClaim}
            />
        </>
    );
};
