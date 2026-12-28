import { h } from 'preact';
import { useId, useMemo, useState } from 'preact/hooks';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faArrowLeft,
    faEye,
    faFloppyDisk,
    faLayerGroup,
    faPaperPlane,
    faPen,
    faRotateLeft,
    faSliders,
    faTableColumns,
    faTriangleExclamation,
    faUsers,
} from '@fortawesome/free-solid-svg-icons';
import type { JamSettingRow } from '@/types';
import type { PublicProfileView } from '@/features/blog/types';
import type { JamGameData } from '../../resolveJamGames';
import {
    buildJamMutationPayload,
    buildPreviewJamEvent,
    slugifyJamInput,
    type JamEditorFormState,
    type JamMutationInput,
    type JamOrganizerView,
} from '../../jamTemplates';
import type { JamEvent } from '../../types';
import JamSectionRenderer from '../JamSectionRenderer';
import JamIdentityForm from './JamIdentityForm';
import JamSectionsBuilder from './JamSectionsBuilder';
import JamOrganizersPanel from './JamOrganizersPanel';
import {
    JAM_INPUT_CLASS,
    JAM_LABEL_CLASS,
    PUBLICATION_STATUS_META,
} from './jamFormStyles';

type EditorTab = 'identity' | 'sections' | 'team';
type EditorViewMode = 'edit' | 'split' | 'preview';

interface JamEditorWorkspaceProps {
    initialJam?: JamEvent | null;
    form: JamEditorFormState;
    onFormChange: (next: JamEditorFormState) => void;
    jamGames?: JamGameData[];
    jamSettings?: JamSettingRow[];
    canModerate: boolean;
    canManageOrganizers?: boolean;
    organizers?: JamOrganizerView[];
    profilesById?: Record<string, PublicProfileView>;
    isSaving?: boolean;
    onSave: (payload: JamMutationInput) => Promise<void>;
    onWithdrawSubmission?: () => Promise<void>;
    onDiscardWorkingChanges?: () => Promise<void>;
    onAddOrganizer?: (userIdHex: string, role: 'co_organizer' | 'editor') => Promise<void>;
    onRemoveOrganizer?: (userIdHex: string) => Promise<void>;
    onBack: () => void;
}

const JamEditorWorkspace = ({
    initialJam,
    form,
    onFormChange,
    jamGames = [],
    jamSettings = [],
    canModerate,
    canManageOrganizers = false,
    organizers = [],
    profilesById = {},
    isSaving = false,
    onSave,
    onWithdrawSubmission,
    onDiscardWorkingChanges,
    onAddOrganizer,
    onRemoveOrganizer,
    onBack,
}: JamEditorWorkspaceProps) => {
    const formPrefix = useId();
    const [activeTab, setActiveTab] = useState<EditorTab>('identity');
    const [viewMode, setViewMode] = useState<EditorViewMode>('edit');
    const [changeSummary, setChangeSummary] = useState(initialJam?.changeSummary || '');
    const [localError, setLocalError] = useState<string | null>(null);

    const isEditingExisting = Boolean(initialJam);
    const isSlugEditionLocked = Boolean(initialJam?.isPublished && !canModerate);
    const pubStatus = initialJam?.publicationStatus ?? 'draft';
    const pubMeta = PUBLICATION_STATUS_META[pubStatus] ?? PUBLICATION_STATUS_META.draft;

    const previewJam = useMemo(
        () => buildPreviewJamEvent(form, initialJam ?? undefined),
        [form, initialJam]
    );

    const updateFormPatch = (patch: Partial<JamEditorFormState>) => {
        onFormChange({ ...form, ...patch });
    };

    const handleAction = async (opts: { submitForReview: boolean; publishNow: boolean }) => {
        setLocalError(null);
        const cleanName = form.name.trim();
        const cleanSlug = slugifyJamInput(form.slug);
        if (cleanName.length < 2) {
            setActiveTab('identity');
            setLocalError('El nombre de la Game Jam es obligatorio (mínimo 2 caracteres).');
            return;
        }
        if (cleanSlug.length < 2) {
            setActiveTab('identity');
            setLocalError('El slug debe tener al menos 2 caracteres válidos (minúsculas, números y guiones).');
            return;
        }
        const payload = buildJamMutationPayload(form, {
            submitForReview: opts.submitForReview,
            publishNow: opts.publishNow,
            changeSummary,
        });
        try {
            await onSave(payload);
        } catch (err) {
            setLocalError(err instanceof Error ? err.message : String(err));
        }
    };

    const showEditorColumn = viewMode === 'edit' || viewMode === 'split';
    const showPreviewColumn = viewMode === 'preview' || viewMode === 'split';

    return (
        <div className="space-y-6">
            {/* Barra superior de estado y acciones */}
            <header className="rounded-vj border border-vj-border bg-vj-surface p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                        <button
                            type="button"
                            onClick={onBack}
                            className="min-h-[40px] px-3 rounded-vj-sm border border-vj-border bg-vj-surface-2 hover:border-vj-yellow text-vj-text text-xs font-semibold inline-flex items-center gap-2 cursor-pointer shrink-0"
                        >
                            <FontAwesomeIcon icon={faArrowLeft} className="text-xs" aria-hidden="true" />
                            <span>Volver</span>
                        </button>
                        <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                                <h1 className="text-lg sm:text-xl font-semibold text-vj-text truncate">
                                    {isEditingExisting
                                        ? `Editando: ${initialJam?.name}`
                                        : 'Nueva Game Jam'}
                                </h1>
                                {isEditingExisting && (
                                    <span
                                        className={`inline-flex items-center px-2 py-0.5 rounded-vj-sm border text-xs font-semibold ${pubMeta.badgeClass}`}
                                    >
                                        {pubMeta.label}
                                    </span>
                                )}
                                {initialJam?.isPublished && (
                                    <span className="inline-flex items-center px-2 py-0.5 rounded-vj-sm border border-vj-lime/45 bg-vj-lime/15 text-xs font-semibold text-vj-lime">
                                        En vivo
                                    </span>
                                )}
                            </div>
                            <p className="text-xs font-mono text-vj-muted truncate">
                                /jam/{form.slug || 'mi-sede'}/{form.edition || '2027'}
                            </p>
                        </div>
                    </div>

                    {/* Selector de modo de vista */}
                    <div
                        className="inline-flex rounded-vj-sm border border-vj-border bg-vj-bg-deep p-1 gap-1"
                        role="group"
                        aria-label="Modo de visualización del editor"
                    >
                        {(
                            [
                                ['edit', 'Edición', faPen],
                                ['split', 'Dividida', faTableColumns],
                                ['preview', 'Vista previa', faEye],
                            ] as const
                        ).map(([mode, label, icon]) => (
                            <button
                                key={mode}
                                type="button"
                                onClick={() => setViewMode(mode)}
                                aria-pressed={viewMode === mode}
                                className={`min-h-[36px] vj-hit-44 px-3 rounded-vj-sm text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                                    mode === 'split' ? 'hidden xl:inline-flex' : ''
                                } ${
                                    viewMode === mode
                                        ? 'bg-vj-yellow text-vj-ink'
                                        : 'text-vj-text-soft hover:text-vj-text'
                                }`}
                            >
                                <FontAwesomeIcon icon={icon} className="text-xs" aria-hidden="true" />
                                <span>{label}</span>
                            </button>
                        ))}
                    </div>
                </div>

                {/* Alertas editoriales (Opción B) */}
                {initialJam?.publicationStatus === 'rejected' && initialJam.reviewNotes && (
                    <div
                        role="alert"
                        className="rounded-vj-sm border border-vj-red/45 bg-vj-red/10 p-4 space-y-1"
                    >
                        <div className="flex items-center gap-2 text-xs font-bold text-vj-red">
                            <FontAwesomeIcon icon={faTriangleExclamation} aria-hidden="true" />
                            <span>Cambios rechazados por moderación</span>
                        </div>
                        <p className="text-sm text-vj-text">{initialJam.reviewNotes}</p>
                    </div>
                )}

                {initialJam?.publicationStatus === 'pending_review' && (
                    <div
                        role="status"
                        className="rounded-vj-sm border border-vj-yellow/45 bg-vj-yellow/10 p-3.5 flex flex-wrap items-center justify-between gap-3"
                    >
                        <p className="text-xs text-vj-yellow font-semibold">
                            Esta versión está en revisión por el equipo moderador.
                            {initialJam.isPublished
                                ? ' La última versión aprobada sigue publicada en vivo.'
                                : ''}
                        </p>
                        {onWithdrawSubmission && (
                            <button
                                type="button"
                                disabled={isSaving}
                                onClick={onWithdrawSubmission}
                                className="min-h-[36px] px-3 rounded-vj-sm border border-vj-yellow/50 bg-vj-bg-deep text-vj-yellow text-xs font-semibold hover:bg-vj-yellow/15 cursor-pointer"
                            >
                                Retirar de revisión
                            </button>
                        )}
                    </div>
                )}

                {initialJam?.isPublished && initialJam.publicationStatus !== 'published' && onDiscardWorkingChanges && (
                    <div className="rounded-vj-sm border border-vj-border bg-vj-bg-deep p-3.5 flex flex-wrap items-center justify-between gap-3">
                        <p className="text-xs text-vj-text-soft">
                            Tienes cambios editoriales sin publicar. Los visitantes ven la última versión aprobada.
                        </p>
                        <button
                            type="button"
                            disabled={isSaving}
                            onClick={onDiscardWorkingChanges}
                            className="min-h-[36px] px-3 rounded-vj-sm border border-vj-border bg-vj-surface-2 hover:border-vj-red text-vj-text text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                            <FontAwesomeIcon icon={faRotateLeft} className="text-xs" aria-hidden="true" />
                            <span>Descartar cambios</span>
                        </button>
                    </div>
                )}

                {/* Resumen de cambios + botones de guardado/moderación */}
                <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3 pt-2 border-t border-vj-hairline">
                    <div className="flex-1 max-w-xl space-y-1">
                        <label htmlFor={`${formPrefix}-change-summary`} className={JAM_LABEL_CLASS}>
                            Resumen de cambios para moderación (opcional)
                        </label>
                        <input
                            id={`${formPrefix}-change-summary`}
                            type="text"
                            value={changeSummary}
                            onInput={(e) =>
                                setChangeSummary((e.currentTarget as HTMLInputElement).value)
                            }
                            placeholder="Ej: Actualización de horario de talleres y nuevo sponsor local"
                            className={JAM_INPUT_CLASS}
                        />
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                            type="button"
                            disabled={isSaving}
                            onClick={() => handleAction({ submitForReview: false, publishNow: false })}
                            className="min-h-[44px] px-4 rounded-vj-sm border border-vj-border bg-vj-surface-2 hover:border-vj-cyan text-vj-text text-xs font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                        >
                            <FontAwesomeIcon icon={faFloppyDisk} className="text-xs" aria-hidden="true" />
                            <span>{isSaving ? 'Guardando…' : 'Guardar borrador'}</span>
                        </button>

                        {canModerate ? (
                            <button
                                type="button"
                                disabled={isSaving}
                                onClick={() => handleAction({ submitForReview: false, publishNow: true })}
                                className="min-h-[44px] px-5 rounded-vj-sm bg-vj-lime text-vj-ink text-xs font-semibold inline-flex items-center gap-2 hover:opacity-90 cursor-pointer disabled:opacity-50"
                            >
                                <FontAwesomeIcon icon={faPaperPlane} className="text-xs" aria-hidden="true" />
                                <span>Guardar y publicar ahora</span>
                            </button>
                        ) : (
                            <button
                                type="button"
                                disabled={isSaving}
                                onClick={() => handleAction({ submitForReview: true, publishNow: false })}
                                className="min-h-[44px] px-5 rounded-vj-sm bg-vj-yellow text-vj-ink text-xs font-semibold inline-flex items-center gap-2 hover:opacity-90 cursor-pointer disabled:opacity-50"
                            >
                                <FontAwesomeIcon icon={faPaperPlane} className="text-xs" aria-hidden="true" />
                                <span>Enviar a moderación</span>
                            </button>
                        )}
                    </div>
                </div>

                {localError && (
                    <p role="alert" className="text-xs font-semibold text-vj-red">
                        {localError}
                    </p>
                )}
            </header>

            {/* Layout principal: Editor / Dividida / Vista previa */}
            <div className={viewMode === 'split' ? 'grid grid-cols-1 xl:grid-cols-12 gap-6 items-start' : 'space-y-6'}>
                {showEditorColumn && (
                    <div className={viewMode === 'split' ? 'xl:col-span-6 space-y-4' : 'space-y-4'}>
                        <div
                            className="flex flex-wrap items-center gap-2 border-b border-vj-border pb-3"
                            role="tablist"
                            aria-label="Secciones del editor"
                        >
                            <button
                                type="button"
                                role="tab"
                                aria-selected={activeTab === 'identity'}
                                onClick={() => setActiveTab('identity')}
                                className={`min-h-[40px] px-4 rounded-vj-sm border text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors ${
                                    activeTab === 'identity'
                                        ? 'bg-vj-yellow text-vj-ink border-vj-yellow'
                                        : 'bg-vj-surface text-vj-text-soft border-vj-border hover:text-vj-text'
                                }`}
                            >
                                <FontAwesomeIcon icon={faSliders} className="text-xs" aria-hidden="true" />
                                <span>Identidad y fechas</span>
                            </button>

                            <button
                                type="button"
                                role="tab"
                                aria-selected={activeTab === 'sections'}
                                onClick={() => setActiveTab('sections')}
                                className={`min-h-[40px] px-4 rounded-vj-sm border text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors ${
                                    activeTab === 'sections'
                                        ? 'bg-vj-yellow text-vj-ink border-vj-yellow'
                                        : 'bg-vj-surface text-vj-text-soft border-vj-border hover:text-vj-text'
                                }`}
                            >
                                <FontAwesomeIcon icon={faLayerGroup} className="text-xs" aria-hidden="true" />
                                <span>Segmentos ({form.sections.length})</span>
                            </button>

                            {isEditingExisting && (
                                <button
                                    type="button"
                                    role="tab"
                                    aria-selected={activeTab === 'team'}
                                    onClick={() => setActiveTab('team')}
                                    className={`min-h-[40px] px-4 rounded-vj-sm border text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors ${
                                        activeTab === 'team'
                                            ? 'bg-vj-yellow text-vj-ink border-vj-yellow'
                                            : 'bg-vj-surface text-vj-text-soft border-vj-border hover:text-vj-text'
                                    }`}
                                >
                                    <FontAwesomeIcon icon={faUsers} className="text-xs" aria-hidden="true" />
                                    <span>Equipo ({organizers.length + 1})</span>
                                </button>
                            )}
                        </div>

                        {activeTab === 'identity' && (
                            <JamIdentityForm
                                form={form}
                                onChange={updateFormPatch}
                                jamSettings={jamSettings}
                                isEditingExisting={isEditingExisting}
                                isSlugEditionLocked={isSlugEditionLocked}
                                canModerate={canModerate}
                                formPrefix={formPrefix}
                            />
                        )}

                        {activeTab === 'sections' && (
                            <JamSectionsBuilder
                                sections={form.sections}
                                onChange={(nextSections) => updateFormPatch({ sections: nextSections })}
                            />
                        )}

                        {activeTab === 'team' && initialJam && onAddOrganizer && onRemoveOrganizer && (
                            <JamOrganizersPanel
                                jam={initialJam}
                                organizers={organizers}
                                profilesById={profilesById}
                                canManage={canManageOrganizers}
                                onAddOrganizer={onAddOrganizer}
                                onRemoveOrganizer={onRemoveOrganizer}
                            />
                        )}
                    </div>
                )}

                {showPreviewColumn && (
                    <div
                        data-testid="jam-live-preview"
                        className={
                            viewMode === 'split'
                                ? 'xl:col-span-6 sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto rounded-vj border border-vj-border bg-vj-bg'
                                : 'rounded-vj border border-vj-border bg-vj-bg overflow-hidden'
                        }
                    >
                        <div className="px-4 py-2.5 bg-vj-surface border-b border-vj-hairline flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-vj-cyan inline-flex items-center gap-2">
                                <FontAwesomeIcon icon={faEye} aria-hidden="true" />
                                <span>Vista previa real</span>
                            </span>
                            <span className="text-xs font-mono text-vj-muted">
                                {form.sections.filter((s) => s.enabled !== false).length} segmentos activos
                            </span>
                        </div>
                        <JamSectionRenderer jam={previewJam} games={jamGames} />
                    </div>
                )}
            </div>
        </div>
    );
};

export default JamEditorWorkspace;
