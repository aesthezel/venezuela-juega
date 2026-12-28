import { h } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { RoutableProps, route } from 'preact-router';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faArrowLeft,
    faLayerGroup,
    faShieldHalved,
    faSignInAlt,
} from '@fortawesome/free-solid-svg-icons';
import { PageLayout } from '@/components';
import { useSpacetimeDB } from '@/spacetimedb/connection';
import { useToast, formatFormErrorMessage } from '@/common/components/ui/Toast';
import type { JamSettingRow } from '@/types';
import type { JamGameData } from '@/features/jam/resolveJamGames';
import { resolveJamBySlugAndEdition } from '@/features/jam/jamMapper';
import { useJamWorkspace } from '@/features/jam/hooks/useJamWorkspace';
import {
    JAM_TEMPLATES,
    buildJamDraftFromEvent,
    buildJamDraftFromTemplate,
    type JamEditorFormState,
    type JamMutationInput,
    type JamTemplateId,
} from '@/features/jam/jamTemplates';
import JamEditorWorkspace from '@/features/jam/components/editor/JamEditorWorkspace';

interface JamEditorPageProps extends RoutableProps {
    jamName?: string;
    edition?: string;
    jamGames?: JamGameData[];
    jamSettings?: JamSettingRow[];
}

function readInitialTemplateParam(): JamTemplateId {
    if (typeof window === 'undefined') return 'ggj-site';
    const raw = new URLSearchParams(window.location.search).get('template');
    const match = JAM_TEMPLATES.find((t) => t.id === raw);
    return match ? match.id : 'ggj-site';
}

const JamEditorPage = ({
    jamName,
    edition,
    jamGames = [],
    jamSettings = [],
}: JamEditorPageProps) => {
    const { login } = useSpacetimeDB();
    const toast = useToast();
    const {
        isAuthenticated,
        isLoading,
        error,
        canCreateJam,
        canModerate,
        allManagedJams,
        organizersByJamId,
        profilesById,
        canEditJam,
        canManageOrganizersForJam,
        createJam,
        updateJam,
        withdrawSubmission,
        discardWorkingChanges,
        addOrganizer,
        removeOrganizer,
    } = useJamWorkspace();

    const isCreateMode = !jamName;
    const [selectedTemplate, setSelectedTemplate] = useState<JamTemplateId>(() =>
        readInitialTemplateParam()
    );
    const [form, setForm] = useState<JamEditorFormState>(() =>
        isCreateMode
            ? buildJamDraftFromTemplate(readInitialTemplateParam())
            : buildJamDraftFromTemplate('blank')
    );
    const [isSaving, setIsSaving] = useState(false);

    const loadedJamKeyRef = useRef<string | null>(null);
    const isDirtyRef = useRef(false);

    const targetJam = useMemo(() => {
        if (isCreateMode || !jamName) return undefined;
        return resolveJamBySlugAndEdition(allManagedJams, jamName, edition);
    }, [isCreateMode, jamName, edition, allManagedJams]);

    useEffect(() => {
        document.title = isCreateMode
            ? 'Nueva Game Jam | Estudio Venezuela Juega'
            : `Editar ${targetJam?.name || jamName || 'Game Jam'} | Venezuela Juega`;
    }, [isCreateMode, targetJam?.name, jamName]);

    // Inicializar plantilla en modo creación si cambia la ruta a /jams/new
    useEffect(() => {
        if (!isCreateMode) return;
        const tpl = readInitialTemplateParam();
        loadedJamKeyRef.current = null;
        isDirtyRef.current = false;
        setSelectedTemplate(tpl);
        setForm(buildJamDraftFromTemplate(tpl));
    }, [isCreateMode]);

    // Hidratar formulario al cargar la jam en modo edición sin pisar cambios locales
    useEffect(() => {
        if (isCreateMode || !targetJam) return;
        const jamIdentityKey = targetJam.id || targetJam.slugEditionKey || `${targetJam.slug}::${targetJam.edition}`;
        if (loadedJamKeyRef.current !== jamIdentityKey) {
            loadedJamKeyRef.current = jamIdentityKey;
            isDirtyRef.current = false;
            setForm(buildJamDraftFromEvent(targetJam));
        } else if (!isDirtyRef.current) {
            setForm(buildJamDraftFromEvent(targetJam));
        }
    }, [isCreateMode, targetJam]);

    const handleFormChange = (next: JamEditorFormState) => {
        isDirtyRef.current = true;
        setForm(next);
    };

    const handleSelectTemplate = (templateId: JamTemplateId) => {
        if (isDirtyRef.current) {
            const proceed =
                typeof window === 'undefined' ||
                window.confirm(
                    'Al cambiar de plantilla se reemplazarán los campos y segmentos actuales del borrador. ¿Continuar?'
                );
            if (!proceed) return;
        }
        isDirtyRef.current = false;
        setSelectedTemplate(templateId);
        setForm(buildJamDraftFromTemplate(templateId));
    };

    const handleSave = async (payload: JamMutationInput) => {
        setIsSaving(true);
        try {
            if (isCreateMode) {
                await createJam(payload);
                isDirtyRef.current = false;
                if (payload.publishNow) {
                    toast.success(`"${payload.name}" creada y publicada en vivo.`);
                } else if (payload.submitForReview) {
                    toast.success(`"${payload.name}" creada y enviada a moderación.`);
                } else {
                    toast.success(`Borrador "${payload.name}" creado.`);
                }
                route(`/jam/${payload.slug}/${payload.edition}/edit`);
                return;
            }

            if (!targetJam?.id) {
                throw new Error('No se encontró el identificador de esta Game Jam en SpacetimeDB.');
            }
            await updateJam(BigInt(targetJam.id), payload);
            isDirtyRef.current = false;
            if (payload.publishNow) {
                toast.success('Cambios guardados y publicados en vivo.');
            } else if (payload.submitForReview) {
                toast.success('Cambios enviados a moderación. La versión pública no cambiará hasta su aprobación.');
            } else {
                toast.success('Borrador guardado correctamente.');
            }
        } catch (err) {
            const message = formatFormErrorMessage(err, 'No se pudo guardar la Game Jam.');
            toast.error(message);
            throw new Error(message);
        } finally {
            setIsSaving(false);
        }
    };

    const handleWithdraw = async () => {
        if (!targetJam?.id) return;
        setIsSaving(true);
        try {
            await withdrawSubmission(BigInt(targetJam.id));
            toast.info('La jam volvió a borrador para seguir editándola.');
        } catch (err) {
            toast.error(formatFormErrorMessage(err, 'No se pudo retirar la revisión.'));
        } finally {
            setIsSaving(false);
        }
    };

    const handleDiscard = async () => {
        if (!targetJam?.id) return;
        const confirmed =
            typeof window === 'undefined' ||
            window.confirm(
                '¿Descartar todos los cambios sin publicar y restaurar la última versión aprobada en vivo?'
            );
        if (!confirmed) return;
        setIsSaving(true);
        try {
            await discardWorkingChanges(BigInt(targetJam.id));
            isDirtyRef.current = false;
            toast.info('Cambios locales descartados.');
        } catch (err) {
            toast.error(formatFormErrorMessage(err, 'No se pudieron descartar los cambios.'));
        } finally {
            setIsSaving(false);
        }
    };

    const handleAddOrganizer = async (userIdHex: string, role: 'co_organizer' | 'editor') => {
        if (!targetJam?.id) return;
        try {
            await addOrganizer(BigInt(targetJam.id), userIdHex, role);
            toast.success('Integrante agregado al equipo de esta jam.');
        } catch (err) {
            const message = formatFormErrorMessage(err, 'No se pudo agregar al integrante.');
            toast.error(message);
            throw new Error(message);
        }
    };

    const handleRemoveOrganizer = async (userIdHex: string) => {
        if (!targetJam?.id) return;
        try {
            await removeOrganizer(BigInt(targetJam.id), userIdHex);
            toast.info('Integrante removido del equipo.');
        } catch (err) {
            const message = formatFormErrorMessage(err, 'No se pudo remover al integrante.');
            toast.error(message);
            throw new Error(message);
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
                        Inicia sesión para editar
                    </h1>
                    <p className="text-sm text-vj-text-soft leading-relaxed">
                        Necesitas una cuenta autenticada en Venezuela Juega para crear o editar páginas de Game Jams.
                    </p>
                    <button
                        type="button"
                        onClick={() => login()}
                        className="min-h-[44px] px-5 rounded-vj-sm bg-vj-yellow text-vj-ink text-sm font-semibold inline-flex items-center gap-2 hover:opacity-90 cursor-pointer"
                    >
                        <FontAwesomeIcon icon={faSignInAlt} className="text-xs" aria-hidden="true" />
                        <span>Iniciar sesión</span>
                    </button>
                </section>
            </PageLayout>
        );
    }

    if (isCreateMode && !isLoading && !canCreateJam) {
        return (
            <PageLayout backButton={{ onClick: () => route('/jams') }}>
                <section className="max-w-xl mx-auto py-16 text-center space-y-5 rounded-vj border border-vj-border bg-vj-surface p-8">
                    <div className="w-12 h-12 mx-auto rounded-vj-sm border border-vj-cyan/40 bg-vj-cyan/15 text-vj-cyan flex items-center justify-center">
                        <FontAwesomeIcon icon={faShieldHalved} className="text-lg" aria-hidden="true" />
                    </div>
                    <h1 className="text-[length:var(--vj-text-h2)] font-semibold text-vj-text">
                        Sin permiso para crear Game Jams
                    </h1>
                    <p className="text-sm text-vj-text-soft leading-relaxed">
                        Para crear nuevas páginas de sedes o jams necesitas el rol <strong className="text-vj-text">Organizador de Jam</strong>.
                    </p>
                    <a
                        href="/jams"
                        onClick={(e) => {
                            e.preventDefault();
                            route('/jams');
                        }}
                        className="min-h-[44px] px-5 rounded-vj-sm border border-vj-border bg-vj-surface-2 hover:border-vj-yellow text-vj-text text-sm font-semibold inline-flex items-center gap-2"
                    >
                        <FontAwesomeIcon icon={faArrowLeft} className="text-xs" aria-hidden="true" />
                        <span>Volver a Game Jams</span>
                    </a>
                </section>
            </PageLayout>
        );
    }

    if (!isCreateMode && isLoading && !targetJam) {
        return (
            <PageLayout backButton={{ onClick: () => route('/jams/studio') }}>
                <div className="space-y-4 animate-pulse motion-reduce:animate-none" aria-label="Cargando editor de Game Jam">
                    <div className="h-32 rounded-vj border border-vj-hairline bg-vj-surface" />
                    <div className="h-96 rounded-vj border border-vj-hairline bg-vj-surface" />
                </div>
            </PageLayout>
        );
    }

    if (!isCreateMode && !targetJam) {
        return (
            <PageLayout backButton={{ onClick: () => route('/jams/studio') }}>
                <section className="max-w-xl mx-auto py-16 text-center space-y-5 rounded-vj border border-vj-border bg-vj-surface p-8">
                    <h1 className="text-[length:var(--vj-text-h2)] font-semibold text-vj-text">
                        Game Jam no encontrada
                    </h1>
                    <p className="text-sm text-vj-text-soft leading-relaxed">
                        No encontramos <code className="font-mono text-vj-text">{jamName}{edition ? `/${edition}` : ''}</code> en tus jams editables{error ? ` (${error})` : ''}.
                    </p>
                    <a
                        href="/jams/studio"
                        onClick={(e) => {
                            e.preventDefault();
                            route('/jams/studio');
                        }}
                        className="min-h-[44px] px-5 rounded-vj-sm bg-vj-yellow text-vj-ink text-sm font-semibold inline-flex items-center gap-2 hover:opacity-90"
                    >
                        <FontAwesomeIcon icon={faArrowLeft} className="text-xs" aria-hidden="true" />
                        <span>Ir a Mis Jams</span>
                    </a>
                </section>
            </PageLayout>
        );
    }

    if (!isCreateMode && targetJam && !canEditJam(targetJam)) {
        return (
            <PageLayout backButton={{ onClick: () => route('/jams/studio') }}>
                <section className="max-w-xl mx-auto py-16 text-center space-y-5 rounded-vj border border-vj-border bg-vj-surface p-8">
                    <div className="w-12 h-12 mx-auto rounded-vj-sm border border-vj-red/45 bg-vj-red/10 text-vj-red flex items-center justify-center">
                        <FontAwesomeIcon icon={faShieldHalved} className="text-lg" aria-hidden="true" />
                    </div>
                    <h1 className="text-[length:var(--vj-text-h2)] font-semibold text-vj-text">
                        No tienes permisos para editar esta jam
                    </h1>
                    <p className="text-sm text-vj-text-soft">
                        Solo la persona propietaria, sus co-organizadores o moderadores pueden modificar esta página.
                    </p>
                    <a
                        href="/jams/studio"
                        onClick={(e) => {
                            e.preventDefault();
                            route('/jams/studio');
                        }}
                        className="min-h-[44px] px-5 rounded-vj-sm border border-vj-border bg-vj-surface-2 hover:border-vj-yellow text-vj-text text-sm font-semibold inline-flex items-center gap-2"
                    >
                        <FontAwesomeIcon icon={faArrowLeft} className="text-xs" aria-hidden="true" />
                        <span>Volver al Estudio</span>
                    </a>
                </section>
            </PageLayout>
        );
    }

    const jamOrganizers = targetJam?.id ? organizersByJamId[targetJam.id] ?? [] : [];

    return (
        <PageLayout>
            <div className="space-y-6">
                {error && (
                    <div
                        role="alert"
                        className="rounded-vj border border-vj-red/45 bg-vj-red/10 p-4 text-sm text-vj-red"
                    >
                        {error}
                    </div>
                )}

                {isCreateMode && (
                    <section
                        aria-label="Seleccionar plantilla inicial"
                        className="rounded-vj border border-vj-border bg-vj-surface p-4 space-y-3"
                    >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-xs font-bold text-vj-text-soft tracking-[0.01em]">
                                Plantilla inicial
                            </p>
                            <p className="text-xs text-vj-muted">
                                Puedes personalizar o reordenar todos los segmentos luego.
                            </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            {JAM_TEMPLATES.map((tpl) => {
                                const active = selectedTemplate === tpl.id;
                                return (
                                    <button
                                        key={tpl.id}
                                        type="button"
                                        aria-pressed={active}
                                        onClick={() => handleSelectTemplate(tpl.id)}
                                        className={`min-h-[40px] px-3.5 rounded-vj-sm border text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors ${
                                            active
                                                ? 'bg-vj-yellow text-vj-ink border-vj-yellow'
                                                : 'bg-vj-surface-2 text-vj-text-soft border-vj-border hover:border-vj-cyan hover:text-vj-text'
                                        }`}
                                    >
                                        <span>{tpl.name}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </section>
                )}

                <JamEditorWorkspace
                    initialJam={targetJam ?? null}
                    form={form}
                    onFormChange={handleFormChange}
                    jamGames={jamGames}
                    jamSettings={jamSettings}
                    canModerate={canModerate}
                    canManageOrganizers={targetJam ? canManageOrganizersForJam(targetJam) : false}
                    organizers={jamOrganizers}
                    profilesById={profilesById}
                    isSaving={isSaving}
                    onSave={handleSave}
                    onWithdrawSubmission={targetJam ? handleWithdraw : undefined}
                    onDiscardWorkingChanges={targetJam ? handleDiscard : undefined}
                    onAddOrganizer={targetJam ? handleAddOrganizer : undefined}
                    onRemoveOrganizer={targetJam ? handleRemoveOrganizer : undefined}
                    onBack={() => route('/jams/studio')}
                />
            </div>
        </PageLayout>
    );
};

export default JamEditorPage;
