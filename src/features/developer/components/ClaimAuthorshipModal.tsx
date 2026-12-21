import { useEffect, useMemo, useState } from 'preact/hooks';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faLink,
    faPaperPlane,
    faPlus,
    faShieldHalved,
    faTrash,
    faXmark,
} from '@fortawesome/free-solid-svg-icons';
import { Game } from '@/types';
import { useSpacetimeDB } from '@/spacetimedb/connection';
import { parseSocialsJson } from '@/features/blog';
import { useToast, formatFormErrorMessage } from '@/common/components/ui/Toast';
import { normalizeHttpUrl } from '../catalogRecordMapper';
import type { DeveloperProofLink, DeveloperRoleInGame } from '../types';

export interface ClaimAuthorshipModalProps {
    isOpen: boolean;
    game: Game;
    onClose: () => void;
    onSubmit: (input: {
        game: Game;
        claimedStudioName?: string;
        claimedStudioUid?: string;
        claimRole: DeveloperRoleInGame;
        proofLinks: DeveloperProofLink[];
        message: string;
    }) => Promise<void>;
}

const OTHER_STUDIO_VALUE = '__other_studio__';

export const ClaimAuthorshipModal = ({
    isOpen,
    game,
    onClose,
    onSubmit,
}: ClaimAuthorshipModalProps) => {
    const { myPublicProfile } = useSpacetimeDB();
    const toast = useToast();

    const [claimRole, setClaimRole] = useState<DeveloperRoleInGame>('owner');
    const [studioChoice, setStudioChoice] = useState<string>(
        () => game.developers[0] || OTHER_STUDIO_VALUE
    );
    const [customStudioName, setCustomStudioName] = useState('');
    const [message, setMessage] = useState('');
    const [proofLinks, setProofLinks] = useState<DeveloperProofLink[]>([]);
    const [newLabel, setNewLabel] = useState('');
    const [newUrl, setNewUrl] = useState('');
    const [linkError, setLinkError] = useState<string | null>(null);
    const [formError, setFormError] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);

    const profileSocials = useMemo(
        () => parseSocialsJson(myPublicProfile?.socialsJson ?? '[]'),
        [myPublicProfile?.socialsJson]
    );

    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape' && !submitting) {
                onClose();
            }
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [isOpen, onClose, submitting]);

    if (!isOpen) return null;

    const handleAddLink = () => {
        const normalized = normalizeHttpUrl(newUrl);
        if (!normalized) {
            setLinkError('Ingresa una URL válida (por ejemplo, https://store.steampowered.com/... o https://estudio.itch.io).');
            return;
        }
        if (proofLinks.length >= 6) {
            setLinkError('Puedes adjuntar hasta 6 enlaces de prueba.');
            return;
        }
        setProofLinks((prev) => [
            ...prev,
            { label: newLabel.trim() || 'Enlace', url: normalized },
        ]);
        setNewLabel('');
        setNewUrl('');
        setLinkError(null);
    };

    const handleImportProfileSocials = () => {
        setProofLinks((prev) => {
            const seen = new Set(prev.map((l) => l.url.toLowerCase()));
            const next = [...prev];
            for (const s of profileSocials) {
                if (next.length >= 6) break;
                const normalized = normalizeHttpUrl(s.url);
                if (!normalized || seen.has(normalized.toLowerCase())) continue;
                seen.add(normalized.toLowerCase());
                next.push({ label: s.platform || 'Perfil', url: normalized });
            }
            return next;
        });
        setLinkError(null);
    };

    const handleSubmit = async (e: Event) => {
        e.preventDefault();
        if (submitting) return;

        const cleanMessage = message.trim();
        if (cleanMessage.length < 10) {
            setFormError('Describe tu relación con el juego (mínimo 10 caracteres).');
            return;
        }

        let effectiveLinks = [...proofLinks];
        if (newUrl.trim()) {
            const normalizedPending = normalizeHttpUrl(newUrl);
            if (!normalizedPending) {
                setLinkError('Corrige o limpia la URL pendiente antes de enviar.');
                return;
            }
            if (effectiveLinks.length < 6) {
                effectiveLinks = [
                    ...effectiveLinks,
                    { label: newLabel.trim() || 'Enlace', url: normalizedPending },
                ];
            }
        }

        setSubmitting(true);
        setFormError(null);
        const resolvedStudioName =
            studioChoice === OTHER_STUDIO_VALUE ? customStudioName.trim() : studioChoice.trim();
        try {
            await onSubmit({
                game,
                claimedStudioName: resolvedStudioName,
                claimRole,
                proofLinks: effectiveLinks,
                message: cleanMessage,
            });
            toast.success(
                `Tu solicitud de autoría para "${game.title}" fue enviada a revisión.`,
                { title: 'Solicitud enviada' }
            );
            setMessage('');
            setProofLinks([]);
            setNewLabel('');
            setNewUrl('');
            onClose();
        } catch (err) {
            const msg = formatFormErrorMessage(
                err,
                'No se pudo enviar la solicitud de autoría.'
            );
            setFormError(msg);
            toast.error(msg, { title: 'Error al solicitar autoría' });
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div
            className="fixed inset-0 z-[120] flex items-center justify-center bg-vj-bg-deep/80 backdrop-blur-sm p-4"
            onClick={(e) => {
                if (e.target === e.currentTarget && !submitting) onClose();
            }}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="claim-authorship-title"
                className="w-full max-w-xl rounded-vj border border-vj-border bg-vj-surface shadow-2xl overflow-hidden max-h-[90dvh] flex flex-col"
            >
                <div className="px-6 py-4 border-b border-vj-border/70 flex items-start justify-between gap-3 bg-vj-surface-2/60">
                    <div>
                        <p className="text-xs font-black uppercase tracking-wider text-vj-cyan flex items-center gap-2">
                            <FontAwesomeIcon icon={faShieldHalved} aria-hidden="true" />
                            <span>Verificación de Autoría</span>
                        </p>
                        <h2 id="claim-authorship-title" className="text-lg font-black text-vj-text mt-1">
                            Solicitar autoría de {game.title}
                        </h2>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={submitting}
                        aria-label="Cerrar modal"
                        className="w-10 h-10 rounded-vj-sm border border-vj-border/70 hover:bg-vj-surface text-vj-muted hover:text-vj-text flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vj-cyan"
                    >
                        <FontAwesomeIcon icon={faXmark} aria-hidden="true" />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto">
                    <p className="text-xs text-vj-text-soft leading-relaxed">
                        El equipo de moderación revisará tu solicitud. Al aprobarla, se te asignará el rol <code className="font-mono text-vj-cyan">developer</code> y podrás editar esta ficha y enviar cambios a revisión desde el sitio web.
                    </p>

                    {formError && (
                        <div role="alert" className="rounded-vj-sm border border-vj-red/50 bg-vj-red/10 px-4 py-3 text-xs font-semibold text-vj-red">
                            {formError}
                        </div>
                    )}

                    <div className="space-y-1.5">
                        <label htmlFor="claim-studio-select" className="block text-xs font-bold text-vj-text">
                            Estudio / desarrollador con el que te identificas
                        </label>
                        <select
                            id="claim-studio-select"
                            value={studioChoice}
                            onChange={(e) =>
                                setStudioChoice((e.target as HTMLSelectElement).value)
                            }
                            className="w-full min-h-[44px] px-3 rounded-vj-sm border border-vj-border bg-vj-surface-2 text-sm text-vj-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vj-cyan"
                        >
                            {game.developers.map((devName) => (
                                <option key={devName} value={devName}>
                                    {devName}
                                </option>
                            ))}
                            <option value={OTHER_STUDIO_VALUE}>Otro / Nuevo estudio</option>
                        </select>
                        {studioChoice === OTHER_STUDIO_VALUE && (
                            <input
                                type="text"
                                aria-label="Nombre de tu estudio o equipo"
                                value={customStudioName}
                                onInput={(e) =>
                                    setCustomStudioName((e.target as HTMLInputElement).value)
                                }
                                placeholder="Nombre del estudio o desarrollador"
                                className="w-full min-h-[44px] px-3 mt-2 rounded-vj-sm border border-vj-border bg-vj-surface-2 text-sm text-vj-text placeholder:text-vj-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vj-cyan"
                            />
                        )}
                    </div>

                    <div className="space-y-1.5">
                        <label htmlFor="claim-role" className="block text-xs font-bold text-vj-text">
                            Tu rol en el proyecto
                        </label>
                        <select
                            id="claim-role"
                            value={claimRole}
                            onChange={(e) =>
                                setClaimRole((e.target as HTMLSelectElement).value as DeveloperRoleInGame)
                            }
                            className="w-full min-h-[44px] px-3 rounded-vj-sm border border-vj-border bg-vj-surface-2 text-sm text-vj-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vj-cyan"
                        >
                            <option value="owner">Desarrollador / Estudio principal</option>
                            <option value="collaborator">Co-desarrollador / Colaborador</option>
                        </select>
                    </div>

                    <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                            <label htmlFor="claim-message" className="block text-xs font-bold text-vj-text">
                                Explica cómo podemos verificar tu autoría *
                            </label>
                            <span className="text-xs font-mono text-vj-muted">
                                {message.trim().length} / 1200
                            </span>
                        </div>
                        <textarea
                            id="claim-message"
                            rows={4}
                            required
                            maxLength={1200}
                            value={message}
                            onInput={(e) => {
                                setMessage((e.target as HTMLTextAreaElement).value);
                                setFormError(null);
                            }}
                            placeholder="Ej. Soy programador del equipo, puedo confirmar desde el Discord oficial o desde nuestra página de Itch.io / Steam..."
                            className="w-full rounded-vj-sm border border-vj-border bg-vj-surface-2 p-3 text-sm text-vj-text placeholder:text-vj-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vj-cyan"
                        />
                    </div>

                    <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-bold text-vj-text flex items-center gap-1.5">
                                <FontAwesomeIcon icon={faLink} className="text-vj-cyan" aria-hidden="true" />
                                Enlaces de prueba (opcional, máx. 6)
                            </span>
                            {profileSocials.length > 0 && (
                                <button
                                    type="button"
                                    onClick={handleImportProfileSocials}
                                    className="text-xs font-bold text-vj-cyan hover:underline cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vj-cyan rounded-vj-sm"
                                >
                                    Importar redes de mi perfil
                                </button>
                            )}
                        </div>

                        {proofLinks.length > 0 && (
                            <ul className="space-y-2">
                                {proofLinks.map((lnk, idx) => (
                                    <li
                                        key={`${lnk.url}-${idx}`}
                                        className="flex items-center justify-between gap-2 rounded-vj-sm border border-vj-border bg-vj-surface-2/80 px-3 py-2 text-xs"
                                    >
                                        <span className="truncate">
                                            <strong className="text-vj-cyan">{lnk.label}:</strong>{' '}
                                            <span className="font-mono text-vj-text-soft">{lnk.url}</span>
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setProofLinks((prev) => prev.filter((_, i) => i !== idx))
                                            }
                                            aria-label={`Eliminar enlace ${lnk.label}`}
                                            className="p-1.5 text-vj-muted hover:text-vj-red cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vj-cyan rounded-vj-sm"
                                        >
                                            <FontAwesomeIcon icon={faTrash} aria-hidden="true" />
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr_auto] gap-2">
                            <input
                                type="text"
                                aria-label="Etiqueta del enlace"
                                value={newLabel}
                                onInput={(e) => {
                                    setNewLabel((e.target as HTMLInputElement).value);
                                    setLinkError(null);
                                }}
                                placeholder="Steam, Itch, X..."
                                className="min-h-[44px] px-3 rounded-vj-sm border border-vj-border bg-vj-surface-2 text-xs text-vj-text placeholder:text-vj-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vj-cyan"
                            />
                            <input
                                type="url"
                                aria-label="URL de prueba"
                                value={newUrl}
                                onInput={(e) => {
                                    setNewUrl((e.target as HTMLInputElement).value);
                                    setLinkError(null);
                                }}
                                placeholder="https://tu-estudio.itch.io"
                                className="min-h-[44px] px-3 rounded-vj-sm border border-vj-border bg-vj-surface-2 text-xs font-mono text-vj-text placeholder:text-vj-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vj-cyan"
                            />
                            <button
                                type="button"
                                onClick={handleAddLink}
                                className="min-h-[44px] px-4 rounded-vj-sm border border-vj-border bg-vj-surface-2 hover:border-vj-cyan text-xs font-bold text-vj-text inline-flex items-center justify-center gap-1.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vj-cyan"
                            >
                                <FontAwesomeIcon icon={faPlus} className="text-vj-cyan" aria-hidden="true" />
                                Añadir
                            </button>
                        </div>
                        {linkError && (
                            <p role="alert" className="text-xs font-semibold text-vj-red">
                                {linkError}
                            </p>
                        )}
                    </div>

                    <div className="pt-4 border-t border-vj-border/60 flex flex-col-reverse sm:flex-row justify-end gap-2">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={submitting}
                            className="btn btn-ghost min-h-[44px] rounded-vj-sm text-xs font-bold"
                        >
                            Cancelar
                        </button>
                        <button
                            type="submit"
                            disabled={submitting}
                            className="btn btn-primary min-h-[44px] rounded-vj-sm text-xs font-bold gap-2 px-5"
                        >
                            <FontAwesomeIcon icon={faPaperPlane} aria-hidden="true" />
                            {submitting ? 'Enviando…' : 'Enviar solicitud'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};
