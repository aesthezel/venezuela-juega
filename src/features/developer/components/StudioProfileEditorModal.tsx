import { useEffect, useState } from 'preact/hooks';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faBuilding,
    faFloppyDisk,
    faLink,
    faPlus,
    faTrash,
    faXmark,
} from '@fortawesome/free-solid-svg-icons';
import { useToast, formatFormErrorMessage } from '@/common/components/ui/Toast';
import { normalizeHttpUrl } from '../catalogRecordMapper';
import type {
    DeveloperStudioItem,
    DeveloperStudioKind,
    DeveloperStudioSocialLink,
} from '../types';

export interface StudioProfileEditorModalProps {
    isOpen: boolean;
    studio: DeveloperStudioItem;
    onClose: () => void;
    onSave: (input: {
        studioUid: string;
        name: string;
        handle: string;
        studioKind: DeveloperStudioKind;
        bio: string;
        logoUrl: string;
        bannerUrl: string;
        websiteUrl: string;
        country: string;
        socials: DeveloperStudioSocialLink[];
    }) => Promise<void>;
    onHandleChanged?: (nextHandle: string) => void;
}

const INPUT_CLS =
    'w-full min-h-[44px] px-3 rounded-vj-sm border border-vj-border bg-vj-surface-2 text-sm text-vj-text placeholder:text-vj-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vj-cyan';

export const StudioProfileEditorModal = ({
    isOpen,
    studio,
    onClose,
    onSave,
    onHandleChanged,
}: StudioProfileEditorModalProps) => {
    const toast = useToast();

    const [name, setName] = useState(studio.name);
    const [handle, setHandle] = useState(studio.handle);
    const [studioKind, setStudioKind] = useState<DeveloperStudioKind>(studio.studioKind);
    const [country, setCountry] = useState(studio.country || 'Venezuela');
    const [bio, setBio] = useState(studio.bio);
    const [logoUrl, setLogoUrl] = useState(studio.logoUrl);
    const [bannerUrl, setBannerUrl] = useState(studio.bannerUrl);
    const [websiteUrl, setWebsiteUrl] = useState(studio.websiteUrl);
    const [socials, setSocials] = useState<DeveloperStudioSocialLink[]>(studio.socials);
    const [newPlatform, setNewPlatform] = useState('');
    const [newUrl, setNewUrl] = useState('');
    const [socialErr, setSocialErr] = useState<string | null>(null);
    const [formErr, setFormErr] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (!isOpen) return;
        setName(studio.name);
        setHandle(studio.handle);
        setStudioKind(studio.studioKind);
        setCountry(studio.country || 'Venezuela');
        setBio(studio.bio);
        setLogoUrl(studio.logoUrl);
        setBannerUrl(studio.bannerUrl);
        setWebsiteUrl(studio.websiteUrl);
        setSocials(studio.socials);
        setFormErr(null);
        setSocialErr(null);
    }, [isOpen, studio]);

    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape' && !saving) onClose();
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [isOpen, onClose, saving]);

    if (!isOpen) return null;

    const cleanHandlePreview = handle.trim().toLowerCase().replace(/^@+/, '');

    const handleAddSocial = () => {
        const normalized = normalizeHttpUrl(newUrl);
        if (!normalized) {
            setSocialErr('Ingresa una URL válida para la red social.');
            return;
        }
        if (socials.length >= 10) {
            setSocialErr('Puedes añadir hasta 10 redes sociales.');
            return;
        }
        setSocials((prev) => [
            ...prev,
            { platform: newPlatform.trim() || 'Web', url: normalized },
        ]);
        setNewPlatform('');
        setNewUrl('');
        setSocialErr(null);
    };

    const handleSubmit = async (e: Event) => {
        e.preventDefault();
        if (saving) return;

        if (name.trim().length < 2) {
            setFormErr('El nombre del estudio debe tener al menos 2 caracteres.');
            return;
        }
        if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(cleanHandlePreview)) {
            setFormErr('El handle solo puede contener letras minúsculas, números y guiones.');
            return;
        }

        setSaving(true);
        setFormErr(null);
        try {
            await onSave({
                studioUid: studio.uid,
                name: name.trim(),
                handle: cleanHandlePreview,
                studioKind,
                bio: bio.trim(),
                logoUrl: logoUrl.trim(),
                bannerUrl: bannerUrl.trim(),
                websiteUrl: websiteUrl.trim(),
                country: country.trim() || 'Venezuela',
                socials,
            });
            toast.success(`Perfil de "${name.trim()}" actualizado.`, {
                title: 'Estudio actualizado',
            });
            if (cleanHandlePreview !== studio.handle) {
                onHandleChanged?.(cleanHandlePreview);
            }
            onClose();
        } catch (err) {
            const msg = formatFormErrorMessage(err, 'No se pudo actualizar el perfil del estudio.');
            setFormErr(msg);
            toast.error(msg, { title: 'Error al guardar estudio' });
        } finally {
            setSaving(false);
        }
    };

    return (
        <div
            className="fixed inset-0 z-[120] flex items-center justify-center bg-vj-bg-deep/80 backdrop-blur-sm p-4"
            onClick={(e) => {
                if (e.target === e.currentTarget && !saving) onClose();
            }}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="studio-editor-title"
                className="w-full max-w-2xl rounded-vj border border-vj-border bg-vj-surface shadow-2xl overflow-hidden max-h-[90dvh] flex flex-col"
            >
                <div className="px-6 py-4 border-b border-vj-border/70 flex items-start justify-between gap-3 bg-vj-surface-2/60">
                    <div>
                        <p className="text-xs font-black uppercase tracking-wider text-vj-cyan flex items-center gap-2">
                            <FontAwesomeIcon icon={faBuilding} aria-hidden="true" />
                            <span>Perfil Público del Estudio</span>
                        </p>
                        <h2 id="studio-editor-title" className="text-lg font-black text-vj-text mt-1">
                            Editar {studio.name}
                        </h2>
                        <p className="text-xs font-mono text-vj-muted mt-0.5">UID: {studio.uid}</p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={saving}
                        aria-label="Cerrar editor de estudio"
                        className="w-10 h-10 rounded-vj-sm border border-vj-border/70 hover:bg-vj-surface text-vj-muted hover:text-vj-text flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vj-cyan"
                    >
                        <FontAwesomeIcon icon={faXmark} aria-hidden="true" />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto">
                    {formErr && (
                        <div role="alert" className="rounded-vj-sm border border-vj-red/50 bg-vj-red/10 px-4 py-3 text-xs font-semibold text-vj-red">
                            {formErr}
                        </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                            <label htmlFor="studio-edit-name" className="block text-xs font-bold text-vj-text">
                                Nombre del estudio *
                            </label>
                            <input
                                id="studio-edit-name"
                                type="text"
                                required
                                value={name}
                                onInput={(e) => setName((e.target as HTMLInputElement).value)}
                                className={INPUT_CLS}
                            />
                        </div>

                        <div className="space-y-1.5">
                            <label htmlFor="studio-edit-handle" className="block text-xs font-bold text-vj-text">
                                Handle único *
                            </label>
                            <input
                                id="studio-edit-handle"
                                type="text"
                                required
                                value={handle}
                                onInput={(e) => setHandle((e.target as HTMLInputElement).value)}
                                className={`${INPUT_CLS} font-mono`}
                            />
                            <p className="text-xs text-vj-muted font-mono truncate">
                                /developer/{cleanHandlePreview || 'estudio'}
                            </p>
                        </div>

                        <div className="space-y-1.5">
                            <label htmlFor="studio-edit-kind" className="block text-xs font-bold text-vj-text">
                                Tipo de perfil
                            </label>
                            <select
                                id="studio-edit-kind"
                                value={studioKind}
                                onChange={(e) =>
                                    setStudioKind((e.target as HTMLSelectElement).value as DeveloperStudioKind)
                                }
                                className={INPUT_CLS}
                            >
                                <option value="studio">Estudio</option>
                                <option value="indie">Desarrollador Indie</option>
                                <option value="team">Equipo</option>
                                <option value="collective">Colectivo</option>
                            </select>
                        </div>

                        <div className="space-y-1.5">
                            <label htmlFor="studio-edit-country" className="block text-xs font-bold text-vj-text">
                                País
                            </label>
                            <input
                                id="studio-edit-country"
                                type="text"
                                value={country}
                                onInput={(e) => setCountry((e.target as HTMLInputElement).value)}
                                className={INPUT_CLS}
                            />
                        </div>

                        <div className="space-y-1.5">
                            <label htmlFor="studio-edit-website" className="block text-xs font-bold text-vj-text">
                                Sitio web
                            </label>
                            <input
                                id="studio-edit-website"
                                type="url"
                                value={websiteUrl}
                                onInput={(e) => setWebsiteUrl((e.target as HTMLInputElement).value)}
                                placeholder="https://tu-estudio.com"
                                className={`${INPUT_CLS} font-mono`}
                            />
                        </div>

                        <div className="space-y-1.5">
                            <label htmlFor="studio-edit-logo" className="block text-xs font-bold text-vj-text">
                                URL del logo
                            </label>
                            <input
                                id="studio-edit-logo"
                                type="url"
                                value={logoUrl}
                                onInput={(e) => setLogoUrl((e.target as HTMLInputElement).value)}
                                placeholder="https://..."
                                className={`${INPUT_CLS} font-mono`}
                            />
                        </div>

                        <div className="space-y-1.5 md:col-span-2">
                            <label htmlFor="studio-edit-banner" className="block text-xs font-bold text-vj-text">
                                URL del banner (opcional)
                            </label>
                            <input
                                id="studio-edit-banner"
                                type="url"
                                value={bannerUrl}
                                onInput={(e) => setBannerUrl((e.target as HTMLInputElement).value)}
                                placeholder="https://..."
                                className={`${INPUT_CLS} font-mono`}
                            />
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                            <label htmlFor="studio-edit-bio" className="block text-xs font-bold text-vj-text">
                                Biografía del estudio
                            </label>
                            <span className="text-xs font-mono text-vj-muted">{bio.length} / 1500</span>
                        </div>
                        <textarea
                            id="studio-edit-bio"
                            rows={4}
                            maxLength={1500}
                            value={bio}
                            onInput={(e) => setBio((e.target as HTMLTextAreaElement).value)}
                            placeholder="Presenta a tu estudio, historia, contacto para alianzas y próximos proyectos..."
                            className="w-full rounded-vj-sm border border-vj-border bg-vj-surface-2 p-3 text-sm text-vj-text placeholder:text-vj-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vj-cyan"
                        />
                    </div>

                    <div className="space-y-3">
                        <span className="text-xs font-bold text-vj-text flex items-center gap-1.5">
                            <FontAwesomeIcon icon={faLink} className="text-vj-cyan" aria-hidden="true" />
                            Redes sociales ({socials.length}/10)
                        </span>
                        {socials.length > 0 && (
                            <ul className="space-y-1.5">
                                {socials.map((s, idx) => (
                                    <li
                                        key={`${s.url}-${idx}`}
                                        className="flex items-center justify-between gap-2 rounded-vj-sm border border-vj-border bg-vj-surface-2 px-3 py-2 text-xs"
                                    >
                                        <span className="truncate">
                                            <strong className="text-vj-cyan">{s.platform}:</strong>{' '}
                                            <span className="font-mono text-vj-text-soft">{s.url}</span>
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => setSocials((prev) => prev.filter((_, i) => i !== idx))}
                                            aria-label={`Eliminar red ${s.platform}`}
                                            className="p-1 text-vj-muted hover:text-vj-red cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vj-cyan rounded-vj-sm"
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
                                aria-label="Plataforma de red social"
                                value={newPlatform}
                                onInput={(e) => {
                                    setNewPlatform((e.target as HTMLInputElement).value);
                                    setSocialErr(null);
                                }}
                                placeholder="X, Itch.io, Discord..."
                                className={INPUT_CLS}
                            />
                            <input
                                type="url"
                                aria-label="URL de red social"
                                value={newUrl}
                                onInput={(e) => {
                                    setNewUrl((e.target as HTMLInputElement).value);
                                    setSocialErr(null);
                                }}
                                placeholder="https://..."
                                className={`${INPUT_CLS} font-mono`}
                            />
                            <button
                                type="button"
                                onClick={handleAddSocial}
                                className="min-h-[44px] px-4 rounded-vj-sm border border-vj-border bg-vj-surface-2 hover:border-vj-cyan text-xs font-bold text-vj-text inline-flex items-center justify-center gap-1.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vj-cyan"
                            >
                                <FontAwesomeIcon icon={faPlus} className="text-vj-cyan" aria-hidden="true" />
                                Añadir
                            </button>
                        </div>
                        {socialErr && <p className="text-xs font-semibold text-vj-red">{socialErr}</p>}
                    </div>

                    <div className="pt-4 border-t border-vj-border/60 flex justify-end gap-2">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={saving}
                            className="btn btn-ghost min-h-[44px] rounded-vj-sm text-xs font-bold"
                        >
                            Cancelar
                        </button>
                        <button
                            type="submit"
                            disabled={saving}
                            className="btn btn-primary min-h-[44px] rounded-vj-sm text-xs font-bold gap-2 px-5"
                        >
                            <FontAwesomeIcon icon={faFloppyDisk} aria-hidden="true" />
                            {saving ? 'Guardando…' : 'Guardar estudio'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};
