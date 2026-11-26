import { useEffect, useMemo, useState } from 'preact/hooks';
import { RoutableProps, route } from 'preact-router';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faUser,
    faStar,
    faShieldHalved,
    faPenNib,
    faGamepad,
    faPlus,
    faTrash,
    faRightToBracket,
    faCircleCheck,
    faLayerGroup,
    faLock,
} from '@fortawesome/free-solid-svg-icons';
import { PageLayout } from '@/components';
import { useSpacetimeDB } from '@/spacetimedb/connection';
import { Game } from '@/types';
import {
    BLOG_PERMISSIONS,
    SocialLink,
    parseMetadataJson,
    parseSocialsJson,
    useBlogFeed,
} from '@/features/blog';

interface ProfilePageProps extends RoutableProps {
    games?: Game[];
}

type ProfileTab = 'account' | 'favorites' | 'content' | 'permissions';

const PERMISSION_INFO: Record<string, { label: string; desc: string }> = {
    backoffice_access_panel: { label: 'Panel Administrativo', desc: 'Acceso al backoffice de administración.' },
    system_manage_permissions: { label: 'Gestión de Permisos', desc: 'Administrar permisos de usuarios.' },
    system_manage_roles: { label: 'Gestión de Roles', desc: 'Crear y asignar roles dentro del equipo.' },
    system_manage_config: { label: 'Configuración del Sitio', desc: 'Gestionar anuncios y opciones de la plataforma.' },
    system_manage_data: { label: 'Gestión de Datos', desc: 'Administrar estadísticas y perfiles.' },
    system_view_audit: { label: 'Historial de Auditoría', desc: 'Consultar registros administrativos.' },
    blog_write_post: { label: 'Autor del Blog', desc: 'Redactar y publicar artículos propios en la comunidad.' },
    blog_edit_any_post: { label: 'Editor del Blog', desc: 'Editar y gestionar el estado de artículos.' },
    blog_delete_any_post: { label: 'Gestor del Blog', desc: 'Eliminar artículos publicados o borradores.' },
    blog_manage_editors: { label: 'Coordinación de Editores', desc: 'Asignar coautores y editores en artículos.' },
    blog_delete_comments: { label: 'Moderador de Comentarios', desc: 'Moderar comentarios de la comunidad.' },
};

function readInitialTab(): ProfileTab {
    if (typeof window === 'undefined') return 'account';
    const tab = new URLSearchParams(window.location.search).get('tab');
    if (tab === 'favorites' || tab === 'content' || tab === 'permissions') return tab;
    return 'account';
}

const ProfilePage = ({ games = [] }: ProfilePageProps) => {
    const {
        connection,
        identity,
        isConnected,
        isAuthenticated,
        isAuthConfigured,
        authUser,
        myPublicProfile,
        myActivityMap,
        myPermissions,
        login,
    } = useSpacetimeDB();

    const { posts } = useBlogFeed();

    const [activeTab, setActiveTab] = useState<ProfileTab>(readInitialTab);
    const [xpState, setXpState] = useState<{ xp: number; level: number }>({ xp: 0, level: 1 });

    // Account basic info form state
    const existingMeta = useMemo(
        () => parseMetadataJson(myPublicProfile?.metadataJson ?? '{}'),
        [myPublicProfile?.metadataJson]
    );

    const [handle, setHandle] = useState('');
    const [firstName, setFirstName] = useState('');
    const [lastName, setLastName] = useState('');
    const [displayName, setDisplayName] = useState('');
    const [roleLabel, setRoleLabel] = useState('');
    const [avatarUrl, setAvatarUrl] = useState('');
    const [bio, setBio] = useState('');
    const [socials, setSocials] = useState<SocialLink[]>([]);
    const [newPlatform, setNewPlatform] = useState('');
    const [newUrl, setNewUrl] = useState('');

    const [saving, setSaving] = useState(false);
    const [saveMsg, setSaveMsg] = useState<string | null>(null);
    const [saveErr, setSaveErr] = useState<string | null>(null);

    // Sync form fields from SpacetimeDB `user_public_profile` or SpacetimeAuth OIDC defaults
    useEffect(() => {
        const metaFirst = typeof existingMeta.firstName === 'string' ? existingMeta.firstName : '';
        const metaLast = typeof existingMeta.lastName === 'string' ? existingMeta.lastName : '';

        const initialFirst = metaFirst || authUser?.givenName || '';
        const initialLast = metaLast || authUser?.familyName || '';
        const suggestedHandle =
            myPublicProfile?.handle ||
            authUser?.preferredUsername ||
            authUser?.nickname ||
            '';
        const suggestedDisplay =
            myPublicProfile?.displayName ||
            [initialFirst, initialLast].filter(Boolean).join(' ') ||
            authUser?.name ||
            '';

        setHandle(suggestedHandle);
        setFirstName(initialFirst);
        setLastName(initialLast);
        setDisplayName(suggestedDisplay);
        setRoleLabel(myPublicProfile?.roleLabel || '');
        setAvatarUrl(myPublicProfile?.avatarUrl || authUser?.picture || '');
        setBio(myPublicProfile?.bio || '');
        setSocials(parseSocialsJson(myPublicProfile?.socialsJson ?? '[]'));
    }, [myPublicProfile, existingMeta, authUser]);

    // Sync XP/level from SpacetimeDB `profile`
    useEffect(() => {
        if (!connection || !isConnected || !identity) return;
        const sync = () => {
            for (const row of connection.db.profile.iter()) {
                if (row.id.toHexString() === identity) {
                    setXpState({ xp: Number(row.xp), level: Number(row.level) });
                    return;
                }
            }
        };
        sync();
        connection.db.profile.onInsert(sync);
        connection.db.profile.onUpdate(sync);
        return () => {
            connection.db.profile.removeOnInsert(sync);
            connection.db.profile.removeOnUpdate(sync);
        };
    }, [connection, isConnected, identity]);

    const gamesBySlug = useMemo(() => {
        const map = new Map<string, Game>();
        games.forEach((g) => map.set(g.slug, g));
        return map;
    }, [games]);

    const activityList = useMemo(() => Object.values(myActivityMap), [myActivityMap]);
    const favoriteGames = useMemo(
        () => activityList.filter((a) => a.isFavorite),
        [activityList]
    );
    const likedCount = useMemo(
        () => activityList.filter((a) => a.hasLiked).length,
        [activityList]
    );

    const myPosts = useMemo(
        () => (identity ? posts.filter((p) => p.authorId === identity) : []),
        [posts, identity]
    );

    const canWriteBlog = myPermissions.has(BLOG_PERMISSIONS.BLOG_WRITE_POST);
    const canEditAnyBlog = myPermissions.has(BLOG_PERMISSIONS.BLOG_EDIT_ANY_POST);
    const hasContentAccess = canWriteBlog || canEditAnyBlog;
    const hasSpecialPermissions = myPermissions.size > 0;

    // Ensure activeTab is always valid for the user's current permissions
    const resolvedTab: ProfileTab =
        (activeTab === 'content' && !hasContentAccess) ||
        (activeTab === 'permissions' && !hasSpecialPermissions)
            ? 'account'
            : activeTab;

    const nextLevelXp = Math.max(1, xpState.level) * 100;
    const progress = Math.min(100, (xpState.xp / nextLevelXp) * 100);

    const handleAddSocial = () => {
        const url = newUrl.trim();
        if (!url) return;
        const platform = newPlatform.trim() || 'Web';
        setSocials((prev) => [...prev, { platform, url }]);
        setNewPlatform('');
        setNewUrl('');
    };

    const handleRemoveSocial = (idx: number) => {
        setSocials((prev) => prev.filter((_, i) => i !== idx));
    };

    const handleSaveAccount = async (e: Event) => {
        e.preventDefault();
        if (!connection || saving) return;
        setSaving(true);
        setSaveMsg(null);
        setSaveErr(null);

        const cleanFirst = firstName.trim();
        const cleanLast = lastName.trim();
        const computedDisplay =
            displayName.trim() || [cleanFirst, cleanLast].filter(Boolean).join(' ').trim();

        const nextMeta: Record<string, unknown> = {
            ...existingMeta,
            firstName: cleanFirst,
            lastName: cleanLast,
            nickname: handle.trim().toLowerCase(),
        };

        try {
            await connection.reducers.upsertPublicProfile({
                handle: handle.trim().toLowerCase(),
                displayName: computedDisplay,
                avatarUrl: avatarUrl.trim(),
                bio: bio.trim(),
                roleLabel: roleLabel.trim(),
                socialsJson: JSON.stringify(socials),
                metadataJson: JSON.stringify(nextMeta),
            });
            setSaveMsg('Los datos de tu perfil se guardaron correctamente.');
        } catch (err) {
            setSaveErr(err instanceof Error ? err.message : String(err));
        } finally {
            setSaving(false);
        }
    };

    if (!isAuthenticated) {
        return (
            <PageLayout backButton>
                <div className="max-w-xl mx-auto py-16 text-center space-y-5">
                    <div className="mx-auto w-16 h-16 rounded-2xl bg-accent-teal-dark/20 border border-accent-teal-dark/40 flex items-center justify-center text-accent-teal">
                        <FontAwesomeIcon icon={faUser} size="xl" />
                    </div>
                    <h1 className="text-3xl font-black text-white">Tu Perfil en Venezuela Juega</h1>
                    <p className="text-sm text-base-content/70 leading-relaxed">
                        Inicia sesión para configurar tu nombre de usuario, nombre y apellido, conservar tus puntos y favoritos entre dispositivos, y gestionar tus contenidos.
                    </p>
                    <button
                        type="button"
                        onClick={() => login()}
                        disabled={!isAuthConfigured}
                        className="btn btn-primary rounded-2xl font-bold gap-2 px-8"
                    >
                        <FontAwesomeIcon icon={faRightToBracket} />
                        Iniciar sesión
                    </button>
                </div>
            </PageLayout>
        );
    }

    const headerDisplayName = displayName || authUser?.name || authUser?.email || 'Jugador';
    const initialLetter = headerDisplayName.trim().charAt(0).toUpperCase() || 'U';

    return (
        <PageLayout backButton>
            <div className="max-w-4xl mx-auto pb-16 space-y-6">
                {/* Hero Profile Banner */}
                <section className="rounded-3xl border border-surface-700 bg-gradient-to-br from-base-200 via-base-200 to-accent-teal-dark/15 p-6 md:p-8 shadow-2xl">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                        <div className="flex items-center gap-5 min-w-0">
                            <div className="w-20 h-20 rounded-2xl bg-base-300 border-2 border-accent-teal-dark/50 flex items-center justify-center text-2xl font-black text-accent-teal overflow-hidden flex-shrink-0 shadow-lg">
                                {avatarUrl ? (
                                    <img src={avatarUrl} alt={headerDisplayName} className="w-full h-full object-cover" />
                                ) : (
                                    <span>{initialLetter}</span>
                                )}
                            </div>
                            <div className="min-w-0 space-y-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                    <h1 className="text-2xl md:text-3xl font-black text-white truncate">
                                        {headerDisplayName}
                                    </h1>
                                    <FontAwesomeIcon icon={faCircleCheck} className="text-emerald-400 text-sm" />
                                </div>
                                <div className="flex items-center gap-2 flex-wrap text-xs">
                                    {handle && (
                                        <span className="font-mono text-accent-teal font-bold">@{handle}</span>
                                    )}
                                    {roleLabel && (
                                        <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-base-content/80 font-semibold">
                                            {roleLabel}
                                        </span>
                                    )}
                                </div>
                                {authUser?.email && (
                                    <p className="text-xs text-base-content/60 truncate">{authUser.email}</p>
                                )}
                            </div>
                        </div>

                        {/* Level & XP Box */}
                        <div className="rounded-2xl border border-surface-700 bg-base-100/50 px-5 py-3.5 min-w-[200px] space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                                <span className="font-black uppercase tracking-wider text-accent-teal">
                                    Nivel {xpState.level}
                                </span>
                                <span className="font-mono text-base-content/75">
                                    {xpState.xp} / {nextLevelXp} XP
                                </span>
                            </div>
                            <progress className="progress progress-accent w-full h-2" value={progress} max="100" />
                            <div className="text-[10px] text-base-content/50">
                                {favoriteGames.length} favoritos · {likedCount} likes
                            </div>
                        </div>
                    </div>
                </section>

                {/* Navigation Tabs (only show sections the user has access to) */}
                <div className="flex flex-wrap gap-2 border-b border-surface-700 pb-3">
                    <button
                        type="button"
                        onClick={() => setActiveTab('account')}
                        className={`btn btn-sm rounded-xl font-bold gap-2 ${resolvedTab === 'account' ? 'btn-primary' : 'btn-ghost text-base-content/70'}`}
                    >
                        <FontAwesomeIcon icon={faUser} className="text-xs" />
                        Cuenta y Perfil
                    </button>

                    <button
                        type="button"
                        onClick={() => setActiveTab('favorites')}
                        className={`btn btn-sm rounded-xl font-bold gap-2 ${resolvedTab === 'favorites' ? 'btn-primary' : 'btn-ghost text-base-content/70'}`}
                    >
                        <FontAwesomeIcon icon={faStar} className="text-xs" />
                        Favoritos y Actividad ({favoriteGames.length})
                    </button>

                    {hasContentAccess && (
                        <button
                            type="button"
                            onClick={() => setActiveTab('content')}
                            className={`btn btn-sm rounded-xl font-bold gap-2 ${resolvedTab === 'content' ? 'btn-primary' : 'btn-ghost text-base-content/70'}`}
                        >
                            <FontAwesomeIcon icon={faLayerGroup} className="text-xs" />
                            Contenidos
                        </button>
                    )}

                    {hasSpecialPermissions && (
                        <button
                            type="button"
                            onClick={() => setActiveTab('permissions')}
                            className={`btn btn-sm rounded-xl font-bold gap-2 ${resolvedTab === 'permissions' ? 'btn-primary' : 'btn-ghost text-base-content/70'}`}
                        >
                            <FontAwesomeIcon icon={faShieldHalved} className="text-xs" />
                            Permisos
                        </button>
                    )}
                </div>

                {/* Tab 1: Account & Basic Info */}
                {resolvedTab === 'account' && (
                    <form
                        onSubmit={handleSaveAccount}
                        className="rounded-3xl border border-surface-700 bg-base-200 p-6 md:p-8 space-y-5"
                    >
                        <div>
                            <h2 className="text-base font-black text-white">Información básica de tu cuenta</h2>
                            <p className="text-xs text-base-content/60 mt-0.5">
                                Personaliza cómo te ves en Venezuela Juega. Tu correo vinculado permanece protegido y no se puede modificar desde aquí.
                            </p>
                        </div>

                        {saveMsg && <div className="alert alert-success text-xs rounded-xl">{saveMsg}</div>}
                        {saveErr && <div className="alert alert-error text-xs rounded-xl">{saveErr}</div>}

                        {/* Read-only Linked Email (not editable, not submitted) */}
                        {authUser?.email && (
                            <div className="form-control">
                                <span className="label-text text-xs font-bold text-base-content/70 mb-1 flex items-center gap-1.5">
                                    <FontAwesomeIcon icon={faLock} className="text-[10px] text-base-content/50" />
                                    Correo electrónico vinculado
                                </span>
                                <input
                                    type="email"
                                    value={authUser.email}
                                    disabled
                                    readOnly
                                    aria-readonly="true"
                                    className="input input-bordered input-sm bg-base-300/30 text-base-content/60 cursor-not-allowed"
                                />
                            </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <label className="form-control">
                                <span className="label-text text-xs font-bold text-base-content/70 mb-1">
                                    Nombre de usuario / Nickname *
                                </span>
                                <div className="join w-full">
                                    <span className="join-item px-3 flex items-center bg-base-300 border border-surface-700 text-xs font-mono text-accent-teal">
                                        @
                                    </span>
                                    <input
                                        type="text"
                                        required
                                        minLength={3}
                                        maxLength={32}
                                        value={handle}
                                        onInput={(e) => setHandle((e.target as HTMLInputElement).value)}
                                        placeholder="mi_usuario"
                                        className="input input-bordered input-sm join-item w-full bg-base-300/60 font-mono"
                                    />
                                </div>
                            </label>

                            <label className="form-control">
                                <span className="label-text text-xs font-bold text-base-content/70 mb-1">
                                    Nombre visible *
                                </span>
                                <input
                                    type="text"
                                    required
                                    maxLength={80}
                                    value={displayName}
                                    onInput={(e) => setDisplayName((e.target as HTMLInputElement).value)}
                                    placeholder="Cómo quieres aparecer en la comunidad"
                                    className="input input-bordered input-sm bg-base-300/60"
                                />
                            </label>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <label className="form-control">
                                <span className="label-text text-xs font-bold text-base-content/70 mb-1">
                                    Nombre
                                </span>
                                <input
                                    type="text"
                                    maxLength={60}
                                    value={firstName}
                                    onInput={(e) => setFirstName((e.target as HTMLInputElement).value)}
                                    placeholder="Tu nombre"
                                    className="input input-bordered input-sm bg-base-300/60"
                                />
                            </label>

                            <label className="form-control">
                                <span className="label-text text-xs font-bold text-base-content/70 mb-1">
                                    Apellido
                                </span>
                                <input
                                    type="text"
                                    maxLength={60}
                                    value={lastName}
                                    onInput={(e) => setLastName((e.target as HTMLInputElement).value)}
                                    placeholder="Tu apellido"
                                    className="input input-bordered input-sm bg-base-300/60"
                                />
                            </label>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <label className="form-control">
                                <span className="label-text text-xs font-bold text-base-content/70 mb-1">
                                    Rol / Etiqueta pública
                                </span>
                                <input
                                    type="text"
                                    maxLength={80}
                                    value={roleLabel}
                                    onInput={(e) => setRoleLabel((e.target as HTMLInputElement).value)}
                                    placeholder="Desarrollador Indie, Artista, Jugador…"
                                    className="input input-bordered input-sm bg-base-300/60"
                                />
                            </label>

                            <label className="form-control">
                                <span className="label-text text-xs font-bold text-base-content/70 mb-1">
                                    URL del Avatar
                                </span>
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
                            <div className="flex justify-between items-center mb-1">
                                <span className="label-text text-xs font-bold text-base-content/70">Biografía</span>
                                <span className="text-[10px] text-base-content/50">{bio.length}/500</span>
                            </div>
                            <textarea
                                rows={3}
                                maxLength={500}
                                value={bio}
                                onInput={(e) => setBio((e.target as HTMLTextAreaElement).value)}
                                placeholder="Cuéntale a la comunidad qué juegas o qué proyectos creas…"
                                className="textarea textarea-bordered bg-base-300/60 text-sm"
                            />
                        </label>

                        {/* Socials */}
                        <div className="space-y-2.5">
                            <span className="text-xs font-bold text-base-content/70">Enlaces y redes</span>
                            {socials.length > 0 && (
                                <ul className="space-y-1.5">
                                    {socials.map((s, idx) => (
                                        <li
                                            key={`${s.platform}-${idx}`}
                                            className="flex items-center justify-between gap-2 rounded-xl bg-base-300/50 border border-surface-700 px-3 py-2 text-xs"
                                        >
                                            <span className="truncate">
                                                <strong className="text-white mr-2">{s.platform}:</strong>
                                                <span className="text-accent-teal">{s.url}</span>
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => handleRemoveSocial(idx)}
                                                className="btn btn-ghost btn-xs text-error"
                                                aria-label="Eliminar enlace"
                                            >
                                                <FontAwesomeIcon icon={faTrash} />
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                            <div className="flex flex-col sm:flex-row gap-2">
                                <input
                                    type="text"
                                    value={newPlatform}
                                    onInput={(e) => setNewPlatform((e.target as HTMLInputElement).value)}
                                    placeholder="Plataforma (Itch.io, GitHub…)"
                                    className="input input-bordered input-sm bg-base-300/60 sm:w-44"
                                />
                                <input
                                    type="url"
                                    value={newUrl}
                                    onInput={(e) => setNewUrl((e.target as HTMLInputElement).value)}
                                    placeholder="https://..."
                                    className="input input-bordered input-sm bg-base-300/60 flex-1"
                                />
                                <button
                                    type="button"
                                    onClick={handleAddSocial}
                                    className="btn btn-outline border-surface-700 btn-sm rounded-xl gap-1"
                                >
                                    <FontAwesomeIcon icon={faPlus} />
                                    Añadir
                                </button>
                            </div>
                        </div>

                        <div className="pt-2 flex justify-end">
                            <button
                                type="submit"
                                disabled={saving || !isConnected}
                                className="btn btn-primary rounded-xl font-bold px-6"
                            >
                                {saving ? 'Guardando…' : 'Guardar cambios'}
                            </button>
                        </div>
                    </form>
                )}

                {/* Tab 2: Favorites & Activity */}
                {resolvedTab === 'favorites' && (
                    <section className="rounded-3xl border border-surface-700 bg-base-200 p-6 space-y-5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <h2 className="text-base font-black text-white">
                                Juegos Favoritos ({favoriteGames.length})
                            </h2>
                            <span className="text-xs text-base-content/60">
                                {activityList.length} juegos visitados · {likedCount} corazones dados
                            </span>
                        </div>

                        {favoriteGames.length === 0 ? (
                            <div className="py-12 text-center space-y-3">
                                <p className="text-sm text-base-content/60">
                                    Aún no has guardado juegos favoritos.
                                </p>
                                <button
                                    type="button"
                                    onClick={() => route('/')}
                                    className="btn btn-primary btn-sm rounded-xl font-bold"
                                >
                                    Explorar catálogo
                                </button>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                {favoriteGames.map((fav) => {
                                    const game = gamesBySlug.get(fav.gameSlug);
                                    return (
                                        <button
                                            key={fav.gameSlug}
                                            type="button"
                                            onClick={() => route(`/game/${fav.gameSlug}`)}
                                            className="flex items-center gap-3.5 p-3 rounded-2xl bg-base-300/40 hover:bg-base-300/80 border border-surface-700 transition-all text-left cursor-pointer group"
                                        >
                                            <div className="w-14 h-14 rounded-xl overflow-hidden bg-base-300 flex-shrink-0 border border-surface-700 flex items-center justify-center">
                                                {game?.imageUrl ? (
                                                    <img
                                                        src={game.imageUrl}
                                                        alt={game.title}
                                                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                                                    />
                                                ) : (
                                                    <FontAwesomeIcon icon={faGamepad} className="text-base-content/50" />
                                                )}
                                            </div>
                                            <div className="min-w-0">
                                                <div className="text-sm font-bold text-white group-hover:text-accent-teal transition-colors truncate capitalize">
                                                    {game?.title || fav.gameSlug.replace(/-/g, ' ')}
                                                </div>
                                                <div className="text-xs text-base-content/60">
                                                    {fav.visitCount} visitas {fav.hasLiked ? '· ❤️' : ''}
                                                </div>
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </section>
                )}

                {/* Tab 3: Contenidos (only rendered if user has content permissions) */}
                {resolvedTab === 'content' && hasContentAccess && (
                    <section className="rounded-3xl border border-surface-700 bg-base-200 p-6 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h2 className="text-base font-black text-white">
                                    Mis artículos del blog ({myPosts.length})
                                </h2>
                                <p className="text-xs text-base-content/60">
                                    Gestiona tus borradores y artículos publicados.
                                </p>
                            </div>
                            {canWriteBlog && (
                                <button
                                    type="button"
                                    onClick={() => route('/blog/new')}
                                    className="btn btn-primary btn-sm rounded-xl font-bold gap-2"
                                >
                                    <FontAwesomeIcon icon={faPenNib} />
                                    Nuevo artículo
                                </button>
                            )}
                        </div>

                        {myPosts.length === 0 ? (
                            <p className="text-xs text-base-content/60 py-4">
                                Todavía no has publicado ningún artículo.
                            </p>
                        ) : (
                            <div className="space-y-2">
                                {myPosts.map((post) => (
                                    <div
                                        key={post.id}
                                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-surface-700 bg-base-300/40 p-4"
                                    >
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-2">
                                                <span className="text-sm font-bold text-white truncate">
                                                    {post.title}
                                                </span>
                                                <span className="badge badge-xs badge-outline">
                                                    {post.status}
                                                </span>
                                            </div>
                                            <p className="text-xs text-base-content/60 truncate mt-0.5">
                                                /{post.slug}
                                            </p>
                                        </div>
                                        <div className="flex gap-2 flex-shrink-0">
                                            <button
                                                type="button"
                                                onClick={() => route(`/blog/${post.slug}`)}
                                                className="btn btn-ghost btn-xs rounded-lg"
                                            >
                                                Ver
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => route(`/blog/edit/${post.slug}`)}
                                                className="btn btn-outline border-surface-700 btn-xs rounded-lg"
                                            >
                                                Editar
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>
                )}

                {/* Tab 4: Permisos (only rendered if user has special permissions) */}
                {resolvedTab === 'permissions' && hasSpecialPermissions && (
                    <section className="rounded-3xl border border-surface-700 bg-base-200 p-6 space-y-4">
                        <div>
                            <h2 className="text-base font-black text-white">Permisos de tu cuenta</h2>
                            <p className="text-xs text-base-content/60 mt-0.5">
                                Capacidades especiales habilitadas para tu perfil en Venezuela Juega.
                            </p>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                            {Array.from(myPermissions).map((perm) => {
                                const info = PERMISSION_INFO[perm];
                                return (
                                    <div
                                        key={perm}
                                        className="rounded-2xl border border-accent-teal-dark/40 bg-accent-teal-dark/10 p-4 space-y-1"
                                    >
                                        <div className="text-xs font-black text-white">
                                            {info?.label || perm}
                                        </div>
                                        {info?.desc && (
                                            <p className="text-[11px] text-base-content/70 leading-relaxed">
                                                {info.desc}
                                            </p>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </section>
                )}
            </div>
        </PageLayout>
    );
};

export default ProfilePage;
