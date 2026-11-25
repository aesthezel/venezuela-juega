import { h } from 'preact';
import { useState } from 'preact/hooks';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faXmark, faShieldHalved, faUser, faCopy, faCheck } from '@fortawesome/free-solid-svg-icons';
import { BLOG_PERMISSIONS, PublicProfileView } from '../types';
import type { UpsertProfileInput } from '../hooks/useBlogFeed';

interface BlogProfileModalProps {
    identity: string | null;
    myProfile: PublicProfileView | null;
    enabledPermissions: Set<string>;
    onClose: () => void;
    onSaveProfile: (input: UpsertProfileInput) => Promise<void>;
    onClaimInitialAdmin: () => Promise<void>;
    onSetPermission: (targetHex: string, permission: string, enabled: boolean) => Promise<void>;
}

const KNOWN_PERMISSION_OPTIONS = Object.values(BLOG_PERMISSIONS);

const BlogProfileModal = ({
    identity,
    myProfile,
    enabledPermissions,
    onClose,
    onSaveProfile,
    onClaimInitialAdmin,
    onSetPermission,
}: BlogProfileModalProps) => {
    const [tab, setTab] = useState<'profile' | 'permissions'>('profile');
    const [copied, setCopied] = useState(false);

    // Perfil público
    const [handle, setHandle] = useState(myProfile?.handle ?? '');
    const [displayName, setDisplayName] = useState(myProfile?.displayName ?? '');
    const [avatarUrl, setAvatarUrl] = useState(myProfile?.avatarUrl ?? '');
    const [roleLabel, setRoleLabel] = useState(myProfile?.roleLabel ?? '');
    const [bio, setBio] = useState(myProfile?.bio ?? '');
    const [profileBusy, setProfileBusy] = useState(false);
    const [profileMsg, setProfileMsg] = useState<string | null>(null);

    // Permisos
    const [targetHex, setTargetHex] = useState(identity ?? '');
    const [permKey, setPermKey] = useState<string>(BLOG_PERMISSIONS.BLOG_WRITE_POST);
    const [permEnabled, setPermEnabled] = useState(true);
    const [permBusy, setPermBusy] = useState(false);
    const [permMsg, setPermMsg] = useState<string | null>(null);

    const canManagePermissions = enabledPermissions.has(BLOG_PERMISSIONS.SYSTEM_MANAGE_PERMISSIONS);

    const handleCopyIdentity = () => {
        if (!identity) return;
        navigator.clipboard?.writeText(identity);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
    };

    const handleProfileSubmit = async (e: Event) => {
        e.preventDefault();
        if (profileBusy) return;
        setProfileBusy(true);
        setProfileMsg(null);
        try {
            await onSaveProfile({
                handle: handle.trim(),
                displayName: displayName.trim(),
                avatarUrl: avatarUrl.trim(),
                bio: bio.trim(),
                roleLabel: roleLabel.trim(),
                socialsJson: JSON.stringify(myProfile?.socials ?? []),
                metadataJson: JSON.stringify(myProfile?.metadata ?? {}),
            });
            setProfileMsg('Perfil público guardado en SpacetimeDB.');
        } catch (err) {
            setProfileMsg(err instanceof Error ? err.message : String(err));
        } finally {
            setProfileBusy(false);
        }
    };

    const handleClaimAdmin = async () => {
        if (permBusy) return;
        setPermBusy(true);
        setPermMsg(null);
        try {
            await onClaimInitialAdmin();
            setPermMsg('Permiso system_manage_permissions activado.');
        } catch (err) {
            setPermMsg(err instanceof Error ? err.message : String(err));
        } finally {
            setPermBusy(false);
        }
    };

    const handlePermSubmit = async (e: Event) => {
        e.preventDefault();
        if (permBusy || !targetHex.trim() || !permKey.trim()) return;
        setPermBusy(true);
        setPermMsg(null);
        try {
            await onSetPermission(targetHex.trim(), permKey.trim(), permEnabled);
            setPermMsg(`Permiso "${permKey}" ${permEnabled ? 'habilitado' : 'deshabilitado'}.`);
        } catch (err) {
            setPermMsg(err instanceof Error ? err.message : String(err));
        } finally {
            setPermBusy(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
            <div className="w-full max-w-xl rounded-3xl border border-surface-700 bg-base-200 shadow-2xl overflow-hidden">
                <div className="flex items-center justify-between px-6 py-4 border-b border-surface-700">
                    <div className="flex gap-2">
                        <button
                            type="button"
                            onClick={() => setTab('profile')}
                            className={`btn btn-sm rounded-xl gap-2 ${tab === 'profile' ? 'btn-primary' : 'btn-ghost'}`}
                        >
                            <FontAwesomeIcon icon={faUser} className="text-xs" />
                            Mi Perfil Público
                        </button>
                        <button
                            type="button"
                            onClick={() => setTab('permissions')}
                            className={`btn btn-sm rounded-xl gap-2 ${tab === 'permissions' ? 'btn-primary' : 'btn-ghost'}`}
                        >
                            <FontAwesomeIcon icon={faShieldHalved} className="text-xs" />
                            Permisos
                        </button>
                    </div>
                    <button type="button" onClick={onClose} className="btn btn-ghost btn-sm btn-circle" aria-label="Cerrar">
                        <FontAwesomeIcon icon={faXmark} />
                    </button>
                </div>

                <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
                    {identity && (
                        <div className="flex items-center justify-between gap-2 rounded-xl border border-surface-700 bg-base-300/50 px-3 py-2 text-xs">
                            <span className="font-mono text-base-content/70 truncate">ID: {identity}</span>
                            <button type="button" onClick={handleCopyIdentity} className="btn btn-ghost btn-xs gap-1">
                                <FontAwesomeIcon icon={copied ? faCheck : faCopy} />
                                {copied ? 'Copiado' : 'Copiar'}
                            </button>
                        </div>
                    )}

                    {tab === 'profile' ? (
                        <form onSubmit={handleProfileSubmit} className="space-y-3">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <label className="form-control">
                                    <span className="label-text text-xs font-bold text-base-content/60 mb-1">Handle único *</span>
                                    <input
                                        type="text"
                                        required
                                        value={handle}
                                        onInput={(e) => setHandle((e.target as HTMLInputElement).value)}
                                        placeholder="ej: aesthezel"
                                        className="input input-bordered input-sm bg-base-300/60"
                                    />
                                </label>
                                <label className="form-control">
                                    <span className="label-text text-xs font-bold text-base-content/60 mb-1">Nombre visible *</span>
                                    <input
                                        type="text"
                                        required
                                        value={displayName}
                                        onInput={(e) => setDisplayName((e.target as HTMLInputElement).value)}
                                        placeholder="Tu nombre"
                                        className="input input-bordered input-sm bg-base-300/60"
                                    />
                                </label>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <label className="form-control">
                                    <span className="label-text text-xs font-bold text-base-content/60 mb-1">Rol / Etiqueta</span>
                                    <input
                                        type="text"
                                        value={roleLabel}
                                        onInput={(e) => setRoleLabel((e.target as HTMLInputElement).value)}
                                        placeholder="Desarrollador Indie, Editor..."
                                        className="input input-bordered input-sm bg-base-300/60"
                                    />
                                </label>
                                <label className="form-control">
                                    <span className="label-text text-xs font-bold text-base-content/60 mb-1">Avatar URL</span>
                                    <input
                                        type="url"
                                        value={avatarUrl}
                                        onInput={(e) => setAvatarUrl((e.target as HTMLInputElement).value)}
                                        placeholder="https://..."
                                        className="input input-bordered input-sm bg-base-300/60"
                                    />
                                </label>
                            </div>

                            <label className="form-control">
                                <span className="label-text text-xs font-bold text-base-content/60 mb-1">Biografía</span>
                                <textarea
                                    rows={3}
                                    value={bio}
                                    onInput={(e) => setBio((e.target as HTMLTextAreaElement).value)}
                                    placeholder="Cuéntale a la comunidad qué haces..."
                                    className="textarea textarea-bordered bg-base-300/60 text-sm"
                                />
                            </label>

                            {profileMsg && <p className="text-xs text-accent-teal">{profileMsg}</p>}

                            <div className="flex justify-end">
                                <button type="submit" disabled={profileBusy} className="btn btn-primary btn-sm rounded-xl font-bold">
                                    {profileBusy ? 'Guardando...' : 'Guardar Perfil'}
                                </button>
                            </div>
                        </form>
                    ) : (
                        <div className="space-y-4">
                            <div>
                                <p className="text-xs font-bold uppercase tracking-wider text-base-content/50 mb-2">
                                    Tus permisos activos
                                </p>
                                {enabledPermissions.size === 0 ? (
                                    <p className="text-xs text-base-content/50 italic">No tienes permisos especiales asignados.</p>
                                ) : (
                                    <div className="flex flex-wrap gap-1.5">
                                        {Array.from(enabledPermissions).map((p) => (
                                            <span key={p} className="badge badge-primary badge-sm font-mono">
                                                {p}
                                            </span>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {!canManagePermissions && (
                                <div className="rounded-2xl border border-surface-700 bg-base-300/40 p-4 space-y-2">
                                    <p className="text-xs text-base-content/70">
                                        Si eres el propietario inicial y aún no existe ningún administrador en la base de datos, puedes reclamar el permiso inicial de gestión:
                                    </p>
                                    <button
                                        type="button"
                                        onClick={handleClaimAdmin}
                                        disabled={permBusy}
                                        className="btn btn-outline btn-xs rounded-lg"
                                    >
                                        Activar administrador inicial
                                    </button>
                                </div>
                            )}

                            {canManagePermissions && (
                                <form onSubmit={handlePermSubmit} className="space-y-3 rounded-2xl border border-surface-700 bg-base-300/40 p-4">
                                    <p className="text-xs font-black uppercase tracking-wider text-accent-teal">
                                        Gestionar permisos granulares
                                    </p>
                                    <label className="form-control">
                                        <span className="label-text text-xs text-base-content/60 mb-1">Identity destino (hex)</span>
                                        <input
                                            type="text"
                                            required
                                            value={targetHex}
                                            onInput={(e) => setTargetHex((e.target as HTMLInputElement).value)}
                                            className="input input-bordered input-xs bg-base-200 font-mono"
                                        />
                                    </label>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                        <label className="form-control">
                                            <span className="label-text text-xs text-base-content/60 mb-1">Permiso (feature_action_sub)</span>
                                            <input
                                                type="text"
                                                list="known-permissions"
                                                required
                                                value={permKey}
                                                onInput={(e) => setPermKey((e.target as HTMLInputElement).value)}
                                                className="input input-bordered input-xs bg-base-200 font-mono"
                                            />
                                            <datalist id="known-permissions">
                                                {KNOWN_PERMISSION_OPTIONS.map((p) => (
                                                    <option key={p} value={p} />
                                                ))}
                                            </datalist>
                                        </label>
                                        <label className="form-control">
                                            <span className="label-text text-xs text-base-content/60 mb-1">Estado</span>
                                            <select
                                                value={permEnabled ? 'true' : 'false'}
                                                onChange={(e) => setPermEnabled((e.target as HTMLSelectElement).value === 'true')}
                                                className="select select-bordered select-xs bg-base-200"
                                            >
                                                <option value="true">Habilitar</option>
                                                <option value="false">Deshabilitar</option>
                                            </select>
                                        </label>
                                    </div>
                                    <button type="submit" disabled={permBusy} className="btn btn-primary btn-xs rounded-lg">
                                        Aplicar permiso
                                    </button>
                                </form>
                            )}

                            {permMsg && <p className="text-xs text-accent-teal">{permMsg}</p>}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default BlogProfileModal;
