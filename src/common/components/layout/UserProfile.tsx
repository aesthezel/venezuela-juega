import { useState, useEffect, useMemo, useRef } from 'preact/hooks';
import { route } from 'preact-router';
import { useSpacetimeDB } from '@/spacetimedb/connection';
import { SITE_FEATURE_FLAGS, SITE_SECTIONS, useSiteConfig } from '@/spacetimedb/useSiteConfig';
import { useMyLootClaims } from '@/features/loot';
import { Game } from '@/types';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faUser,
    faStar,
    faClose,
    faClockRotateLeft,
    faGift,
    faUserPen,
    faPlus,
    faRightToBracket,
    faRightFromBracket,
    faShieldHalved,
    faPenNib,
    faCircleCheck,
    faChevronRight,
    faTowerBroadcast,
    faGamepad,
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
    catalog_view_entries: 'Catálogo',
    catalog_moderate_submissions: 'Mod Envíos',
    catalog_edit_games: 'Editor Catálogo',
    catalog_sync_sheets: 'Sync Sheets',
    streams_publish_channel: 'Streamer',
    streams_highlight_session: 'Curador Streams',
    streams_manage_any: 'Gestor Streams',
    streams_moderate_interactions: 'Mod Streams',
    developer_edit_assigned_games: 'Desarrollador',
    developer_manage_authorship: 'Gestor Autoría',
};

const ROLE_LABELS: Record<string, string> = {
    admin: 'Admin',
    superadmin: 'Superadmin',
    blog_author: 'Autor del Blog',
    author: 'Autor del Blog',
    blog_editor: 'Editor',
    editor: 'Editor',
    moderator: 'Moderador',
    streamer: 'Streamer',
    esports_organizer: 'Organizador Esports',
    developer: 'Desarrollador',
};

const RING_SIZE = 44;
const RING_STROKE = 2.5;
const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

const UserProfile = (_props: UserProfileProps) => {
    const {
        connection,
        identity,
        isConnected,
        isAuthenticated,
        isAuthLoading,
        isAuthConfigured,
        authUser,
        myPublicProfile,
        myActivityMap,
        myPermissions,
        authError,
        login,
        logout,
    } = useSpacetimeDB();

    const [profileReady, setProfileReady] = useState(false);
    const [profile, setProfile] = useState<{ xp: bigint; level: number } | null>(null);
    const [showMenu, setShowMenu] = useState(false);
    const [activityCounts, setActivityCounts] = useState({ favorites: 0, visited: 0 });
    const [authBusy, setAuthBusy] = useState(false);
    const [localAuthError, setLocalAuthError] = useState<string | null>(null);
    const [hasInteracted, setHasInteracted] = useState(() => {
        if (typeof window === 'undefined') return true;
        try {
            return localStorage.getItem('vj_profile_interacted') === 'true';
        } catch {
            return true;
        }
    });
    const lastIdentityRef = useRef<string | null>(identity);
    const dropdownRef = useRef<HTMLDivElement>(null);
    const triggerBtnRef = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        if (!showMenu) return;
        const onPointerDown = (event: MouseEvent) => {
            if (!dropdownRef.current?.contains(event.target as Node)) {
                setShowMenu(false);
            }
        };
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setShowMenu(false);
                triggerBtnRef.current?.focus();
            }
        };
        document.addEventListener('mousedown', onPointerDown);
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('mousedown', onPointerDown);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [showMenu]);

    useEffect(() => {
        // Stale-While-Reconnecting: only clear profile state when identity explicitly changes/logs out.
        if (identity !== lastIdentityRef.current) {
            lastIdentityRef.current = identity;
            setProfile(null);
            setProfileReady(false);
            setActivityCounts({ favorites: 0, visited: 0 });
        }

        if (!isConnected || !identity || !connection) return;

        let disposed = false;
        let rafId: number | null = null;

        const updateProfile = () => {
            if (disposed) return;
            const rows = Array.from(connection.db.profile.iter());
            const myProfile = rows.find((r) => r.id.toHexString() === identity);
            if (myProfile) {
                const nextXp = myProfile.xp;
                const nextLevel = Number(myProfile.level);
                setProfile((prev) =>
                    prev && prev.xp === nextXp && prev.level === nextLevel
                        ? prev
                        : { xp: nextXp, level: nextLevel }
                );
            }
            setProfileReady(true);
        };

        const scheduleProfile = () => {
            if (disposed) return;
            if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
                if (rafId === null) {
                    rafId = window.requestAnimationFrame(() => {
                        rafId = null;
                        updateProfile();
                    });
                }
            } else {
                updateProfile();
            }
        };

        updateProfile();

        connection.db.profile.onInsert(scheduleProfile);
        connection.db.profile.onUpdate(scheduleProfile);

        return () => {
            disposed = true;
            if (rafId !== null && typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') {
                window.cancelAnimationFrame(rafId);
                rafId = null;
            }
            connection.db.profile.removeOnInsert(scheduleProfile);
            connection.db.profile.removeOnUpdate(scheduleProfile);
        };
    }, [isConnected, identity, connection]);

    const derivedCounts = useMemo(() => {
        if (!myActivityMap) return activityCounts;
        const list = Object.values(myActivityMap);
        if (list.length === 0) return activityCounts;
        return {
            favorites: list.filter((a) => a.isFavorite).length,
            visited: list.filter((a) => a.visitCount > 0).length,
        };
    }, [myActivityMap, activityCounts]);

    const handleToggleMenu = () => {
        setShowMenu((prev) => !prev);
        if (!hasInteracted) {
            setHasInteracted(true);
            try {
                localStorage.setItem('vj_profile_interacted', 'true');
            } catch {
                /* ignore storage restrictions */
            }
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
        } finally {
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
                if (perm === 'backoffice_access_panel' || perm === 'loot_claim_drops') return;
                labels.add(PERMISSION_LABELS[perm] ?? 'Acceso especial');
            });
        }
        if (authUser?.roles) {
            authUser.roles.forEach((role) => {
                const key = role.trim().toLowerCase();
                if (!key || key === 'user') return;
                labels.add(ROLE_LABELS[key] ?? PERMISSION_LABELS[key] ?? role);
            });
        }
        return Array.from(labels);
    }, [myPermissions, authUser?.roles]);

    const { isFeatureEnabled } = useSiteConfig();
    const xpEnabled = isFeatureEnabled(SITE_FEATURE_FLAGS.XP, true);
    const blogEnabled = isFeatureEnabled(SITE_FEATURE_FLAGS.BLOG, true);
    const streamsEnabled = isFeatureEnabled(SITE_FEATURE_FLAGS.STREAMS, true);
    const addGameEnabled = isFeatureEnabled(SITE_SECTIONS.ADD_GAME, true);
    const lootKeysEnabled = isFeatureEnabled(SITE_FEATURE_FLAGS.LOOT_KEYS, true);
    const { claims: myLootClaims } = useMyLootClaims();
    const unopenedLootCount = useMemo(
        () => myLootClaims.filter((c) => c.openedAtMs === 0).length,
        [myLootClaims]
    );

    const canWriteBlog = blogEnabled && Boolean(myPermissions?.has('blog_write_post'));
    const canPublishStream =
        streamsEnabled &&
        Boolean(
            myPermissions?.has('streams_publish_channel') ||
                myPermissions?.has('streams_manage_any')
        );
    const hasDeveloperAccess =
        Boolean(myPermissions?.has('developer_edit_assigned_games')) ||
        Boolean(authUser?.roles?.some((r) => r.trim().toLowerCase() === 'developer'));

    const displayLevel = profileReady ? (profile?.level.toString() ?? '1') : '—';
    const displayXP = profile?.xp.toString() || '0';
    const nextLevelXP = (Number(profile?.level) || 1) * 100;
    const progress = Math.max(0, Math.min(100, (Number(displayXP) / nextLevelXP) * 100));
    const strokeDashoffset = RING_CIRCUMFERENCE - (progress / 100) * RING_CIRCUMFERENCE;

    const avatarUrl = myPublicProfile?.avatarUrl || authUser?.picture || '';
    const rawHandle = (
        myPublicProfile?.handle ||
        authUser?.preferredUsername ||
        authUser?.nickname ||
        ''
    ).trim();
    const handleLabel = rawHandle ? `@${rawHandle.replace(/^@+/, '')}` : '';
    const definedName = (myPublicProfile?.displayName || authUser?.name || '').trim();
    const showDistinctName =
        Boolean(definedName) &&
        definedName.toLowerCase() !== rawHandle.replace(/^@+/, '').toLowerCase();
    const fallbackName = definedName || handleLabel || authUser?.email || 'Jugador';
    const userInitial = (definedName || rawHandle || authUser?.email || 'U')
        .replace(/^@+/, '')
        .trim()
        .charAt(0)
        .toUpperCase();
    const visibleError = localAuthError || authError;

    const triggerSummary = xpEnabled && profileReady
        ? `Nivel ${displayLevel} · ${displayXP} / ${nextLevelXP} XP`
        : 'Perfil y actividad';

    return (
        <div ref={dropdownRef} className="relative flex items-center">
            {/* Minimal Avatar Trigger with Circular XP Outline & Level Badge */}
            <button
                ref={triggerBtnRef}
                type="button"
                aria-expanded={showMenu}
                aria-controls="profile-menu"
                aria-label="Abrir perfil y actividad"
                title={triggerSummary}
                onClick={handleToggleMenu}
                className="relative inline-flex items-center justify-center w-11 h-11 mb-1 rounded-full cursor-pointer group"
            >
                {!hasInteracted && !isAuthenticated && (
                    <span className="absolute top-0 right-0 z-20" aria-hidden="true">
                        <span className="block w-2.5 h-2.5 bg-vj-red rounded-full border-2 border-vj-bg animate-pulse" />
                    </span>
                )}

                {/* Circular XP Progress Outline */}
                {xpEnabled && (
                    <svg
                        viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}
                        className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none"
                        aria-hidden="true"
                    >
                        <circle
                            cx={RING_SIZE / 2}
                            cy={RING_SIZE / 2}
                            r={RING_RADIUS}
                            fill="none"
                            stroke="currentColor"
                            strokeWidth={RING_STROKE}
                            className="text-white/15"
                        />
                        <circle
                            cx={RING_SIZE / 2}
                            cy={RING_SIZE / 2}
                            r={RING_RADIUS}
                            fill="none"
                            stroke="currentColor"
                            strokeWidth={RING_STROKE}
                            strokeLinecap="round"
                            strokeDasharray={RING_CIRCUMFERENCE}
                            strokeDashoffset={profileReady ? strokeDashoffset : RING_CIRCUMFERENCE}
                            className="text-vj-yellow transition-[stroke-dashoffset] duration-500 ease-out"
                        />
                    </svg>
                )}

                {/* Avatar */}
                <span
                    className={`w-[35px] h-[35px] rounded-full bg-vj-surface-2 flex items-center justify-center text-vj-yellow shadow-inner overflow-hidden transition-transform duration-200 group-hover:scale-95 ${!xpEnabled ? 'ring-1 ring-vj-border' : ''}`}
                    aria-hidden="true"
                >
                    {isAuthenticated && avatarUrl ? (
                        <img src={avatarUrl} alt={fallbackName} className="w-full h-full object-cover" />
                    ) : isAuthenticated && userInitial ? (
                        <span className="text-xs font-black text-vj-cyan">{userInitial}</span>
                    ) : (
                        <FontAwesomeIcon icon={faUser} className="text-sm" aria-hidden="true" />
                    )}
                </span>

                {/* Level Number Badge Underneath */}
                {xpEnabled && (
                    <span
                        data-testid="profile-level-badge"
                        className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 z-10 min-w-[20px] h-[20px] px-1 rounded-full bg-vj-yellow text-vj-ink ring-2 ring-vj-bg text-xs font-black leading-none flex items-center justify-center shadow-md tabular-nums"
                    >
                        {displayLevel}
                    </span>
                )}
            </button>

            {/* Compact Popover Menu (Desktop & Mobile Responsive) */}
            {showMenu && (
                <div
                    id="profile-menu"
                    role="dialog"
                    aria-label="Menú de perfil"
                    className="max-sm:fixed max-sm:right-3 max-sm:top-[76px] max-sm:w-[min(276px,calc(100vw-24px))] sm:absolute sm:right-0 sm:top-full sm:mt-3 sm:w-[272px] max-h-[calc(100dvh-96px)] overflow-y-auto rounded-vj bg-vj-surface/95 backdrop-blur-xl border border-vj-border shadow-2xl z-[100]"
                >
                    {/* Compact Identity Header */}
                    <div className="px-3.5 py-3 flex items-center justify-between gap-2.5 border-b border-vj-hairline bg-vj-surface-2/40">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-9 h-9 rounded-full bg-vj-cyan/15 border border-vj-cyan/35 flex items-center justify-center text-vj-cyan font-black text-xs flex-shrink-0 overflow-hidden">
                                {isAuthenticated && avatarUrl ? (
                                    <img src={avatarUrl} alt={fallbackName} className="w-full h-full object-cover" />
                                ) : isAuthenticated ? (
                                    <span>{userInitial}</span>
                                ) : (
                                    <FontAwesomeIcon icon={faUser} className="text-xs" aria-hidden="true" />
                                )}
                            </div>
                            <div className="min-w-0">
                                {isAuthenticated ? (
                                    <>
                                        <div className="flex items-center gap-1.5 min-w-0">
                                            <span
                                                className={`text-xs truncate ${
                                                    handleLabel
                                                        ? 'font-mono font-bold text-vj-cyan'
                                                        : 'font-black text-vj-text'
                                                }`}
                                            >
                                                {handleLabel || fallbackName}
                                            </span>
                                            <FontAwesomeIcon
                                                icon={faCircleCheck}
                                                className="text-xs text-vj-lime flex-shrink-0"
                                                aria-hidden="true"
                                            />
                                        </div>
                                        {handleLabel && showDistinctName && (
                                            <p className="text-xs font-semibold text-vj-text-soft truncate">
                                                {definedName}
                                            </p>
                                        )}
                                    </>
                                ) : (
                                    <>
                                        <p className="text-xs font-black text-vj-text truncate">Visitante</p>
                                        <p className="text-xs text-vj-muted truncate">Modo invitado</p>
                                    </>
                                )}
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => {
                                setShowMenu(false);
                                triggerBtnRef.current?.focus();
                            }}
                            className="vj-hit-44 w-9 h-9 flex-shrink-0 flex items-center justify-center rounded-vj-sm hover:bg-vj-surface-2 text-vj-muted hover:text-vj-text transition-colors cursor-pointer"
                            aria-label="Cerrar panel de perfil"
                        >
                            <FontAwesomeIcon icon={faClose} className="text-xs" aria-hidden="true" />
                        </button>
                    </div>

                    {/* Compact Level & XP Strip */}
                    {(xpEnabled || (isAuthenticated && roleBadges.length > 0)) && (
                        <div className="px-3.5 py-2.5 border-b border-vj-hairline bg-vj-bg-deep/30 space-y-1.5">
                            {xpEnabled && (
                                <>
                                    <div className="flex items-center justify-between text-xs">
                                        <span className="font-black text-vj-yellow uppercase tracking-wider">
                                            {isConnected ? `Nivel ${profileReady ? displayLevel : '…'}` : 'Conectando…'}
                                        </span>
                                        <span className="font-mono text-vj-text-soft tabular-nums">
                                            {isConnected && profileReady ? `${displayXP} / ${nextLevelXP} XP` : '…'}
                                        </span>
                                    </div>
                                    <progress
                                        className="progress progress-accent w-full h-1.5"
                                        value={progress}
                                        max="100"
                                        aria-label="Progreso de experiencia"
                                    />
                                </>
                            )}
                            {isAuthenticated && roleBadges.length > 0 && (
                                <div className={`flex flex-wrap items-center gap-1 ${xpEnabled ? 'pt-1' : ''}`}>
                                    <FontAwesomeIcon
                                        icon={faShieldHalved}
                                        className="text-xs text-vj-cyan mr-0.5"
                                        aria-hidden="true"
                                    />
                                    {roleBadges.slice(0, 3).map((label) => (
                                        <span
                                            key={label}
                                            className="px-1.5 py-0.5 rounded-vj-sm bg-vj-cyan/15 border border-vj-cyan/35 text-vj-cyan text-xs font-bold leading-none"
                                        >
                                            {label}
                                        </span>
                                    ))}
                                    {roleBadges.length > 3 && (
                                        <span className="text-xs text-vj-muted font-bold">
                                            +{roleBadges.length - 3}
                                        </span>
                                    )}
                                </div>
                            )}
                        </div>
                    )}

                    {/* Body: Guest CTA + Shortcuts */}
                    <div className="p-2 space-y-1">
                        {visibleError && (
                            <p className="text-xs text-vj-red font-semibold px-2 py-1">{visibleError}</p>
                        )}

                        {!isAuthenticated ? (
                            <div className="rounded-vj-sm border border-vj-cyan/35 bg-gradient-to-br from-vj-cyan/15 to-vj-blue/10 p-3 space-y-2 mb-1">
                                <div className="space-y-0.5">
                                    <p className="text-xs font-black text-vj-text">Guarda tu progreso para siempre</p>
                                    <p className="text-xs text-vj-text-soft leading-snug">
                                        {xpEnabled
                                            ? 'Inicia sesión para conservar tus puntos, nivel, likes y favoritos.'
                                            : 'Inicia sesión para conservar tus likes y favoritos.'}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={handleLogin}
                                    disabled={!isAuthConfigured || authBusy || isAuthLoading}
                                    className="btn btn-primary w-full min-h-[44px] rounded-vj-sm font-bold gap-2 text-xs"
                                >
                                    <FontAwesomeIcon icon={faRightToBracket} aria-hidden="true" />
                                    {authBusy ? 'Redirigiendo…' : 'Iniciar sesión'}
                                </button>
                                {!isAuthConfigured && (
                                    <p className="text-xs text-vj-muted text-center">
                                        Configura <code className="font-mono">VITE_SPACETIMEAUTH_CLIENT_ID</code>.
                                    </p>
                                )}
                            </div>
                        ) : (
                            <nav aria-label="Accesos rápidos de perfil" className="space-y-0.5">
                                <button
                                    type="button"
                                    onClick={() => handleNavigate('/profile?tab=favorites')}
                                    className="w-full min-h-[40px] flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-vj-sm hover:bg-vj-surface-2 transition-colors text-left cursor-pointer group"
                                >
                                    <span className="flex items-center gap-2.5 min-w-0">
                                        <FontAwesomeIcon icon={faStar} className="w-3.5 text-xs text-vj-yellow flex-shrink-0" aria-hidden="true" />
                                        <span className="text-xs font-semibold text-vj-text-soft group-hover:text-vj-text truncate">
                                            Favoritos
                                        </span>
                                    </span>
                                    <span className="flex items-center gap-1.5 flex-shrink-0">
                                        {derivedCounts.favorites > 0 && (
                                            <span className="px-1.5 py-0.5 rounded-vj-sm bg-vj-bg-deep/70 text-xs font-bold text-vj-text-soft leading-none tabular-nums">
                                                {derivedCounts.favorites}
                                            </span>
                                        )}
                                        <FontAwesomeIcon
                                            icon={faChevronRight}
                                            className="text-xs text-vj-muted group-hover:text-vj-text transition-colors"
                                            aria-hidden="true"
                                        />
                                    </span>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => handleNavigate('/profile?tab=history')}
                                    className="w-full min-h-[40px] flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-vj-sm hover:bg-vj-surface-2 transition-colors text-left cursor-pointer group"
                                >
                                    <span className="flex items-center gap-2.5 min-w-0">
                                        <FontAwesomeIcon icon={faClockRotateLeft} className="w-3.5 text-xs text-vj-cyan flex-shrink-0" aria-hidden="true" />
                                        <span className="text-xs font-semibold text-vj-text-soft group-hover:text-vj-text truncate">
                                            Historial de juegos visitados
                                        </span>
                                    </span>
                                    <span className="flex items-center gap-1.5 flex-shrink-0">
                                        {derivedCounts.visited > 0 && (
                                            <span className="px-1.5 py-0.5 rounded-vj-sm bg-vj-bg-deep/70 text-xs font-bold text-vj-text-soft leading-none tabular-nums">
                                                {derivedCounts.visited}
                                            </span>
                                        )}
                                        <FontAwesomeIcon
                                            icon={faChevronRight}
                                            className="text-xs text-vj-muted group-hover:text-vj-text transition-colors"
                                            aria-hidden="true"
                                        />
                                    </span>
                                </button>

                                {lootKeysEnabled && (
                                    <button
                                        type="button"
                                        onClick={() => handleNavigate('/profile?tab=rewards')}
                                        className="w-full min-h-[40px] flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-vj-sm hover:bg-vj-surface-2 transition-colors text-left cursor-pointer group"
                                    >
                                        <span className="flex items-center gap-2.5 min-w-0">
                                            <FontAwesomeIcon
                                                icon={faGift}
                                                className="w-3.5 text-xs text-vj-yellow flex-shrink-0"
                                                aria-hidden="true"
                                            />
                                            <span className="text-xs font-semibold text-vj-text-soft group-hover:text-vj-text truncate">
                                                Premios y recompensas
                                            </span>
                                        </span>
                                        <span className="flex items-center gap-1.5 flex-shrink-0">
                                            {unopenedLootCount > 0 && (
                                                <span
                                                    data-testid="user-profile-unopened-loot-badge"
                                                    className="px-1.5 py-0.5 rounded-vj-sm bg-vj-bg-deep/70 text-xs font-bold text-vj-yellow leading-none tabular-nums"
                                                >
                                                    {unopenedLootCount}
                                                </span>
                                            )}
                                            <FontAwesomeIcon
                                                icon={faChevronRight}
                                                className="text-xs text-vj-muted group-hover:text-vj-text transition-colors"
                                                aria-hidden="true"
                                            />
                                        </span>
                                    </button>
                                )}

                                <button
                                    type="button"
                                    onClick={() => handleNavigate('/profile?tab=account')}
                                    className="w-full min-h-[40px] flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-vj-sm hover:bg-vj-surface-2 transition-colors text-left cursor-pointer group"
                                >
                                    <span className="flex items-center gap-2.5 min-w-0">
                                        <FontAwesomeIcon icon={faUserPen} className="w-3.5 text-xs text-vj-blue flex-shrink-0" aria-hidden="true" />
                                        <span className="text-xs font-semibold text-vj-text-soft group-hover:text-vj-text truncate">
                                            Editar perfil
                                        </span>
                                    </span>
                                    <FontAwesomeIcon
                                        icon={faChevronRight}
                                        className="text-xs text-vj-muted group-hover:text-vj-text transition-colors flex-shrink-0"
                                        aria-hidden="true"
                                    />
                                </button>

                                {hasDeveloperAccess && (
                                    <button
                                        type="button"
                                        onClick={() => handleNavigate('/profile?tab=developer')}
                                        className="w-full min-h-[40px] flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-vj-sm hover:bg-vj-cyan/15 transition-colors text-left cursor-pointer group"
                                    >
                                        <span className="flex items-center gap-2.5 min-w-0">
                                            <FontAwesomeIcon icon={faGamepad} className="w-3.5 text-xs text-vj-cyan flex-shrink-0" aria-hidden="true" />
                                            <span className="text-xs font-semibold text-vj-text group-hover:text-vj-cyan truncate">
                                                Mis Juegos (Dev)
                                            </span>
                                        </span>
                                        <FontAwesomeIcon
                                            icon={faChevronRight}
                                            className="text-xs text-vj-cyan/75 flex-shrink-0"
                                            aria-hidden="true"
                                        />
                                    </button>
                                )}

                                {canPublishStream && (
                                    <button
                                        type="button"
                                        onClick={() => handleNavigate('/profile?tab=streamer')}
                                        className="w-full min-h-[40px] flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-vj-sm hover:bg-vj-red/15 transition-colors text-left cursor-pointer group"
                                    >
                                        <span className="flex items-center gap-2.5 min-w-0">
                                            <FontAwesomeIcon icon={faTowerBroadcast} className="w-3.5 text-xs text-vj-red flex-shrink-0" aria-hidden="true" />
                                            <span className="text-xs font-semibold text-vj-text group-hover:text-vj-red truncate">
                                                Mi Canal de Stream
                                            </span>
                                        </span>
                                        <FontAwesomeIcon
                                            icon={faChevronRight}
                                            className="text-xs text-vj-red/75 flex-shrink-0"
                                            aria-hidden="true"
                                        />
                                    </button>
                                )}

                                {canWriteBlog && (
                                    <button
                                        type="button"
                                        onClick={() => handleNavigate('/blog/new')}
                                        className="w-full min-h-[40px] flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-vj-sm hover:bg-vj-cyan/15 transition-colors text-left cursor-pointer group"
                                    >
                                        <span className="flex items-center gap-2.5 min-w-0">
                                            <FontAwesomeIcon icon={faPenNib} className="w-3.5 text-xs text-vj-cyan flex-shrink-0" aria-hidden="true" />
                                            <span className="text-xs font-semibold text-vj-cyan truncate">
                                                Nuevo artículo del blog
                                            </span>
                                        </span>
                                        <FontAwesomeIcon
                                            icon={faChevronRight}
                                            className="text-xs text-vj-cyan/75 flex-shrink-0"
                                            aria-hidden="true"
                                        />
                                    </button>
                                )}
                            </nav>
                        )}

                        {addGameEnabled && (
                            <button
                                type="button"
                                onClick={() => handleNavigate('/add-game')}
                                className="w-full min-h-[40px] flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-vj-sm hover:bg-vj-surface-2 transition-colors text-left cursor-pointer group border-t border-vj-hairline mt-1 pt-2"
                            >
                                <span className="flex items-center gap-2.5 min-w-0">
                                    <FontAwesomeIcon icon={faPlus} className="w-3.5 text-xs text-vj-lime flex-shrink-0" aria-hidden="true" />
                                    <span className="text-xs font-semibold text-vj-text-soft group-hover:text-vj-text truncate">
                                        Añadir un juego
                                    </span>
                                </span>
                                <FontAwesomeIcon
                                    icon={faChevronRight}
                                    className="text-xs text-vj-muted group-hover:text-vj-text transition-colors flex-shrink-0"
                                    aria-hidden="true"
                                />
                            </button>
                        )}
                    </div>

                    {/* Compact Footer */}
                    {isAuthenticated && (
                        <div className="px-3 py-2 border-t border-vj-hairline bg-vj-bg-deep/30 flex items-center justify-end">
                            <button
                                type="button"
                                onClick={handleLogout}
                                disabled={authBusy}
                                className="btn btn-ghost w-full min-h-[36px] px-2.5 rounded-vj-sm text-xs text-vj-text-soft hover:text-vj-red gap-1.5 font-bold"
                            >
                                <FontAwesomeIcon icon={faRightFromBracket} aria-hidden="true" />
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
