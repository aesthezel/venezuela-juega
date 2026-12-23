import { useMemo, useState } from 'preact/hooks';
import { RoutableProps, route } from 'preact-router';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faArrowLeft,
    faRightToBracket,
    faShieldHalved,
    faTriangleExclamation,
} from '@fortawesome/free-solid-svg-icons';
import { Game } from '@/types';
import { LoadingSpinner, PageLayout } from '@/components';
import { useSpacetimeDB } from '@/spacetimedb/connection';
import {
    ClaimAuthorshipModal,
    DeveloperGameEditorForm,
    useDeveloperWorkspace,
} from '@/features/developer';

interface GameEditPageProps extends RoutableProps {
    gameSlug?: string;
    games?: Game[];
}

const GameEditPage = ({ gameSlug, games = [] }: GameEditPageProps) => {
    const normalizedSlug = useMemo(() => {
        if (!gameSlug) return '';
        try {
            return decodeURIComponent(gameSlug).trim().toLowerCase();
        } catch {
            return gameSlug.trim().toLowerCase();
        }
    }, [gameSlug]);

    const { isAuthenticated, isAuthConfigured, login } = useSpacetimeDB();
    const {
        catalogRecordsReady,
        canEditAssignedGames,
        findEditAccessForGame,
        findPendingEditForGame,
        findAssignedCatalogRowForGame,
        submitAuthorshipClaim,
        submitGameEdit,
        cancelGameEdit,
    } = useDeveloperWorkspace({ includeCatalogRecords: true });

    const [claimModalOpen, setClaimModalOpen] = useState(false);

    const game = useMemo(
        () => (normalizedSlug ? games.find((g) => g.slug.toLowerCase() === normalizedSlug) || null : null),
        [normalizedSlug, games]
    );

    if (!game) {
        return (
            <PageLayout>
                <div className="max-w-xl mx-auto py-16 text-center space-y-4">
                    <h1 className="text-[length:var(--vj-text-h2)] font-semibold text-vj-text">
                        Juego no encontrado
                    </h1>
                    <p className="text-sm text-vj-text-soft">
                        No encontramos un juego con el identificador solicitado.
                    </p>
                    <button
                        type="button"
                        onClick={() => route('/games')}
                        className="btn btn-primary rounded-vj-sm text-xs font-bold gap-2"
                    >
                        <FontAwesomeIcon icon={faArrowLeft} aria-hidden="true" />
                        Volver al catálogo
                    </button>
                </div>
            </PageLayout>
        );
    }

    if (!isAuthenticated) {
        return (
            <PageLayout backButton={{ onClick: () => route(`/game/${game.slug}`) }}>
                <div className="max-w-xl mx-auto py-16 text-center space-y-5">
                    <div className="mx-auto w-16 h-16 rounded-vj bg-vj-cyan/15 border border-vj-cyan/40 flex items-center justify-center text-vj-cyan">
                        <FontAwesomeIcon icon={faShieldHalved} size="xl" aria-hidden="true" />
                    </div>
                    <h1 className="text-[length:var(--vj-text-h2)] font-semibold text-vj-text">
                        Inicia sesión para editar {game.title}
                    </h1>
                    <p className="text-sm text-vj-text-soft">
                        La edición de fichas está disponible para desarrolladores verificados con cuenta en Venezuela Juega.
                    </p>
                    <button
                        type="button"
                        onClick={() => login()}
                        disabled={!isAuthConfigured}
                        className="btn btn-primary rounded-vj-sm font-bold gap-2 px-8"
                    >
                        <FontAwesomeIcon icon={faRightToBracket} aria-hidden="true" />
                        Iniciar sesión
                    </button>
                </div>
            </PageLayout>
        );
    }

    const editAccess = findEditAccessForGame(game);
    const pendingEdit = findPendingEditForGame(game);
    const assignedCatalogRow = findAssignedCatalogRowForGame(game);

    if (!editAccess) {
        return (
            <PageLayout backButton={{ onClick: () => route(`/game/${game.slug}`) }}>
                <div className="max-w-xl mx-auto py-16 text-center space-y-5">
                    <div className="mx-auto w-16 h-16 rounded-vj bg-vj-yellow/15 border border-vj-yellow/40 flex items-center justify-center text-vj-yellow">
                        <FontAwesomeIcon icon={faShieldHalved} size="xl" aria-hidden="true" />
                    </div>
                    <h1 className="text-[length:var(--vj-text-h2)] font-semibold text-vj-text">
                        No tienes autoría asignada en {game.title}
                    </h1>
                    <p className="text-sm text-vj-text-soft">
                        Solicita autoría para que el equipo de moderación te habilite como desarrollador de este juego.
                    </p>
                    <div className="flex flex-wrap justify-center gap-3">
                        <button
                            type="button"
                            onClick={() => setClaimModalOpen(true)}
                            className="btn btn-primary rounded-vj-sm text-xs font-bold gap-2"
                        >
                            <FontAwesomeIcon icon={faShieldHalved} aria-hidden="true" />
                            Solicitar autoría
                        </button>
                        <button
                            type="button"
                            onClick={() => route(`/game/${game.slug}`)}
                            className="btn btn-outline border-vj-border rounded-vj-sm text-xs font-bold"
                        >
                            Volver a la ficha
                        </button>
                    </div>
                </div>
                <ClaimAuthorshipModal
                    isOpen={claimModalOpen}
                    game={game}
                    onClose={() => setClaimModalOpen(false)}
                    onSubmit={submitAuthorshipClaim}
                />
            </PageLayout>
        );
    }

    if (!canEditAssignedGames) {
        return (
            <PageLayout backButton={{ onClick: () => route(`/game/${game.slug}`) }}>
                <div className="max-w-xl mx-auto py-16 text-center space-y-4">
                    <h1 className="text-[length:var(--vj-text-h2)] font-semibold text-vj-text">
                        Permiso de edición no activo
                    </h1>
                    <p className="text-sm text-vj-text-soft">
                        Tienes el juego asignado, pero tu permiso <code className="font-mono text-vj-cyan">developer_edit_assigned_games</code> no está habilitado actualmente. Contacta a moderación.
                    </p>
                    <button
                        type="button"
                        onClick={() => route(`/game/${game.slug}`)}
                        className="btn btn-primary rounded-vj-sm text-xs font-bold"
                    >
                        Volver a la ficha
                    </button>
                </div>
            </PageLayout>
        );
    }

    if (!catalogRecordsReady) {
        return (
            <PageLayout backButton={{ onClick: () => route(`/game/${game.slug}`) }}>
                <div className="py-20 flex flex-col items-center gap-4">
                    <LoadingSpinner />
                    <p className="text-xs text-vj-muted">Cargando ficha editable desde el servidor…</p>
                </div>
            </PageLayout>
        );
    }

    if (!assignedCatalogRow) {
        return (
            <PageLayout backButton={{ onClick: () => route(`/game/${game.slug}`) }}>
                <div className="max-w-xl mx-auto py-16 text-center space-y-4">
                    <div className="mx-auto w-14 h-14 rounded-vj bg-vj-yellow/15 border border-vj-yellow/40 flex items-center justify-center text-vj-yellow">
                        <FontAwesomeIcon icon={faTriangleExclamation} size="lg" aria-hidden="true" />
                    </div>
                    <h1 className="text-[length:var(--vj-text-h2)] font-semibold text-vj-text">
                        Ficha aún no sincronizada en caché
                    </h1>
                    <p className="text-sm text-vj-text-soft">
                        Este juego todavía no aparece en la caché interna del catálogo. Pide a un administrador ejecutar un Pull desde Google Sheets para habilitar su edición.
                    </p>
                    <button
                        type="button"
                        onClick={() => route(`/game/${game.slug}`)}
                        className="btn btn-primary rounded-vj-sm text-xs font-bold"
                    >
                        Volver a la ficha
                    </button>
                </div>
            </PageLayout>
        );
    }

    return (
        <PageLayout backButton={{ onClick: () => route(`/game/${game.slug}`) }}>
            <div className="max-w-4xl mx-auto pb-16 space-y-6">
                <header className="space-y-2 border-b border-vj-border/60 pb-5">
                    <span className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.01em] text-vj-cyan">
                        <FontAwesomeIcon icon={faShieldHalved} aria-hidden="true" />
                        <span>
                            {editAccess.source === 'studio' && editAccess.studioName
                                ? `Edición de Desarrollador · vía ${editAccess.studioName}`
                                : 'Edición de Desarrollador'}
                        </span>
                    </span>
                    <h1 className="text-[length:var(--vj-text-display)] font-semibold text-vj-text leading-[1.08] tracking-tight">
                        {game.title}
                    </h1>
                    <p className="text-sm text-vj-text-soft">
                        Los cambios que envíes serán revisados por moderación y aplicados en la caché del catálogo antes de actualizar el Excel oficial.
                    </p>
                </header>

                <DeveloperGameEditorForm
                    key={`${assignedCatalogRow.id}:${pendingEdit?.id ?? 'new'}:${pendingEdit?.updatedAtMs ?? 0}`}
                    game={game}
                    baseRecord={assignedCatalogRow.workingRecord}
                    pendingEdit={pendingEdit}
                    onSubmit={submitGameEdit}
                    onCancelPending={cancelGameEdit}
                    onSubmitted={() => route('/profile?tab=developer')}
                />
            </div>
        </PageLayout>
    );
};

export default GameEditPage;
