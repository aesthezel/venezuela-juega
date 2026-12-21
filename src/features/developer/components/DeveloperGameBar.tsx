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

    // State 1: Assigned developer (direct or inherited via studio)
    if (editAccess) {
        return (
            <div
                data-testid="developer-game-bar-assigned"
                className="mb-6 rounded-vj border border-vj-cyan/45 bg-vj-surface shadow-lg px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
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
                className="mb-6 rounded-vj border border-vj-yellow/45 bg-vj-surface px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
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

    // State 3: Rejected claim or eligible to request authorship
    return (
        <>
            <div
                data-testid="developer-game-bar-claim"
                className="mb-6 rounded-vj border border-vj-border/70 bg-vj-surface/80 px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
                <div className="text-xs text-vj-text-soft space-y-1">
                    {latestClaim?.status === 'rejected' ? (
                        <>
                            <span className="inline-flex items-center gap-1.5 font-bold text-vj-red">
                                <FontAwesomeIcon icon={faTriangleExclamation} aria-hidden="true" />
                                <span>Tu solicitud anterior de autoría fue rechazada.</span>
                            </span>
                            {latestClaim.reviewNotes && (
                                <p className="text-vj-muted">Motivo: {latestClaim.reviewNotes}</p>
                            )}
                        </>
                    ) : (
                        <span>
                            ¿Formas parte del equipo de <strong className="text-vj-text">{game.title}</strong>? Solicita autoría para proponer actualizaciones.
                        </span>
                    )}
                </div>

                <button
                    type="button"
                    onClick={() => setClaimModalOpen(true)}
                    className="btn btn-outline border-vj-cyan/60 text-vj-cyan hover:bg-vj-cyan hover:text-vj-ink min-h-[40px] rounded-vj-sm text-xs font-bold gap-2 shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vj-cyan"
                >
                    <FontAwesomeIcon icon={faShieldHalved} aria-hidden="true" />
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
