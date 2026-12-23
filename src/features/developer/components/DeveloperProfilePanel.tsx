import { useMemo, useState } from 'preact/hooks';
import { route } from 'preact-router';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faArrowUpRightFromSquare,
    faBuilding,
    faCircleCheck,
    faClock,
    faCodeBranch,
    faGamepad,
    faMagnifyingGlass,
    faPenToSquare,
    faShieldHalved,
    faTrash,
} from '@fortawesome/free-solid-svg-icons';
import { Game } from '@/types';
import { useToast, formatFormErrorMessage } from '@/common/components/ui/Toast';
import { useDeveloperWorkspace } from '../hooks/useDeveloperWorkspace';
import { ClaimAuthorshipModal } from './ClaimAuthorshipModal';
import { StudioProfileEditorModal } from './StudioProfileEditorModal';
import {
    CLAIM_STATUS_META,
    EDIT_STATUS_META,
    STUDIO_KIND_LABELS,
    type DeveloperStudioItem,
} from '../types';

export interface DeveloperProfilePanelProps {
    games?: Game[];
}

export const DeveloperProfilePanel = ({ games = [] }: DeveloperProfilePanelProps) => {
    const toast = useToast();
    const {
        assignments,
        claims,
        editRequests,
        studios = [],
        membershipsByStudioUid = new Map(),
        studiosByUid = new Map(),
        editableGamesSummary,
        canEditAssignedGames,
        pendingClaimsCount,
        pendingEditsCount,
        submitAuthorshipClaim,
        cancelAuthorshipClaim,
        cancelGameEdit,
        updateStudioProfile,
    } = useDeveloperWorkspace({ includeCatalogRecords: false });

    const [gameSearch, setGameSearch] = useState('');
    const [claimTargetGame, setClaimTargetGame] = useState<Game | null>(null);
    const [editingStudio, setEditingStudio] = useState<DeveloperStudioItem | null>(null);
    const [busyId, setBusyId] = useState<string | null>(null);

    const effectiveEditableGames = useMemo(() => {
        if (editableGamesSummary) return editableGamesSummary;
        return assignments.map((a) => ({
            key: a.gameUid || `${a.sheetKind}:${a.gameSlug}`,
            gameUid: a.gameUid,
            sheetKind: a.sheetKind,
            gameSlug: a.gameSlug,
            gameTitle: a.gameTitle,
            source: 'assignment' as const,
            roleLabel: a.roleInGame === 'collaborator' ? 'Colaborador' : 'Principal',
            studioName: undefined as string | undefined,
            studioHandle: undefined as string | undefined,
        }));
    }, [editableGamesSummary, assignments]);

    const gamesBySlug = useMemo(() => {
        const map = new Map<string, Game>();
        for (const g of games) map.set(g.slug, g);
        return map;
    }, [games]);

    const gamesByUid = useMemo(() => {
        const map = new Map<string, Game>();
        for (const g of games) {
            if (g.uid) map.set(g.uid, g);
        }
        return map;
    }, [games]);

    const searchResults = useMemo(() => {
        const q = gameSearch.trim().toLowerCase();
        if (q.length < 2) return [];
        return games
            .filter(
                (g) =>
                    g.title.toLowerCase().includes(q) ||
                    g.developers.some((d) => d.toLowerCase().includes(q))
            )
            .slice(0, 8);
    }, [games, gameSearch]);

    const handleCancelClaim = async (claimId: bigint, key: string) => {
        setBusyId(key);
        try {
            await cancelAuthorshipClaim(claimId);
            toast.info('Solicitud de autoría cancelada.');
        } catch (err) {
            toast.error(formatFormErrorMessage(err, 'No se pudo cancelar la solicitud.'));
        } finally {
            setBusyId(null);
        }
    };

    const handleCancelEdit = async (requestId: bigint, key: string) => {
        setBusyId(key);
        try {
            await cancelGameEdit(requestId);
            toast.info('Revisión cancelada.');
        } catch (err) {
            toast.error(formatFormErrorMessage(err, 'No se pudo cancelar la revisión.'));
        } finally {
            setBusyId(null);
        }
    };

    return (
        <div className="space-y-6">
            {/* Summary KPIs */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="rounded-vj border border-vj-border bg-vj-surface p-5">
                    <div className="text-xs font-semibold tracking-[0.01em] text-vj-muted">
                        Juegos editables
                    </div>
                    <div className="text-3xl font-semibold text-vj-cyan mt-1 tabular-nums">
                        {effectiveEditableGames.length}
                    </div>
                </div>
                <div className="rounded-vj border border-vj-border bg-vj-surface p-5">
                    <div className="text-xs font-semibold tracking-[0.01em] text-vj-muted">
                        Ediciones en revisión
                    </div>
                    <div className="text-3xl font-semibold text-vj-yellow mt-1 tabular-nums">
                        {pendingEditsCount}
                    </div>
                </div>
                <div className="rounded-vj border border-vj-border bg-vj-surface p-5">
                    <div className="text-xs font-semibold tracking-[0.01em] text-vj-muted">
                        Mis estudios
                    </div>
                    <div className="text-3xl font-semibold text-vj-lime mt-1 tabular-nums">
                        {studios.length}
                    </div>
                </div>
            </div>

            {/* My Studios */}
            {studios.length > 0 && (
                <section className="rounded-vj border border-vj-border bg-vj-surface p-6 space-y-4">
                    <h2 className="text-base font-semibold text-vj-text flex items-center gap-2">
                        <FontAwesomeIcon icon={faBuilding} className="text-vj-yellow" aria-hidden="true" />
                        <span>Mis estudios ({studios.length})</span>
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {studios.map((st) => {
                            const mem = membershipsByStudioUid.get(st.uid);
                            const isOwner = mem?.memberRole === 'owner';
                            return (
                                <article
                                    key={st.uid}
                                    className="rounded-vj-sm border border-vj-border bg-vj-surface-2 p-4 flex flex-col gap-3"
                                >
                                    <div className="flex gap-3 items-center min-w-0">
                                        <div className="w-12 h-12 rounded-vj-sm bg-vj-bg-deep border border-vj-border overflow-hidden shrink-0 flex items-center justify-center">
                                            {st.logoUrl ? (
                                                <img
                                                    src={st.logoUrl}
                                                    alt={st.name}
                                                    className="w-full h-full object-cover"
                                                />
                                            ) : (
                                                <span className="text-base font-semibold text-vj-yellow">
                                                    {st.name.charAt(0).toUpperCase()}
                                                </span>
                                            )}
                                        </div>
                                        <div className="min-w-0 flex-1 space-y-0.5">
                                            <div className="flex items-center gap-1.5 min-w-0">
                                                <h3 className="font-bold text-sm text-vj-text truncate">
                                                    {st.name}
                                                </h3>
                                                {st.isVerified && (
                                                    <FontAwesomeIcon
                                                        icon={faCircleCheck}
                                                        className="text-vj-lime text-xs shrink-0"
                                                        aria-label="Estudio verificado"
                                                    />
                                                )}
                                            </div>
                                            <p className="text-xs font-mono text-vj-cyan truncate">
                                                @{st.handle} · {STUDIO_KIND_LABELS[st.studioKind]}
                                            </p>
                                            <p className="text-xs font-mono text-vj-muted truncate">
                                                {st.uid}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2 mt-auto">
                                        <span className="px-2 py-0.5 rounded-vj-sm border border-vj-border bg-vj-surface text-xs font-bold text-vj-text-soft">
                                            {isOwner ? 'Propietario' : 'Miembro'}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => route(`/developer/${st.handle}`)}
                                            className="btn btn-ghost btn-xs rounded-vj-sm text-xs font-bold gap-1"
                                        >
                                            <span>Ver página</span>
                                            <FontAwesomeIcon icon={faArrowUpRightFromSquare} aria-hidden="true" />
                                        </button>
                                        {isOwner && (
                                            <button
                                                type="button"
                                                onClick={() => setEditingStudio(st)}
                                                className="btn btn-primary btn-xs rounded-vj-sm text-xs font-bold gap-1 ml-auto"
                                            >
                                                <FontAwesomeIcon icon={faPenToSquare} aria-hidden="true" />
                                                Editar perfil
                                            </button>
                                        )}
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                </section>
            )}

            {/* Assigned + Studio-inherited Games */}
            <section className="rounded-vj border border-vj-border bg-vj-surface p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-base font-semibold text-vj-text flex items-center gap-2">
                        <FontAwesomeIcon icon={faGamepad} className="text-vj-cyan" aria-hidden="true" />
                        <span>Mis juegos asignados ({effectiveEditableGames.length})</span>
                    </h2>
                    {!canEditAssignedGames && effectiveEditableGames.length > 0 && (
                        <span className="text-xs text-vj-muted">
                            Permiso de edición pausado por administración.
                        </span>
                    )}
                </div>

                {effectiveEditableGames.length === 0 ? (
                    <p className="text-xs text-vj-muted py-4">
                        Todavía no tienes juegos asignados. Usa el buscador de abajo para solicitar autoría de uno de tus juegos en Venezuela Juega.
                    </p>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {effectiveEditableGames.map((item) => {
                            const game =
                                (item.gameUid ? gamesByUid.get(item.gameUid) : undefined) ??
                                gamesBySlug.get(item.gameSlug);
                            const openEdit = editRequests.find(
                                (e) =>
                                    e.status === 'pending_review' &&
                                    ((item.gameUid && e.gameUid === item.gameUid) ||
                                        (e.gameSlug === item.gameSlug && e.sheetKind === item.sheetKind))
                            );
                            return (
                                <article
                                    key={item.key}
                                    className="rounded-vj-sm border border-vj-border bg-vj-surface-2 p-4 flex flex-col gap-3"
                                >
                                    <div className="flex gap-3 min-w-0">
                                        <div className="w-16 h-16 rounded-vj-sm bg-vj-bg-deep border border-vj-border overflow-hidden shrink-0 flex items-center justify-center">
                                            {game?.imageUrl || game?.imageCover ? (
                                                <img
                                                    src={game.imageCover || game.imageUrl}
                                                    alt={item.gameTitle}
                                                    className="w-full h-full object-cover"
                                                />
                                            ) : (
                                                <FontAwesomeIcon icon={faGamepad} className="text-vj-muted" aria-hidden="true" />
                                            )}
                                        </div>
                                        <div className="min-w-0 flex-1 space-y-1">
                                            <h3 className="font-bold text-sm text-vj-text truncate">
                                                {item.gameTitle}
                                            </h3>
                                            <div className="flex flex-wrap gap-1.5 text-xs">
                                                <span className="px-2 py-0.5 rounded-vj-sm border border-vj-border bg-vj-surface text-vj-text-soft font-bold">
                                                    {item.sheetKind === 'jams' ? 'Game Jam' : 'Catálogo'}
                                                </span>
                                                <span className="px-2 py-0.5 rounded-vj-sm border border-vj-cyan/40 bg-vj-cyan/10 text-vj-cyan font-bold">
                                                    {item.roleLabel}
                                                </span>
                                                {openEdit && (
                                                    <span className={`px-2 py-0.5 rounded-vj-sm border font-bold ${EDIT_STATUS_META.pending_review.badgeClass}`}>
                                                        <FontAwesomeIcon icon={faClock} className="mr-1" aria-hidden="true" />
                                                        En revisión
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex flex-wrap gap-2 mt-auto">
                                        <button
                                            type="button"
                                            onClick={() => route(`/game/${item.gameSlug}`)}
                                            className="btn btn-ghost btn-sm rounded-vj-sm text-xs font-bold"
                                        >
                                            Ver ficha
                                        </button>
                                        {canEditAssignedGames && (
                                            <button
                                                type="button"
                                                onClick={() => route(`/game/${item.gameSlug}/edit`)}
                                                className="btn btn-primary btn-sm rounded-vj-sm text-xs font-bold gap-1.5 ml-auto"
                                            >
                                                <FontAwesomeIcon icon={faPenToSquare} aria-hidden="true" />
                                                {openEdit ? 'Editar revisión' : 'Editar ficha'}
                                            </button>
                                        )}
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                )}
            </section>

            {/* Quick Search to Claim Authorship */}
            <section className="rounded-vj border border-vj-border bg-vj-surface p-6 space-y-4">
                <div>
                    <h2 className="text-base font-semibold text-vj-text flex items-center gap-2">
                        <FontAwesomeIcon icon={faShieldHalved} className="text-vj-yellow" aria-hidden="true" />
                        <span>Solicitar autoría de un juego</span>
                    </h2>
                    <p className="text-xs text-vj-muted mt-1">
                        Busca tu juego en el catálogo o en Game Jams y envía una petición para que el equipo te enlace al estudio y te habilite la edición.
                    </p>
                </div>

                <div className="relative">
                    <label htmlFor="dev-claim-game-search" className="sr-only">
                        Buscar juego por título o estudio
                    </label>
                    <FontAwesomeIcon
                        icon={faMagnifyingGlass}
                        className="absolute left-3.5 top-1/2 -translate-y-1/2 text-vj-muted text-xs pointer-events-none"
                        aria-hidden="true"
                    />
                    <input
                        id="dev-claim-game-search"
                        type="search"
                        value={gameSearch}
                        onInput={(e) => setGameSearch((e.target as HTMLInputElement).value)}
                        placeholder="Buscar por título del juego o estudio (mín. 2 caracteres)..."
                        className="w-full min-h-[44px] pl-9 pr-4 rounded-vj-sm border border-vj-border bg-vj-surface-2 text-sm text-vj-text placeholder:text-vj-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vj-cyan"
                    />
                </div>

                {searchResults.length > 0 && (
                    <ul className="space-y-2">
                        {searchResults.map((g) => {
                            const alreadyEditable = effectiveEditableGames.some(
                                (item) => (g.uid && item.gameUid === g.uid) || item.gameSlug === g.slug
                            );
                            const pendingClaim = claims.some(
                                (c) =>
                                    c.status === 'pending' &&
                                    ((g.uid && c.gameUid === g.uid) || c.gameSlug === g.slug)
                            );
                            return (
                                <li
                                    key={`${g.slug}-${g.uid || g.id}`}
                                    className="flex flex-wrap items-center justify-between gap-3 rounded-vj-sm border border-vj-border bg-vj-surface-2 px-4 py-3 text-xs"
                                >
                                    <div className="min-w-0">
                                        <div className="font-bold text-sm text-vj-text truncate">
                                            {g.title}
                                        </div>
                                        <div className="text-vj-muted truncate">
                                            {g.developers.join(', ') || 'Desarrollador no especificado'}
                                        </div>
                                    </div>
                                    {alreadyEditable ? (
                                        <span className="px-2.5 py-1 rounded-vj-sm border border-vj-lime/40 bg-vj-lime/10 text-vj-lime font-bold">
                                            Ya habilitado
                                        </span>
                                    ) : pendingClaim ? (
                                        <span className="px-2.5 py-1 rounded-vj-sm border border-vj-yellow/40 bg-vj-yellow/10 text-vj-yellow font-bold">
                                            En revisión
                                        </span>
                                    ) : (
                                        <button
                                            type="button"
                                            onClick={() => setClaimTargetGame(g)}
                                            className="btn btn-sm btn-outline border-vj-cyan/60 text-vj-cyan hover:bg-vj-cyan hover:text-vj-ink rounded-vj-sm font-bold"
                                        >
                                            Solicitar autoría
                                        </button>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                )}
            </section>

            {/* Edit Requests History */}
            <section className="rounded-vj border border-vj-border bg-vj-surface p-6 space-y-4">
                <h2 className="text-base font-semibold text-vj-text flex items-center gap-2">
                    <FontAwesomeIcon icon={faCodeBranch} className="text-vj-cyan" aria-hidden="true" />
                    <span>Historial de revisiones ({editRequests.length})</span>
                </h2>

                {editRequests.length === 0 ? (
                    <p className="text-xs text-vj-muted py-4">
                        Aún no has enviado cambios a revisión.
                    </p>
                ) : (
                    <ul className="space-y-3">
                        {editRequests.map((req) => {
                            const meta = EDIT_STATUS_META[req.status];
                            const key = `edit:${req.id}`;
                            return (
                                <li
                                    key={req.id}
                                    className="rounded-vj-sm border border-vj-border bg-vj-surface-2 p-4 space-y-2 text-xs"
                                >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <span className="font-bold text-sm text-vj-text">
                                            {req.gameTitle}
                                        </span>
                                        <span className={`px-2 py-0.5 rounded-vj-sm border font-bold ${meta.badgeClass}`}>
                                            {meta.label}
                                        </span>
                                    </div>
                                    {req.changeSummary && (
                                        <p className="text-vj-text-soft">{req.changeSummary}</p>
                                    )}
                                    <div className="flex flex-wrap gap-1.5">
                                        {req.changedFields.map((f) => (
                                            <span key={f} className="px-2 py-0.5 rounded-vj-sm border border-vj-border bg-vj-surface text-vj-muted">
                                                {f}
                                            </span>
                                        ))}
                                    </div>
                                    {req.reviewNotes && (
                                        <p className="text-vj-text-soft border-l-2 border-vj-cyan pl-2.5">
                                            <strong>Moderación:</strong> {req.reviewNotes}
                                        </p>
                                    )}
                                    <div className="flex flex-wrap gap-2 pt-1">
                                        {req.status === 'pending_review' && (
                                            <>
                                                <button
                                                    type="button"
                                                    onClick={() => route(`/game/${req.gameSlug}/edit`)}
                                                    className="btn btn-xs btn-primary rounded-vj-sm font-bold"
                                                >
                                                    Editar
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={busyId === key}
                                                    onClick={() => handleCancelEdit(req.idBigInt, key)}
                                                    className="btn btn-xs btn-ghost text-vj-red gap-1"
                                                >
                                                    <FontAwesomeIcon icon={faTrash} aria-hidden="true" />
                                                    Cancelar
                                                </button>
                                            </>
                                        )}
                                        {req.status === 'rejected' && canEditAssignedGames && (
                                            <button
                                                type="button"
                                                onClick={() => route(`/game/${req.gameSlug}/edit`)}
                                                className="btn btn-xs btn-outline border-vj-cyan text-vj-cyan rounded-vj-sm font-bold"
                                            >
                                                Enviar nueva revisión
                                            </button>
                                        )}
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </section>

            {/* Authorship Claims History */}
            <section className="rounded-vj border border-vj-border bg-vj-surface p-6 space-y-4">
                <h2 className="text-base font-semibold text-vj-text">
                    Mis solicitudes de autoría ({claims.length})
                </h2>

                {claims.length === 0 ? (
                    <p className="text-xs text-vj-muted py-4">
                        No tienes solicitudes de autoría registradas.
                    </p>
                ) : (
                    <ul className="space-y-3">
                        {claims.map((claim) => {
                            const meta = CLAIM_STATUS_META[claim.status];
                            const key = `claim:${claim.id}`;
                            const linkedStudio = claim.linkedStudioUid
                                ? studiosByUid.get(claim.linkedStudioUid)
                                : undefined;
                            return (
                                <li
                                    key={claim.id}
                                    className="rounded-vj-sm border border-vj-border bg-vj-surface-2 p-4 space-y-2 text-xs"
                                >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <span className="font-bold text-sm text-vj-text">
                                            {claim.gameTitle}
                                        </span>
                                        <span className={`px-2 py-0.5 rounded-vj-sm border font-bold ${meta.badgeClass}`}>
                                            {meta.label}
                                        </span>
                                    </div>
                                    <p className="text-vj-text-soft">{claim.message}</p>
                                    {linkedStudio && (
                                        <p className="text-vj-lime font-semibold">
                                            Estudio enlazado: {linkedStudio.name} (@{linkedStudio.handle})
                                        </p>
                                    )}
                                    {claim.reviewNotes && (
                                        <p className="text-vj-text-soft border-l-2 border-vj-cyan pl-2.5">
                                            <strong>Moderación:</strong> {claim.reviewNotes}
                                        </p>
                                    )}
                                    {claim.status === 'pending' && (
                                        <button
                                            type="button"
                                            disabled={busyId === key}
                                            onClick={() => handleCancelClaim(claim.idBigInt, key)}
                                            className="btn btn-xs btn-ghost text-vj-red gap-1"
                                        >
                                            <FontAwesomeIcon icon={faTrash} aria-hidden="true" />
                                            Cancelar solicitud
                                        </button>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                )}
            </section>

            {claimTargetGame && (
                <ClaimAuthorshipModal
                    isOpen={Boolean(claimTargetGame)}
                    game={claimTargetGame}
                    onClose={() => setClaimTargetGame(null)}
                    onSubmit={submitAuthorshipClaim}
                />
            )}

            {editingStudio && (
                <StudioProfileEditorModal
                    isOpen={Boolean(editingStudio)}
                    studio={editingStudio}
                    onClose={() => setEditingStudio(null)}
                    onSave={updateStudioProfile}
                />
            )}
        </div>
    );
};
