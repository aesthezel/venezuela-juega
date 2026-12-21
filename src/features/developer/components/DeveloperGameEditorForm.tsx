import { useMemo, useState } from 'preact/hooks';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faArrowRight,
    faFloppyDisk,
    faGamepad,
    faImage,
    faStore,
    faTrash,
} from '@fortawesome/free-solid-svg-icons';
import { Game } from '@/types';
import { useToast, formatFormErrorMessage } from '@/common/components/ui/Toast';
import { computeClientRecordDiff } from '../catalogRecordMapper';
import type { DeveloperCatalogRecord, DeveloperEditRequestItem, DeveloperStoreUrls } from '../types';

export interface DeveloperGameEditorFormProps {
    game: Game;
    baseRecord: DeveloperCatalogRecord;
    pendingEdit?: DeveloperEditRequestItem | null;
    onSubmit: (input: {
        game: Game;
        proposedRecord: DeveloperCatalogRecord;
        changeSummary: string;
        existingRequestId?: bigint;
    }) => Promise<void>;
    onCancelPending?: (requestId: bigint) => Promise<void>;
    onSubmitted?: () => void;
}

const INPUT_CLS =
    'w-full min-h-[44px] px-3.5 py-2 rounded-vj-sm border border-vj-border bg-vj-surface-2 text-sm text-vj-text placeholder:text-vj-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vj-cyan';

const LABEL_CLS = 'block text-xs font-bold text-vj-text-soft mb-1.5';

function splitTags(raw: string): string[] {
    return raw
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean);
}

export const DeveloperGameEditorForm = ({
    game,
    baseRecord,
    pendingEdit,
    onSubmit,
    onCancelPending,
    onSubmitted,
}: DeveloperGameEditorFormProps) => {
    const toast = useToast();

    const [draft, setDraft] = useState<DeveloperCatalogRecord>(() =>
        pendingEdit
            ? {
                  ...pendingEdit.proposedRecord,
                  storeUrls: { ...pendingEdit.proposedRecord.storeUrls },
              }
            : {
                  ...baseRecord,
                  storeUrls: { ...baseRecord.storeUrls },
              }
    );
    const [changeSummary, setChangeSummary] = useState(() => pendingEdit?.changeSummary || '');
    const [submitting, setSubmitting] = useState(false);
    const [cancelling, setCancelling] = useState(false);
    const [formError, setFormError] = useState<string | null>(null);

    const diffEntries = useMemo(
        () => computeClientRecordDiff(baseRecord, draft),
        [baseRecord, draft]
    );

    const updateField = <K extends keyof DeveloperCatalogRecord>(
        key: K,
        value: DeveloperCatalogRecord[K]
    ) => {
        setDraft((prev) => ({ ...prev, [key]: value }));
        setFormError(null);
    };

    const updateStoreUrl = (key: keyof DeveloperStoreUrls, value: string) => {
        setDraft((prev) => ({
            ...prev,
            storeUrls: {
                ...prev.storeUrls,
                [key]: value,
            },
        }));
        setFormError(null);
    };

    const handleSubmit = async (e: Event) => {
        e.preventDefault();
        if (submitting) return;
        const cleanTitle = draft.title.trim();
        if (cleanTitle.length < 2 || cleanTitle.length > 160) {
            setFormError('El título del juego es obligatorio (entre 2 y 160 caracteres).');
            return;
        }
        if (diffEntries.length === 0) {
            setFormError('Modifica al menos un campo antes de enviar la ficha a revisión.');
            return;
        }

        setSubmitting(true);
        setFormError(null);
        try {
            await onSubmit({
                game,
                proposedRecord: draft,
                changeSummary: changeSummary.trim(),
                existingRequestId: pendingEdit?.idBigInt,
            });
            toast.success(
                `Cambios de "${cleanTitle}" enviados a revisión. El equipo los revisará antes de actualizar el Excel.`,
                { title: pendingEdit ? 'Revisión actualizada' : 'Revisión enviada' }
            );
            onSubmitted?.();
        } catch (err) {
            const msg = formatFormErrorMessage(
                err,
                'No se pudieron enviar los cambios a revisión.'
            );
            setFormError(msg);
            toast.error(msg, { title: 'Error al enviar revisión' });
        } finally {
            setSubmitting(false);
        }
    };

    const handleCancelPending = async () => {
        if (!pendingEdit || !onCancelPending || cancelling) return;
        setCancelling(true);
        setFormError(null);
        try {
            await onCancelPending(pendingEdit.idBigInt);
            setDraft({ ...baseRecord, storeUrls: { ...baseRecord.storeUrls } });
            setChangeSummary('');
            toast.info('Revisión pendiente cancelada.', { title: 'Revisión cancelada' });
        } catch (err) {
            const msg = formatFormErrorMessage(err, 'No se pudo cancelar la revisión.');
            setFormError(msg);
            toast.error(msg, { title: 'Error' });
        } finally {
            setCancelling(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            {pendingEdit && (
                <div className="rounded-vj border border-vj-yellow/50 bg-vj-yellow/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="text-xs text-vj-text space-y-1">
                        <p className="font-black text-vj-yellow uppercase tracking-wider">
                            Estás editando tu revisión pendiente #{pendingEdit.id}
                        </p>
                        <p className="text-vj-text-soft">
                            Al guardar, se actualizará la revisión abierta antes de que moderación la apruebe.
                        </p>
                    </div>
                    {onCancelPending && (
                        <button
                            type="button"
                            onClick={handleCancelPending}
                            disabled={cancelling}
                            className="btn btn-sm btn-outline border-vj-red/50 text-vj-red hover:bg-vj-red hover:text-vj-text rounded-vj-sm font-bold gap-1.5 shrink-0"
                        >
                            <FontAwesomeIcon icon={faTrash} aria-hidden="true" />
                            {cancelling ? 'Cancelando…' : 'Cancelar revisión'}
                        </button>
                    )}
                </div>
            )}

            {formError && (
                <div role="alert" className="rounded-vj-sm border border-vj-red/50 bg-vj-red/10 px-4 py-3 text-xs font-bold text-vj-red">
                    {formError}
                </div>
            )}

            {/* Identidad y ficha general */}
            <section className="rounded-vj border border-vj-border bg-vj-surface p-6 space-y-5 shadow-xl">
                <h2 className="text-sm font-black uppercase tracking-wider text-vj-yellow flex items-center gap-2 border-b border-vj-border/60 pb-3">
                    <FontAwesomeIcon icon={faGamepad} aria-hidden="true" />
                    <span>Identidad e información general</span>
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label htmlFor="dev-edit-title" className={LABEL_CLS}>
                            Título del videojuego *
                        </label>
                        <input
                            id="dev-edit-title"
                            type="text"
                            required
                            value={draft.title}
                            onInput={(e) => updateField('title', (e.target as HTMLInputElement).value)}
                            className={INPUT_CLS}
                        />
                    </div>

                    <div>
                        <label htmlFor="dev-edit-status" className={LABEL_CLS}>
                            Estado actual
                        </label>
                        <select
                            id="dev-edit-status"
                            value={draft.status}
                            onChange={(e) => updateField('status', (e.target as HTMLSelectElement).value)}
                            className={INPUT_CLS}
                        >
                            <option value="En desarrollo">En desarrollo</option>
                            <option value="Publicado">Publicado</option>
                            <option value="Acceso anticipado">Acceso anticipado</option>
                            <option value="Demo">Demo</option>
                            <option value="Prototipo">Prototipo</option>
                            <option value="Pausado">Pausado</option>
                            <option value="Cancelado">Cancelado</option>
                        </select>
                    </div>

                    <div>
                        <label htmlFor="dev-edit-platforms" className={LABEL_CLS}>
                            Plataformas (separadas por coma)
                        </label>
                        <input
                            id="dev-edit-platforms"
                            type="text"
                            value={draft.platforms}
                            onInput={(e) => updateField('platforms', (e.target as HTMLInputElement).value)}
                            placeholder="Windows, Linux, Android, Web"
                            className={INPUT_CLS}
                        />
                        {splitTags(draft.platforms).length > 0 && (
                            <div className="flex flex-wrap gap-1.5 mt-2">
                                {splitTags(draft.platforms).map((tag) => (
                                    <span key={tag} className="px-2 py-0.5 rounded-vj-sm bg-vj-cyan/10 border border-vj-cyan/30 text-vj-cyan text-xs font-bold">
                                        {tag}
                                    </span>
                                ))}
                            </div>
                        )}
                    </div>

                    <div>
                        <label htmlFor="dev-edit-genres" className={LABEL_CLS}>
                            Géneros (separados por coma)
                        </label>
                        <input
                            id="dev-edit-genres"
                            type="text"
                            value={draft.genres}
                            onInput={(e) => updateField('genres', (e.target as HTMLInputElement).value)}
                            placeholder="Action, Adventure, Platform"
                            className={INPUT_CLS}
                        />
                        {splitTags(draft.genres).length > 0 && (
                            <div className="flex flex-wrap gap-1.5 mt-2">
                                {splitTags(draft.genres).map((tag) => (
                                    <span key={tag} className="px-2 py-0.5 rounded-vj-sm bg-vj-surface-2 border border-vj-border text-vj-text-soft text-xs font-bold">
                                        {tag}
                                    </span>
                                ))}
                            </div>
                        )}
                    </div>

                    <div>
                        <label htmlFor="dev-edit-developers" className={LABEL_CLS}>
                            Desarrollador(es)
                        </label>
                        <input
                            id="dev-edit-developers"
                            type="text"
                            value={draft.developers}
                            onInput={(e) => updateField('developers', (e.target as HTMLInputElement).value)}
                            className={INPUT_CLS}
                        />
                    </div>

                    <div>
                        <label htmlFor="dev-edit-publishers" className={LABEL_CLS}>
                            Distribuidor
                        </label>
                        <input
                            id="dev-edit-publishers"
                            type="text"
                            value={draft.publishers}
                            onInput={(e) => updateField('publishers', (e.target as HTMLInputElement).value)}
                            className={INPUT_CLS}
                        />
                    </div>

                    <div>
                        <label htmlFor="dev-edit-release" className={LABEL_CLS}>
                            Fecha de lanzamiento (MM/DD/YYYY)
                        </label>
                        <input
                            id="dev-edit-release"
                            type="text"
                            value={draft.releaseDate}
                            onInput={(e) => updateField('releaseDate', (e.target as HTMLInputElement).value)}
                            placeholder="10/18/2026"
                            className={`${INPUT_CLS} font-mono`}
                        />
                    </div>

                    <div>
                        <label htmlFor="dev-edit-update" className={LABEL_CLS}>
                            Última actualización (MM/DD/YYYY)
                        </label>
                        <input
                            id="dev-edit-update"
                            type="text"
                            value={draft.lastUpdateDate}
                            onInput={(e) => updateField('lastUpdateDate', (e.target as HTMLInputElement).value)}
                            placeholder="12/20/2026"
                            className={`${INPUT_CLS} font-mono`}
                        />
                    </div>

                    <div>
                        <label htmlFor="dev-edit-engine" className={LABEL_CLS}>
                            Motor
                        </label>
                        <input
                            id="dev-edit-engine"
                            type="text"
                            value={draft.engine}
                            onInput={(e) => updateField('engine', (e.target as HTMLInputElement).value)}
                            placeholder="Godot, Unity, Unreal"
                            className={INPUT_CLS}
                        />
                    </div>

                    <div>
                        <label htmlFor="dev-edit-languages" className={LABEL_CLS}>
                            Idiomas disponibles
                        </label>
                        <input
                            id="dev-edit-languages"
                            type="text"
                            value={draft.languages}
                            onInput={(e) => updateField('languages', (e.target as HTMLInputElement).value)}
                            placeholder="Español, Inglés"
                            className={INPUT_CLS}
                        />
                    </div>

                    <div>
                        <label htmlFor="dev-edit-funding" className={LABEL_CLS}>
                            Financiamiento
                        </label>
                        <input
                            id="dev-edit-funding"
                            type="text"
                            value={draft.funding}
                            onInput={(e) => updateField('funding', (e.target as HTMLInputElement).value)}
                            className={INPUT_CLS}
                        />
                    </div>

                    <div>
                        <label htmlFor="dev-edit-origin" className={LABEL_CLS}>
                            Origen inicial
                        </label>
                        <input
                            id="dev-edit-origin"
                            type="text"
                            value={draft.origin}
                            onInput={(e) => updateField('origin', (e.target as HTMLInputElement).value)}
                            className={INPUT_CLS}
                        />
                    </div>
                </div>

                <div>
                    <label htmlFor="dev-edit-description" className={LABEL_CLS}>
                        Descripción
                    </label>
                    <textarea
                        id="dev-edit-description"
                        rows={4}
                        value={draft.description}
                        onInput={(e) => updateField('description', (e.target as HTMLTextAreaElement).value)}
                        className="w-full rounded-vj-sm border border-vj-border bg-vj-surface-2 p-3 text-sm text-vj-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vj-cyan"
                    />
                </div>

                <div>
                    <label htmlFor="dev-edit-pitch" className={LABEL_CLS}>
                        Pitch del proyecto
                    </label>
                    <textarea
                        id="dev-edit-pitch"
                        rows={3}
                        value={draft.pitch}
                        onInput={(e) => updateField('pitch', (e.target as HTMLTextAreaElement).value)}
                        className="w-full rounded-vj-sm border border-vj-border bg-vj-surface-2 p-3 text-sm text-vj-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vj-cyan"
                    />
                </div>
            </section>

            {/* Tiendas y enlaces */}
            <section className="rounded-vj border border-vj-border bg-vj-surface p-6 space-y-5 shadow-xl">
                <h2 className="text-sm font-black uppercase tracking-wider text-vj-cyan flex items-center gap-2 border-b border-vj-border/60 pb-3">
                    <FontAwesomeIcon icon={faStore} aria-hidden="true" />
                    <span>Tiendas oficiales y enlaces</span>
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label htmlFor="dev-store-steam" className={LABEL_CLS}>Steam URL</label>
                        <input
                            id="dev-store-steam"
                            type="url"
                            value={draft.storeUrls.steam}
                            onInput={(e) => updateStoreUrl('steam', (e.target as HTMLInputElement).value)}
                            className={`${INPUT_CLS} font-mono`}
                        />
                    </div>
                    <div>
                        <label htmlFor="dev-store-steam-appid" className={LABEL_CLS}>steam_appid</label>
                        <input
                            id="dev-store-steam-appid"
                            type="text"
                            value={draft.steamAppId}
                            onInput={(e) => updateField('steamAppId', (e.target as HTMLInputElement).value)}
                            className={`${INPUT_CLS} font-mono`}
                        />
                    </div>
                    <div>
                        <label htmlFor="dev-store-itch" className={LABEL_CLS}>Itch.io URL</label>
                        <input
                            id="dev-store-itch"
                            type="url"
                            value={draft.storeUrls.itch}
                            onInput={(e) => updateStoreUrl('itch', (e.target as HTMLInputElement).value)}
                            className={`${INPUT_CLS} font-mono`}
                        />
                    </div>
                    <div>
                        <label htmlFor="dev-store-play" className={LABEL_CLS}>Play Store URL</label>
                        <input
                            id="dev-store-play"
                            type="url"
                            value={draft.storeUrls.playStore}
                            onInput={(e) => updateStoreUrl('playStore', (e.target as HTMLInputElement).value)}
                            className={`${INPUT_CLS} font-mono`}
                        />
                    </div>
                    <div>
                        <label htmlFor="dev-store-google-appid" className={LABEL_CLS}>google_appid</label>
                        <input
                            id="dev-store-google-appid"
                            type="text"
                            value={draft.googleAppId}
                            onInput={(e) => updateField('googleAppId', (e.target as HTMLInputElement).value)}
                            className={`${INPUT_CLS} font-mono`}
                        />
                    </div>
                    <div>
                        <label htmlFor="dev-store-appstore" className={LABEL_CLS}>App Store URL</label>
                        <input
                            id="dev-store-appstore"
                            type="url"
                            value={draft.storeUrls.appStore}
                            onInput={(e) => updateStoreUrl('appStore', (e.target as HTMLInputElement).value)}
                            className={`${INPUT_CLS} font-mono`}
                        />
                    </div>
                    <div>
                        <label htmlFor="dev-store-presskit" className={LABEL_CLS}>Presskit URL</label>
                        <input
                            id="dev-store-presskit"
                            type="url"
                            value={draft.presskit}
                            onInput={(e) => updateField('presskit', (e.target as HTMLInputElement).value)}
                            className={`${INPUT_CLS} font-mono`}
                        />
                    </div>
                    <div>
                        <label htmlFor="dev-store-links" className={LABEL_CLS}>Otros enlaces / Web</label>
                        <input
                            id="dev-store-links"
                            type="text"
                            value={draft.links}
                            onInput={(e) => updateField('links', (e.target as HTMLInputElement).value)}
                            className={`${INPUT_CLS} font-mono`}
                        />
                    </div>
                </div>
            </section>

            {/* Artes, tráiler y capturas */}
            <section className="rounded-vj border border-vj-border bg-vj-surface p-6 space-y-5 shadow-xl">
                <h2 className="text-sm font-black uppercase tracking-wider text-vj-lime flex items-center gap-2 border-b border-vj-border/60 pb-3">
                    <FontAwesomeIcon icon={faImage} aria-hidden="true" />
                    <span>Artes, tráiler y galería</span>
                </h2>

                {(draft.heroUrl || draft.coverUrl || draft.miniImageUrl) && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {[
                            { label: 'Hero', url: draft.heroUrl },
                            { label: 'Portada', url: draft.coverUrl },
                            { label: 'Mini Image', url: draft.miniImageUrl },
                        ].map((img) => (
                            <div key={img.label} className="rounded-vj-sm border border-vj-border bg-vj-surface-2 p-2.5">
                                <div className="text-xs font-bold text-vj-muted mb-1.5">{img.label}</div>
                                {img.url ? (
                                    <img
                                        src={img.url}
                                        alt={`Vista previa ${img.label}`}
                                        className="w-full h-24 object-cover rounded-vj-sm bg-vj-bg-deep"
                                        loading="lazy"
                                    />
                                ) : (
                                    <div className="w-full h-24 rounded-vj-sm border border-dashed border-vj-border flex items-center justify-center text-xs text-vj-muted">
                                        Sin imagen
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label htmlFor="dev-art-hero" className={LABEL_CLS}>Hero URL</label>
                        <input
                            id="dev-art-hero"
                            type="url"
                            value={draft.heroUrl}
                            onInput={(e) => updateField('heroUrl', (e.target as HTMLInputElement).value)}
                            className={`${INPUT_CLS} font-mono`}
                        />
                    </div>
                    <div>
                        <label htmlFor="dev-art-cover" className={LABEL_CLS}>Portada URL</label>
                        <input
                            id="dev-art-cover"
                            type="url"
                            value={draft.coverUrl}
                            onInput={(e) => updateField('coverUrl', (e.target as HTMLInputElement).value)}
                            className={`${INPUT_CLS} font-mono`}
                        />
                    </div>
                    <div>
                        <label htmlFor="dev-art-mini" className={LABEL_CLS}>Mini Image URL</label>
                        <input
                            id="dev-art-mini"
                            type="url"
                            value={draft.miniImageUrl}
                            onInput={(e) => updateField('miniImageUrl', (e.target as HTMLInputElement).value)}
                            className={`${INPUT_CLS} font-mono`}
                        />
                    </div>
                    <div>
                        <label htmlFor="dev-art-trailer" className={LABEL_CLS}>Trailer URL (YouTube o MP4)</label>
                        <input
                            id="dev-art-trailer"
                            type="url"
                            value={draft.trailerUrl}
                            onInput={(e) => updateField('trailerUrl', (e.target as HTMLInputElement).value)}
                            className={`${INPUT_CLS} font-mono`}
                        />
                    </div>
                </div>

                <div>
                    <label htmlFor="dev-art-shots" className={LABEL_CLS}>
                        Capturas de pantalla (URLs separadas por coma o arreglo JSON)
                    </label>
                    <textarea
                        id="dev-art-shots"
                        rows={3}
                        value={draft.screenshots}
                        onInput={(e) => updateField('screenshots', (e.target as HTMLTextAreaElement).value)}
                        className="w-full rounded-vj-sm border border-vj-border bg-vj-surface-2 p-3 text-xs font-mono text-vj-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vj-cyan"
                    />
                </div>
            </section>

            {/* Resumen de cambios antes de enviar */}
            <section className="rounded-vj border border-vj-cyan/40 bg-vj-surface p-6 space-y-4 shadow-xl">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-black uppercase tracking-wider text-vj-text">
                        Cambios detectados ({diffEntries.length})
                    </h2>
                    <span className="text-xs text-vj-muted">
                        Se enviarán a moderación antes de actualizar el Excel.
                    </span>
                </div>

                {diffEntries.length === 0 ? (
                    <p className="text-xs text-vj-muted">
                        Todavía no hay diferencias respecto a la ficha actual.
                    </p>
                ) : (
                    <ul className="space-y-2 max-h-60 overflow-y-auto">
                        {diffEntries.map((entry) => (
                            <li
                                key={entry.field}
                                className="rounded-vj-sm border border-vj-border/70 bg-vj-surface-2 p-3 text-xs grid grid-cols-1 md:grid-cols-[160px_1fr_auto_1fr] gap-2 items-center"
                            >
                                <span className="font-bold text-vj-text">{entry.label}</span>
                                <span className="text-vj-red line-through truncate" title={entry.before}>
                                    {entry.before || '(vacío)'}
                                </span>
                                <FontAwesomeIcon icon={faArrowRight} className="hidden md:inline text-vj-muted" aria-hidden="true" />
                                <span className="text-vj-lime truncate" title={entry.after}>
                                    {entry.after || '(vacío)'}
                                </span>
                            </li>
                        ))}
                    </ul>
                )}

                <div>
                    <label htmlFor="dev-change-summary" className={LABEL_CLS}>
                        Resumen de cambios para moderación (opcional)
                    </label>
                    <textarea
                        id="dev-change-summary"
                        rows={2}
                        maxLength={600}
                        value={changeSummary}
                        onInput={(e) => setChangeSummary((e.target as HTMLTextAreaElement).value)}
                        placeholder="Ej. Actualicé el tráiler oficial, el estado a Publicado y añadí el enlace de Steam."
                        className="w-full rounded-vj-sm border border-vj-border bg-vj-surface-2 p-3 text-sm text-vj-text placeholder:text-vj-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vj-cyan"
                    />
                </div>

                <div className="flex justify-end pt-2">
                    <button
                        type="submit"
                        disabled={submitting || diffEntries.length === 0}
                        className="btn btn-primary min-h-[44px] px-6 rounded-vj-sm font-black text-xs uppercase tracking-wider gap-2"
                    >
                        <FontAwesomeIcon icon={faFloppyDisk} aria-hidden="true" />
                        {submitting
                            ? 'Enviando…'
                            : pendingEdit
                              ? 'Actualizar revisión pendiente'
                              : 'Enviar cambios a revisión'}
                    </button>
                </div>
            </section>
        </form>
    );
};
