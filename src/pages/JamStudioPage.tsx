import { h } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { RoutableProps, route } from 'preact-router';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faArrowRight,
    faEye,
    faGamepad,
    faLayerGroup,
    faPen,
    faPlus,
    faRotateLeft,
    faShieldHalved,
    faSignInAlt,
    faTrash,
    faTriangleExclamation,
} from '@fortawesome/free-solid-svg-icons';
import { PageLayout } from '@/components';
import { useSpacetimeDB } from '@/spacetimedb/connection';
import { useToast, formatFormErrorMessage } from '@/common/components/ui/Toast';
import { prefetchRoute } from '@/utils/routePrefetch';
import { useJamWorkspace } from '@/features/jam/hooks/useJamWorkspace';
import { JAM_TEMPLATES } from '@/features/jam/jamTemplates';
import {
    EVENT_STATUS_LABELS,
    PUBLICATION_STATUS_META,
} from '@/features/jam/components/editor/jamFormStyles';
import type { JamEvent, JamPublicationStatus } from '@/features/jam/types';

type StudioStatusFilter = 'all' | JamPublicationStatus;

const STATUS_FILTERS: ReadonlyArray<{ id: StudioStatusFilter; label: string }> = [
    { id: 'all', label: 'Todas' },
    { id: 'draft', label: 'Borradores' },
    { id: 'pending_review', label: 'En revisión' },
    { id: 'published', label: 'Publicadas' },
    { id: 'rejected', label: 'Rechazadas' },
    { id: 'archived', label: 'Archivadas' },
];

const QUICK_TEMPLATE_IDS = ['ggj-site', 'online-jam', 'charity-jam'] as const;

const JamStudioPage = (_props: RoutableProps) => {
    const { login } = useSpacetimeDB();
    const toast = useToast();
    const {
        identity,
        isAuthenticated,
        isLoading,
        error,
        canCreateJam,
        canModerate,
        myJams,
        allManagedJams,
        organizersByJamId,
        isOwnerOfJam,
        withdrawSubmission,
        deleteOwnDraft,
    } = useJamWorkspace();

    const [statusFilter, setStatusFilter] = useState<StudioStatusFilter>('all');
    const [scope, setScope] = useState<'mine' | 'all'>('mine');
    const [busyJamId, setBusyJamId] = useState<string | null>(null);

    useEffect(() => {
        document.title = 'Estudio de Game Jams | Venezuela Juega';
    }, []);

    const sourceJams = useMemo(
        () => (canModerate && scope === 'all' ? allManagedJams : myJams),
        [canModerate, scope, allManagedJams, myJams]
    );

    const statusCounts = useMemo(() => {
        const counts: Record<string, number> = {
            all: sourceJams.length,
            draft: 0,
            pending_review: 0,
            published: 0,
            rejected: 0,
            archived: 0,
        };
        for (const jam of sourceJams) {
            const st = jam.publicationStatus ?? 'draft';
            if (st in counts) counts[st] += 1;
        }
        return counts;
    }, [sourceJams]);

    const filteredJams = useMemo(() => {
        if (statusFilter === 'all') return sourceJams;
        return sourceJams.filter((jam) => (jam.publicationStatus ?? 'draft') === statusFilter);
    }, [sourceJams, statusFilter]);

    const quickTemplates = useMemo(
        () =>
            QUICK_TEMPLATE_IDS.map((id) => JAM_TEMPLATES.find((t) => t.id === id)).filter(
                (t): t is (typeof JAM_TEMPLATES)[number] => Boolean(t)
            ),
        []
    );

    const resolveRoleBadge = (jam: JamEvent): { label: string; className: string } => {
        if (isOwnerOfJam(jam)) {
            return {
                label: 'Propietario',
                className: 'border-vj-cyan/40 bg-vj-cyan/15 text-vj-cyan',
            };
        }
        if (jam.id && identity) {
            const membership = (organizersByJamId[jam.id] ?? []).find(
                (m) => m.userId.toLowerCase() === identity.toLowerCase()
            );
            if (membership) {
                return {
                    label: membership.role === 'editor' ? 'Editor' : 'Co-organizador',
                    className: 'border-vj-magenta/40 bg-vj-magenta/15 text-vj-magenta',
                };
            }
        }
        if (canModerate) {
            return {
                label: 'Moderador',
                className: 'border-vj-yellow/40 bg-vj-yellow/15 text-vj-yellow',
            };
        }
        return {
            label: 'Equipo',
            className: 'border-vj-border bg-vj-surface-2 text-vj-text-soft',
        };
    };

    const handleWithdraw = async (jam: JamEvent) => {
        if (!jam.id) return;
        setBusyJamId(jam.id);
        try {
            await withdrawSubmission(BigInt(jam.id));
            toast.info(`"${jam.name}" regresó a borrador para que puedas editarla.`);
        } catch (err) {
            toast.error(formatFormErrorMessage(err, 'No se pudo retirar la revisión.'));
        } finally {
            setBusyJamId(null);
        }
    };

    const handleDeleteDraft = async (jam: JamEvent) => {
        if (!jam.id) return;
        const confirmed =
            typeof window === 'undefined' ||
            window.confirm(
                `¿Eliminar definitivamente el borrador "${jam.name}" (${jam.edition})? Esta acción no se puede deshacer.`
            );
        if (!confirmed) return;
        setBusyJamId(jam.id);
        try {
            await deleteOwnDraft(BigInt(jam.id));
            toast.success(`Borrador "${jam.name}" eliminado.`);
        } catch (err) {
            toast.error(formatFormErrorMessage(err, 'No se pudo eliminar el borrador.'));
        } finally {
            setBusyJamId(null);
        }
    };

    if (!isAuthenticated) {
        return (
            <PageLayout backButton={{ onClick: () => route('/jams') }}>
                <section className="max-w-xl mx-auto py-16 text-center space-y-5 rounded-vj border border-vj-border bg-vj-surface p-8">
                    <div className="w-12 h-12 mx-auto rounded-vj-sm border border-vj-yellow/40 bg-vj-yellow/15 text-vj-yellow flex items-center justify-center">
                        <FontAwesomeIcon icon={faLayerGroup} className="text-lg" aria-hidden="true" />
                    </div>
                    <h1 className="text-[length:var(--vj-text-h2)] font-semibold text-vj-text">
                        Estudio de Game Jams
                    </h1>
                    <p className="text-sm text-vj-text-soft leading-relaxed">
                        Inicia sesión con tu cuenta de Venezuela Juega para crear o editar las páginas de tus sedes de la Global Game Jam y otros eventos de la comunidad.
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                        <button
                            type="button"
                            onClick={() => login()}
                            className="min-h-[44px] px-5 rounded-vj-sm bg-vj-yellow text-vj-ink text-sm font-semibold inline-flex items-center gap-2 hover:opacity-90 cursor-pointer"
                        >
                            <FontAwesomeIcon icon={faSignInAlt} className="text-xs" aria-hidden="true" />
                            <span>Iniciar sesión</span>
                        </button>
                        <a
                            href="/jams"
                            onClick={(e) => {
                                e.preventDefault();
                                route('/jams');
                            }}
                            className="min-h-[44px] px-5 rounded-vj-sm border border-vj-border bg-vj-surface-2 hover:border-vj-cyan text-vj-text text-sm font-semibold inline-flex items-center"
                        >
                            Volver a Game Jams
                        </a>
                    </div>
                </section>
            </PageLayout>
        );
    }

    if (!isLoading && !canCreateJam && myJams.length === 0) {
        return (
            <PageLayout backButton={{ onClick: () => route('/jams') }}>
                <section className="max-w-xl mx-auto py-16 text-center space-y-5 rounded-vj border border-vj-border bg-vj-surface p-8">
                    <div className="w-12 h-12 mx-auto rounded-vj-sm border border-vj-cyan/40 bg-vj-cyan/15 text-vj-cyan flex items-center justify-center">
                        <FontAwesomeIcon icon={faShieldHalved} className="text-lg" aria-hidden="true" />
                    </div>
                    <h1 className="text-[length:var(--vj-text-h2)] font-semibold text-vj-text">
                        Acceso para organizadores
                    </h1>
                    <p className="text-sm text-vj-text-soft leading-relaxed">
                        Tu cuenta aún no tiene el rol <strong className="text-vj-text">Organizador de Jam</strong> ni participa en el equipo de una jam registrada. Si organizas una sede de la Global Game Jam o un evento en Venezuela, solicita acceso al equipo de Venezuela Juega.
                    </p>
                    <a
                        href="/jams"
                        onClick={(e) => {
                            e.preventDefault();
                            route('/jams');
                        }}
                        className="min-h-[44px] px-5 rounded-vj-sm border border-vj-border bg-vj-surface-2 hover:border-vj-yellow text-vj-text text-sm font-semibold inline-flex items-center gap-2"
                    >
                        <span>Explorar Game Jams</span>
                        <FontAwesomeIcon icon={faArrowRight} className="text-xs" aria-hidden="true" />
                    </a>
                </section>
            </PageLayout>
        );
    }

    return (
        <PageLayout backButton={{ onClick: () => route('/jams') }}>
            <div className="space-y-8">
                {/* Cabecera */}
                <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                    <div className="space-y-2 max-w-2xl">
                        <h1 className="text-[length:var(--vj-text-display)] font-semibold text-vj-text leading-[1.08] tracking-tight">
                            Estudio de Game Jams
                        </h1>
                        <p className="text-sm sm:text-base text-vj-text-soft leading-relaxed">
                            Gestiona borradores, segmentos visuales y sedes de tus jams. Cada cambio pasa por moderación antes de actualizar la versión pública en vivo.
                        </p>
                    </div>

                    {canCreateJam && (
                        <a
                            href="/jams/new"
                            onMouseEnter={() => prefetchRoute('/jams/new')}
                            onFocus={() => prefetchRoute('/jams/new')}
                            onClick={(e) => {
                                e.preventDefault();
                                route('/jams/new');
                            }}
                            className="min-h-[44px] px-5 rounded-vj-sm bg-vj-yellow text-vj-ink text-sm font-semibold inline-flex items-center justify-center gap-2 hover:opacity-90 shrink-0 transition-opacity"
                        >
                            <FontAwesomeIcon icon={faPlus} className="text-xs" aria-hidden="true" />
                            <span>Crear Game Jam</span>
                        </a>
                    )}
                </header>

                {/* Accesos rápidos a plantillas */}
                {canCreateJam && (
                    <section aria-labelledby="quick-templates-title" className="space-y-3">
                        <h2 id="quick-templates-title" className="text-xs font-bold text-vj-text-soft tracking-[0.01em]">
                            Empezar rápido con una plantilla
                        </h2>
                        <div className="grid gap-3 md:grid-cols-3">
                            {quickTemplates.map((tpl) => (
                                <a
                                    key={tpl.id}
                                    href={`/jams/new?template=${tpl.id}`}
                                    onMouseEnter={() => prefetchRoute('/jams/new')}
                                    onFocus={() => prefetchRoute('/jams/new')}
                                    onClick={(e) => {
                                        e.preventDefault();
                                        route(`/jams/new?template=${tpl.id}`);
                                    }}
                                    className="group rounded-vj border border-vj-border bg-vj-surface hover:border-vj-yellow p-4 flex flex-col gap-2 transition-colors"
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="inline-flex items-center px-2 py-0.5 rounded-vj-sm bg-vj-bg-deep border border-vj-hairline text-xs font-semibold text-vj-cyan">
                                            {tpl.badge}
                                        </span>
                                        <FontAwesomeIcon
                                            icon={faArrowRight}
                                            className="text-xs text-vj-muted group-hover:text-vj-yellow transition-colors"
                                            aria-hidden="true"
                                        />
                                    </div>
                                    <p className="text-sm font-semibold text-vj-text">{tpl.name}</p>
                                    <p className="text-xs text-vj-text-soft leading-relaxed">{tpl.subtitle}</p>
                                </a>
                            ))}
                        </div>
                    </section>
                )}

                {error && (
                    <div
                        role="alert"
                        className="rounded-vj border border-vj-red/45 bg-vj-red/10 p-4 text-sm text-vj-red"
                    >
                        {error}
                    </div>
                )}

                {/* Filtros de estado y alcance */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-vj-border pb-4">
                    <div
                        className="flex items-center gap-2 overflow-x-auto scrollbar-hide"
                        role="group"
                        aria-label="Filtrar por estado editorial"
                    >
                        {STATUS_FILTERS.map((filter) => {
                            const active = statusFilter === filter.id;
                            return (
                                <button
                                    key={filter.id}
                                    type="button"
                                    aria-pressed={active}
                                    onClick={() => setStatusFilter(filter.id)}
                                    className={`min-h-[40px] px-3.5 rounded-vj-sm border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                                        active
                                            ? 'bg-vj-yellow text-vj-ink border-vj-yellow'
                                            : 'bg-vj-surface-2 text-vj-text-soft border-vj-border hover:border-vj-cyan hover:text-vj-text'
                                    }`}
                                >
                                    <span>{filter.label}</span>
                                    <span className="font-mono opacity-80">
                                        ({statusCounts[filter.id] ?? 0})
                                    </span>
                                </button>
                            );
                        })}
                    </div>

                    {canModerate && (
                        <div
                            className="inline-flex rounded-vj-sm border border-vj-border bg-vj-bg-deep p-1 gap-1 shrink-0"
                            role="group"
                            aria-label="Alcance de jams visibles"
                        >
                            <button
                                type="button"
                                aria-pressed={scope === 'mine'}
                                onClick={() => setScope('mine')}
                                className={`min-h-[36px] px-3 rounded-vj-sm text-xs font-semibold cursor-pointer transition-colors ${
                                    scope === 'mine'
                                        ? 'bg-vj-surface-2 text-vj-text border border-vj-border'
                                        : 'text-vj-muted hover:text-vj-text'
                                }`}
                            >
                                Solo mis jams
                            </button>
                            <button
                                type="button"
                                aria-pressed={scope === 'all'}
                                onClick={() => setScope('all')}
                                className={`min-h-[36px] px-3 rounded-vj-sm text-xs font-semibold cursor-pointer transition-colors ${
                                    scope === 'all'
                                        ? 'bg-vj-surface-2 text-vj-text border border-vj-border'
                                        : 'text-vj-muted hover:text-vj-text'
                                }`}
                            >
                                Todas las jams del sitio
                            </button>
                        </div>
                    )}
                </div>

                {/* Listado */}
                {isLoading && sourceJams.length === 0 ? (
                    <div className="grid gap-4 md:grid-cols-2" aria-label="Cargando tus Game Jams">
                        {[0, 1].map((idx) => (
                            <div
                                key={idx}
                                className="h-48 rounded-vj border border-vj-hairline bg-vj-surface animate-pulse motion-reduce:animate-none"
                            />
                        ))}
                    </div>
                ) : filteredJams.length === 0 ? (
                    <div className="rounded-vj border border-vj-hairline bg-vj-surface py-16 px-6 text-center space-y-4">
                        <FontAwesomeIcon icon={faGamepad} className="text-3xl text-vj-muted" aria-hidden="true" />
                        <div className="space-y-1">
                            <h2 className="text-lg font-semibold text-vj-text">
                                {sourceJams.length === 0
                                    ? 'Aún no tienes Game Jams registradas'
                                    : 'No hay jams en este estado'}
                            </h2>
                            <p className="text-sm text-vj-text-soft max-w-md mx-auto">
                                {sourceJams.length === 0
                                    ? 'Crea tu primera página a partir de una plantilla y envíala a moderación cuando esté lista.'
                                    : 'Prueba cambiando el filtro de estado editorial o el alcance.'}
                            </p>
                        </div>
                        {canCreateJam && sourceJams.length === 0 && (
                            <a
                                href="/jams/new"
                                onClick={(e) => {
                                    e.preventDefault();
                                    route('/jams/new');
                                }}
                                className="min-h-[44px] px-5 rounded-vj-sm bg-vj-yellow text-vj-ink text-sm font-semibold inline-flex items-center gap-2 hover:opacity-90"
                            >
                                <FontAwesomeIcon icon={faPlus} className="text-xs" aria-hidden="true" />
                                <span>Crear primera Game Jam</span>
                            </a>
                        )}
                    </div>
                ) : (
                    <div className="grid gap-4 md:grid-cols-2">
                        {filteredJams.map((jam) => {
                            const pubStatus = jam.publicationStatus ?? 'draft';
                            const pubMeta = PUBLICATION_STATUS_META[pubStatus] ?? PUBLICATION_STATUS_META.draft;
                            const roleBadge = resolveRoleBadge(jam);
                            const canDelete =
                                Boolean(jam.id) &&
                                isOwnerOfJam(jam) &&
                                !jam.isPublished &&
                                (pubStatus === 'draft' || pubStatus === 'rejected');
                            const isBusy = Boolean(jam.id && busyJamId === jam.id);
                            const editPath = `/jam/${jam.slug}/${jam.edition}/edit`;
                            const previewPath = `/jam/${jam.slug}/${jam.edition}?preview=draft`;
                            const publicPath = `/jam/${jam.slug}/${jam.edition}`;

                            return (
                                <article
                                    key={jam.id || jam.slugEditionKey || `${jam.slug}-${jam.edition}`}
                                    className="rounded-vj border border-vj-border bg-vj-surface p-5 flex flex-col gap-4"
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0 space-y-1">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span
                                                    className={`inline-flex items-center px-2 py-0.5 rounded-vj-sm border text-xs font-semibold ${pubMeta.badgeClass}`}
                                                >
                                                    {pubMeta.label}
                                                </span>
                                                {jam.isPublished && (
                                                    <span className="inline-flex items-center px-2 py-0.5 rounded-vj-sm border border-vj-lime/45 bg-vj-lime/15 text-xs font-semibold text-vj-lime">
                                                        En vivo
                                                    </span>
                                                )}
                                                <span
                                                    className={`inline-flex items-center px-2 py-0.5 rounded-vj-sm border text-xs font-semibold ${roleBadge.className}`}
                                                >
                                                    {roleBadge.label}
                                                </span>
                                            </div>

                                            <h3 className="text-lg font-semibold text-vj-text truncate">
                                                {jam.name}
                                            </h3>
                                            <p className="text-xs font-mono text-vj-muted truncate">
                                                /jam/{jam.slug}/{jam.edition} · {EVENT_STATUS_LABELS[jam.status] ?? jam.status}
                                            </p>
                                        </div>
                                    </div>

                                    {jam.tagline && (
                                        <p className="text-sm text-vj-text-soft line-clamp-2">
                                            {jam.tagline}
                                        </p>
                                    )}

                                    {pubStatus === 'rejected' && jam.reviewNotes && (
                                        <div
                                            role="alert"
                                            className="rounded-vj-sm border border-vj-red/45 bg-vj-red/10 p-3 space-y-1"
                                        >
                                            <p className="text-xs font-bold text-vj-red inline-flex items-center gap-1.5">
                                                <FontAwesomeIcon icon={faTriangleExclamation} aria-hidden="true" />
                                                <span>Observaciones de moderación</span>
                                            </p>
                                            <p className="text-xs text-vj-text leading-relaxed">
                                                {jam.reviewNotes}
                                            </p>
                                        </div>
                                    )}

                                    <div className="mt-auto pt-3 border-t border-vj-hairline flex flex-wrap items-center gap-2">
                                        <a
                                            href={editPath}
                                            onMouseEnter={() => prefetchRoute(editPath)}
                                            onFocus={() => prefetchRoute(editPath)}
                                            onClick={(e) => {
                                                e.preventDefault();
                                                route(editPath);
                                            }}
                                            className="min-h-[40px] px-3.5 rounded-vj-sm bg-vj-yellow text-vj-ink text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90"
                                        >
                                            <FontAwesomeIcon icon={faPen} className="text-xs" aria-hidden="true" />
                                            <span>Editar</span>
                                        </a>

                                        <a
                                            href={previewPath}
                                            onMouseEnter={() => prefetchRoute(publicPath)}
                                            onFocus={() => prefetchRoute(publicPath)}
                                            onClick={(e) => {
                                                e.preventDefault();
                                                route(previewPath);
                                            }}
                                            className="min-h-[40px] px-3.5 rounded-vj-sm border border-vj-border bg-vj-surface-2 hover:border-vj-cyan text-vj-text text-xs font-semibold inline-flex items-center gap-1.5"
                                        >
                                            <FontAwesomeIcon icon={faEye} className="text-xs" aria-hidden="true" />
                                            <span>Vista previa</span>
                                        </a>

                                        {jam.isPublished && (
                                            <a
                                                href={publicPath}
                                                onMouseEnter={() => prefetchRoute(publicPath)}
                                                onFocus={() => prefetchRoute(publicPath)}
                                                onClick={(e) => {
                                                    e.preventDefault();
                                                    route(publicPath);
                                                }}
                                                className="min-h-[40px] px-3.5 rounded-vj-sm border border-vj-border bg-vj-bg-deep hover:border-vj-lime text-vj-lime text-xs font-semibold inline-flex items-center gap-1.5"
                                            >
                                                <span>Ver publicada</span>
                                                <FontAwesomeIcon icon={faArrowRight} className="text-xs" aria-hidden="true" />
                                            </a>
                                        )}

                                        {pubStatus === 'pending_review' && jam.id && (
                                            <button
                                                type="button"
                                                disabled={isBusy}
                                                onClick={() => void handleWithdraw(jam)}
                                                className="min-h-[40px] px-3.5 rounded-vj-sm border border-vj-yellow/50 bg-vj-yellow/10 text-vj-yellow text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-vj-yellow/20 cursor-pointer disabled:opacity-50"
                                            >
                                                <FontAwesomeIcon icon={faRotateLeft} className="text-xs" aria-hidden="true" />
                                                <span>Retirar revisión</span>
                                            </button>
                                        )}

                                        {canDelete && (
                                            <button
                                                type="button"
                                                disabled={isBusy}
                                                onClick={() => void handleDeleteDraft(jam)}
                                                className="min-h-[40px] px-3.5 rounded-vj-sm border border-vj-red/45 bg-vj-red/10 text-vj-red text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-vj-red/20 cursor-pointer disabled:opacity-50 ml-auto"
                                            >
                                                <FontAwesomeIcon icon={faTrash} className="text-xs" aria-hidden="true" />
                                                <span>Eliminar borrador</span>
                                            </button>
                                        )}
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                )}
            </div>
        </PageLayout>
    );
};

export default JamStudioPage;
