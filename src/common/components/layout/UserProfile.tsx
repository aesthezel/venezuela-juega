import { useState, useEffect, useMemo, useRef } from 'preact/hooks';
import { route } from 'preact-router';
import { useSpacetimeDB } from '@/spacetimedb/connection';
import { Game } from '@/types';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faUser,
    faStar,
    faClose,
    faGamepad,
    faRightToBracket,
    faRightFromBracket,
    faShieldHalved,
    faPenNib,
    faCircleCheck,
    faChevronRight,
    faSliders,
} from '@fortawesome/free-solid-svg-icons';

interface UserProfileProps {
    games?: Game[];
    jamGames?: Game[];
}

const PERMISSION_LABELS: Record<string, string> = {
    system_manage_permissions: 'Admin',
    system_manage_roles: 'Gestor Roles',
    system_manage_config: 'Config',
    blog_write_post: 'Autor del Blog',
    blog_edit_any_post: 'Editor',
    blog_manage_editors: 'Coord. Editores',
    blog_delete_any_post: 'Gestor Blog',
    blog_delete_comments: 'Moderador',
};

const ROLE_LABELS: Record<string, string> = {
    admin: 'Admin',
    superadmin: 'Superadmin',
    blog_author: 'Autor del Blog',
    author: 'Autor del Blog',
    blog_editor: 'Editor',
    editor: 'Editor',
    moderator: 'Moderador',
};

const UserProfile = ({ games = [], jamGames = [] }: UserProfileProps) => {
    const {
        connection,
        identity,
        isConnected,
        isAuthenticated,
        isAuthLoading,
        isAuthConfigured,
        authUser,
        myPublicProfile,
        myPermissions,
        authError,
        login,
        logout,
    } = useSpacetimeDB();

    const [profileReady, setProfileReady] = useState(false);
    const [profile, setProfile] = useState<{ xp: bigint; level: number } | null>(null);
    const [showMenu, setShowMenu] = useState(false);
    const [favorites, setFavorites] = useState<any[]>([]);
    const [authBusy, setAuthBusy] = useState(false);
    const [localAuthError, setLocalAuthError] = useState<string | null>(null);
    const [hasInteracted, setHasInteracted] = useState(() => {
        if (typeof window === 'undefined') return true;
        return localStorage.getItem('vj_profile_interacted') === 'true';
    });
    const dropdownRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!showMenu) return;
        const onPointerDown = (event: MouseEvent) => {
            if (!dropdownRef.current?.contains(event.target as Node)) {
                setShowMenu(false);
            }
        };
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') setShowMenu(false);
        };
        document.addEventListener('mousedown', onPointerDown);
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('mousedown', onPointerDown);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [showMenu]);

    const allGamesMap = useMemo(() => {
        const map = new Map<string, Game>();
        [...games, ...jamGames].forEach((g) => map.set(g.slug, g));
        return map;
    }, [games, jamGames]);

    useEffect(() => {
        setProfile(null);
        setProfileReady(false);
        setFavorites([]);

        if (!isConnected || !identity || !connection) return;

        const updateProfile = () => {
            const rows = Array.from(connection.db.profile.iter());
            const myProfile = rows.find((r) => r.id.toHexString() === identity);
            if (myProfile) {
                setProfile({ xp: myProfile.xp, level: Number(myProfile.level) });
            }
            setProfileReady(true);
        };

        const updateActivity = () => {
            const myFavorites = Array.from(connection.db.my_activity.iter()).filter(
                (row) => row.isFavorite === true
            );
            setFavorites(myFavorites);
        };

        updateProfile();
        updateActivity();

        connection.db.profile.onInsert(updateProfile);
        connection.db.profile.onUpdate(updateProfile);
        connection.db.my_activity.onInsert(updateActivity);
        connection.db.my_activity.onUpdate(updateActivity);
        connection.db.my_activity.onDelete(updateActivity);

        return () => {
            connection.db.profile.removeOnInsert(updateProfile);
            connection.db.profile.removeOnUpdate(updateProfile);
            connection.db.my_activity.removeOnInsert(updateActivity);
            connection.db.my_activity.removeOnUpdate(updateActivity);
            connection.db.my_activity.removeOnDelete(updateActivity);
        };
    }, [isConnected, identity, connection]);

    const handleToggleMenu = () => {
        setShowMenu((prev) => !prev);
        if (!hasInteracted) {
            setHasInteracted(true);
            localStorage.setItem('vj_profile_interacted', 'true');
        }
    };

    const handleNavigate = (path: string) => {
        setShowMenu(false);
        route(path);
    };

    const handleLogin = async () => {
        if (authBusy || isAuthLoading) return;
        setAuthBusy(true);
        setLocalAuthError(null);
        try {
            await login();
        } catch (err) {
            setLocalAuthError(
                err instanceof Error ? err.message : 'No se pudo iniciar sesión con SpacetimeAuth.'
            );
            setAuthBusy(false);
        }
    };

    const handleLogout = async () => {
        if (authBusy) return;
        setAuthBusy(true);
        setLocalAuthError(null);
        try {
            await logout();
            setShowMenu(false);
        } finally {
            setAuthBusy(false);
        }
    };

    const roleBadges = useMemo(() => {
        const labels = new Set<string>();
        if (myPermissions) {
            myPermissions.forEach((perm) => {
                if (perm === 'backoffice_access_panel') return;
                labels.add(PERMISSION_LABELS[perm] ?? perm);
            });
        }
        if (authUser?.roles) {
            authUser.roles.forEach((role) => {
                const key = role.trim().toLowerCase();
                if (!key) return;
                labels.add(ROLE_LABELS[key] ?? PERMISSION_LABELS[key] ?? role);
            });
        }
        return Array.from(labels);
    }, [myPermissions, authUser?.roles]);

    const canWriteBlog = Boolean(myPermissions?.has('blog_write_post'));

    const displayLevel = profileReady ? (profile?.level.toString() ?? '1') : '—';
    const displayXP = profile?.xp.toString() || '0';
    const nextLevelXP = (Number(profile?.level) || 1) * 100;
    const progress = Math.min(100, (Number(displayXP) / nextLevelXP) * 100);

    const avatarUrl = myPublicProfile?.avatarUrl || authUser?.picture || '';
    const displayName =
        myPublicProfile?.displayName ||
        authUser?.name ||
        authUser?.nickname ||
        authUser?.preferredUsername ||
        authUser?.email ||
        'Jugador verificado';
    const handleLabel = myPublicProfile?.handle
        ? `@${myPublicProfile.handle}`
        : authUser?.preferredUsername
            ? `@${authUser.preferredUsername}`
            : '';
    const triggerTitle = isAuthenticated
        ? handleLabel || displayName
        : `Nivel ${displayLevel}`;
    const userInitial = displayName.trim().charAt(0).toUpperCase();
    const visibleError = localAuthError || authError;

    return (
        <div ref={dropdownRef} className="relative">
            {/* Compact Header Trigger */}
            <button
                type="button"
                aria-expanded={showMenu}
                aria-controls="profile-menu"
                className="flex items-center gap-2.5 bg-white/5 hover:bg-white/10 backdrop-blur-md px-1.5 py-1.5 md:pl-3.5 md:pr-1.5 rounded-full md:rounded-2xl border border-surface-700 hover:border-accent-teal-dark/50 shadow-lg cursor-pointer transition-all group relative"
                onClick={handleToggleMenu}
            >
                <span className="sr-only">Abrir perfil y actividad</span>
                {!hasInteracted && !isAuthenticated && (
                    <span className="absolute -top-0.5 -left-0.5 z-50" aria-hidden="true">
                        <span className="block w-2.5 h-2.5 bg-secondary rounded-full border-2 border-base-100 animate-pulse" />
                    </span>
                )}

                <span className="hidden md:flex flex-col items-end pr-0.5 max-w-[136px]">
                    {profileReady || isAuthenticated ? (
                        <>
                            <span className="text-[11px] font-bold text-white leading-none truncate max-w-full">
                                {triggerTitle}
                            </span>
                            <span className="flex items-center gap-1.5 mt-1">
                                <span className="text-[9px] font-black uppercase tracking-wider text-accent-teal">
                                    Nv. {displayLevel}
                                </span>
                                <progress
                                    className="progress progress-accent w-12 h-1"
                                    value={progress}
                                    max="100"
                                    aria-label="Progreso de experiencia"
                                />
                            </span>
                        </>
                    ) : (
                        <span className="flex flex-col items-end gap-1" aria-hidden="true">
                            <span className="block h-2.5 w-14 rounded bg-surface-700 animate-pulse" />
                            <span className="block h-1 w-16 rounded bg-surface-700 animate-pulse mt-0.5" />
                        </span>
                    )}
                </span>

                <span className="relative" aria-hidden="true">
                    <span className="w-9 h-9 rounded-full bg-base-300 flex items-center justify-center text-accent shadow-inner border border-surface-700 transition-transform group-hover:scale-95 overflow-hidden">
                        {isAuthenticated && avatarUrl ? (
                            <img src={avatarUrl} alt={displayName} className="w-full h-full object-cover" />
                        ) : isAuthenticated && userInitial ? (
                            <span className="text-xs font-black text-accent-teal">{userInitial}</span>
                        ) : (
                            <FontAwesomeIcon icon={faUser} className="text-sm" />
                        )}
                    </span>
                    {isAuthenticated && (
                        <span
                            className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-base-100"
                            title="Sesión activa"
                        />
                    )}
                </span>
            </button>

            {/* Clean, Compact Floating Popover */}
            {showMenu && (
                <div
                    id="profile-menu"
                    role="dialog"
                    aria-label="Menú de perfil"
                    className="absolute right-0 mt-3 w-[312px] max-w-[calc(100vw-24px)] rounded-2xl bg-base-200/95 backdrop-blur-xl border border-surface-700 shadow-2xl z-[100] overflow-hidden"
                >
                    {/* Identity Header */}
                    <div className="p-4 flex items-center justify-between gap-3 border-b border-surface-700/80 bg-base-300/30">
                        <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-xl bg-accent-teal-dark/20 border border-accent-teal-dark/40 flex items-center justify-center text-accent-teal font-black text-sm flex-shrink-0 overflow-hidden">
                                {isAuthenticated && avatarUrl ? (
                                    <img src={avatarUrl} alt={displayName} className="w-full h-full object-cover" />
                                ) : isAuthenticated ? (
                                    <span>{userInitial || 'U'}</span>
                                ) : (
                                    <FontAwesomeIcon icon={faUser} />
                                )}
                            </div>
                            <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                    <h3 className="text-xs font-black text-white truncate">
                                        {isAuthenticated ? displayName : 'Visitante'}
                                    </h3>
                                    {isAuthenticated && (
                                        <FontAwesomeIcon
                                            icon={faCircleCheck}
                                            className="text-[11px] text-emerald-400 flex-shrink-0"
                                        />
                                    )}
                                </div>
                                <p className="text-[11px] text-base-content/60 truncate">
                                    {isAuthenticated
                                        ? handleLabel || authUser?.email || 'Sesión activa'
                                        : 'Modo invitado'}
                                </p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => setShowMenu(false)}
                            className="w-8 h-8 flex-shrink-0 flex items-center justify-center rounded-lg hover:bg-white/10 text-base-content/60 hover:text-white transition-colors cursor-pointer"
                            aria-label="Cerrar panel de perfil"
                        >
                            <FontAwesomeIcon icon={faClose} className="text-xs" />
                        </button>
                    </div>

                    {/* Compact Level & XP Strip */}
                    <div className="px-4 py-3 border-b border-surface-700/60 bg-base-100/20 space-y-1.5">
                        <div className="flex items-center justify-between text-[11px]">
                            <span className="font-black text-accent-teal uppercase tracking-wider">
                                {isConnected ? `Nivel ${profileReady ? displayLevel : '…'}` : 'Conectando…'}
                            </span>
                            <span className="font-mono text-base-content/70">
                                {isConnected && profileReady ? `${displayXP} / ${nextLevelXP} XP` : '…'}
                            </span>
                        </div>
                        <progress
                            className="progress progress-accent w-full h-1.5"
                            value={progress}
                            max="100"
                        />
                    </div>

                    {/* Body: Guest Invitation OR Authenticated Quick Actions */}
                    <div className="p-3 space-y-2.5">
                        {!isAuthenticated ? (
                            <div className="rounded-xl border border-accent-teal-dark/40 bg-gradient-to-br from-accent-teal-dark/15 to-accent-indigo/10 p-3.5 space-y-2.5">
                                <div className="space-y-1">
                                    <p className="text-xs font-black text-white">Guarda tu progreso para siempre</p>
                                    <p className="text-[11px] text-base-content/75 leading-relaxed">
                                        Inicia sesión para conservar tus puntos, nivel, likes y favoritos entre sesiones y personalizar tu perfil.
                                    </p>
                                </div>
                                {visibleError && (
                                    <p className="text-[11px] text-error font-semibold">{visibleError}</p>
                                )}
                                <button
                                    type="button"
                                    onClick={handleLogin}
                                    disabled={!isAuthConfigured || authBusy || isAuthLoading}
                                    className="btn btn-primary btn-sm w-full rounded-xl font-bold gap-2"
                                >
                                    <FontAwesomeIcon icon={faRightToBracket} />
                                    {authBusy ? 'Redirigiendo…' : 'Iniciar sesión'}
                                </button>
                                {!isAuthConfigured && (
                                    <p className="text-[10px] text-base-content/60 text-center">
                                        Configura <code className="font-mono">VITE_SPACETIMEAUTH_CLIENT_ID</code>.
                                    </p>
                                )}
                            </div>
                        ) : (
                            <>
                                {visibleError && (
                                    <p className="text-[11px] text-error font-semibold px-1">{visibleError}</p>
                                )}

                                {roleBadges.length > 0 && (
                                    <div className="flex flex-wrap items-center gap-1 px-1">
                                        <FontAwesomeIcon
                                            icon={faShieldHalved}
                                            className="text-[10px] text-accent-teal mr-0.5"
                                        />
                                        {roleBadges.slice(0, 3).map((label) => (
                                            <span
                                                key={label}
                                                className="px-2 py-0.5 rounded-full bg-accent-teal-dark/25 border border-accent-teal-dark/40 text-accent-teal text-[10px] font-bold"
                                            >
                                                {label}
                                            </span>
                                        ))}
                                        {roleBadges.length > 3 && (
                                            <span className="text-[10px] text-base-content/50 font-bold">
                                                +{roleBadges.length - 3}
                                            </span>
                                        )}
                                    </div>
                                )}

                                <div className="space-y-1">
                                    <button
                                        type="button"
                                        onClick={() => handleNavigate('/profile')}
                                        className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-surface-700/80 transition-all text-left cursor-pointer group"
                                    >
                                        <span className="flex items-center gap-2.5 min-w-0">
                                            <FontAwesomeIcon icon={faSliders} className="text-xs text-accent-teal" />
                                            <span className="flex flex-col min-w-0">
                                                <span className="text-xs font-bold text-white">Mi Perfil y Cuenta</span>
                                                <span className="text-[10px] text-base-content/60 truncate">
                                                    {myPublicProfile?.handle
                                                        ? 'Editar datos, bio y actividad'
                                                        : 'Configura tu @usuario y nombre'}
                                                </span>
                                            </span>
                                        </span>
                                        <FontAwesomeIcon
                                            icon={faChevronRight}
                                            className="text-[10px] text-base-content/40 group-hover:text-white transition-colors"
                                        />
                                    </button>

                                    {canWriteBlog && (
                                        <button
                                            type="button"
                                            onClick={() => handleNavigate('/blog/new')}
                                            className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl bg-accent-teal-dark/15 hover:bg-accent-teal-dark/25 border border-accent-teal-dark/40 transition-all text-left cursor-pointer group"
                                        >
                                            <span className="flex items-center gap-2.5">
                                                <FontAwesomeIcon icon={faPenNib} className="text-xs text-accent-teal" />
                                                <span className="text-xs font-bold text-accent-teal">
                                                    Nuevo artículo del blog
                                                </span>
                                            </span>
                                            <FontAwesomeIcon
                                                icon={faChevronRight}
                                                className="text-[10px] text-accent-teal/60"
                                            />
                                        </button>
                                    )}
                                </div>
                            </>
                        )}

                        {/* Compact Favorites Preview (max 2 items) */}
                        <div className="rounded-xl border border-surface-700/70 bg-base-300/35 p-2.5 space-y-2">
                            <div className="flex items-center justify-between px-1">
                                <span className="text-[10px] font-black uppercase tracking-wider text-base-content/50 flex items-center gap-1.5">
                                    <FontAwesomeIcon icon={faStar} className="text-accent" />
                                    Favoritos ({favorites.length})
                                </span>
                                {isAuthenticated && favorites.length > 0 && (
                                    <button
                                        type="button"
                                        onClick={() => handleNavigate('/profile?tab=favorites')}
                                        className="text-[10px] font-bold text-accent-teal hover:underline cursor-pointer"
                                    >
                                        Ver todos
                                    </button>
                                )}
                            </div>
                            {favorites.length > 0 ? (
                                <ul className="space-y-1">
                                    {favorites.slice(0, 2).map((fav) => {
                                        const game = allGamesMap.get(fav.gameSlug);
                                        return (
                                            <li key={fav.gameSlug}>
                                                <button
                                                    type="button"
                                                    onClick={() => handleNavigate(`/game/${fav.gameSlug}`)}
                                                    className="w-full flex items-center gap-2.5 p-1.5 rounded-lg hover:bg-white/[0.06] transition-colors text-left cursor-pointer"
                                                >
                                                    <div className="w-7 h-7 rounded-md overflow-hidden bg-base-300 flex-shrink-0 border border-surface-700 flex items-center justify-center">
                                                        {game?.imageUrl ? (
                                                            <img
                                                                src={game.imageUrl}
                                                                alt={game.title}
                                                                className="w-full h-full object-cover"
                                                            />
                                                        ) : (
                                                            <FontAwesomeIcon icon={faGamepad} className="text-[10px] text-base-content/50" />
                                                        )}
                                                    </div>
                                                    <span className="text-xs font-semibold text-base-content truncate flex-1">
                                                        {game?.title || fav.gameSlug.replace(/-/g, ' ')}
                                                    </span>
                                                </button>
                                            </li>
                                        );
                                    })}
                                </ul>
                            ) : (
                                <p className="text-[11px] text-base-content/50 text-center py-1.5">
                                    Guarda tus juegos preferidos del catálogo.
                                </p>
                            )}
                        </div>
                    </div>

                    {/* Footer */}
                    {isAuthenticated && (
                        <div className="px-3 py-2.5 border-t border-surface-700/70 bg-base-100/20 flex items-center justify-between">
                            <span className="text-[10px] text-emerald-400 font-bold">
                                Sesión activa
                            </span>
                            <button
                                type="button"
                                onClick={handleLogout}
                                disabled={authBusy}
                                className="btn btn-ghost btn-xs text-base-content/70 hover:text-error gap-1.5 font-bold"
                            >
                                <FontAwesomeIcon icon={faRightFromBracket} />
                                {authBusy ? 'Cerrando…' : 'Cerrar sesión'}
                            </button>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default UserProfile;
