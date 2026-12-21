import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { RoutableProps, route } from 'preact-router';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faUser,
    faStar,
    faHeart,
    faClockRotateLeft,
    faShieldHalved,
    faPenNib,
    faGamepad,
    faPlus,
    faTrash,
    faRightToBracket,
    faCircleCheck,
    faTriangleExclamation,
    faLayerGroup,
    faLock,
    faIdBadge,
    faLink,
    faFloppyDisk,
    faArrowUpRightFromSquare,
    faTowerBroadcast,
    faGift,
} from '@fortawesome/free-solid-svg-icons';
import { PageLayout } from '@/components';
import { useToast, formatFormErrorMessage } from '@/common/components/ui/Toast';
import { useSpacetimeDB } from '@/spacetimedb/connection';
import { SITE_FEATURE_FLAGS, useSiteConfig } from '@/spacetimedb/useSiteConfig';
import { Game } from '@/types';
import {
    BLOG_PERMISSIONS,
    SocialLink,
    parseMetadataJson,
    parseSocialsJson,
    useBlogFeed,
} from '@/features/blog';
import {
    STREAM_PERMISSIONS,
    StreamerProfileManager,
    detectStreamUrlsInSocials,
    getStreamKindLabel,
    getStreamPlatformMeta,
} from '@/features/streams';
import {
    ProfileLootRewardsSection,
    useMyLootClaims,
} from '@/features/loot';
import {
    DEVELOPER_PERMISSIONS,
    DeveloperProfilePanel,
    useDeveloperWorkspace,
} from '@/features/developer';

interface ProfilePageProps extends RoutableProps {
    games?: Game[];
    url?: string;
}

type ProfileTab = 'account' | 'favorites' | 'history' | 'rewards' | 'developer' | 'streamer' | 'content' | 'permissions';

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
    catalog_view_entries: { label: 'Visor del Catálogo', desc: 'Consultar el espejo cacheado del catálogo, envíos y sincronizaciones.' },
    catalog_moderate_submissions: { label: 'Moderador de Envíos', desc: 'Revisar, enriquecer, aprobar o rechazar juegos enviados.' },
    catalog_edit_games: { label: 'Editor del Catálogo', desc: 'Editar fichas cacheadas de juegos antes de replicar a Sheets.' },
    catalog_sync_sheets: { label: 'Sincronizador de Catálogo', desc: 'Ejecutar sincronizaciones con Google Sheets, tiendas y builds.' },
    streams_publish_channel: { label: 'Streamer Verificado', desc: 'Publicar y transmitir canales propios en la sección Streams.' },
    streams_manage_any: { label: 'Gestor de Streams', desc: 'Administrar transmisiones y torneos en la plataforma.' },
    streams_highlight_session: { label: 'Curador de Streams', desc: 'Destacar streams y torneos en el escenario principal.' },
    streams_moderate_interactions: { label: 'Moderador de Streams', desc: 'Moderar encuestas, preguntas y reacciones en vivo.' },
    loot_claim_drops: { label: 'Participante de Sorteos y Keys', desc: 'Ver y reclamar cajas misteriosas ocultas en fichas de videojuegos.' },
    loot_view_drops: { label: 'Visor de Sorteos y Keys', desc: 'Consultar drops ocultos y ganadores de cajas misteriosas.' },
    loot_manage_drops: { label: 'Gestor de Sorteos y Keys', desc: 'Crear, configurar y activar cajas misteriosas con keys de juegos.' },
    developer_edit_assigned_games: { label: 'Desarrollador de Juegos', desc: 'Editar los juegos asignados y enviar cambios a revisión desde el sitio web.' },
    developer_manage_authorship: { label: 'Gestor de Autoría', desc: 'Analizar peticiones de autoría, asignar juegos a desarrolladores y revisar cambios.' },
};

const QUICK_PLATFORMS = ['Itch.io', 'GitHub', 'Twitch', 'Kick', 'YouTube', 'X', 'Instagram', 'Web'] as const;

const FIELD_INPUT_CLASS =
    'w-full h-11 px-3.5 rounded-vj-sm bg-base-100/80 border border-surface-700 text-sm text-white placeholder:text-vj-muted transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal focus:border-accent-teal focus:ring-2 focus:ring-accent-teal/25 hover:border-surface-400/60';

const FIELD_LABEL_CLASS = 'text-xs font-bold text-base-content/85 tracking-wide';

const FIELD_HINT_CLASS = 'text-xs text-vj-muted leading-snug';

function readTabFromSearch(search?: string): ProfileTab {
    const query = search ?? (typeof window !== 'undefined' ? window.location.search : '');
    const tab = new URLSearchParams(query).get('tab');
    if (
        tab === 'favorites' ||
        tab === 'history' ||
        tab === 'rewards' ||
        tab === 'developer' ||
        tab === 'streamer' ||
        tab === 'content' ||
        tab === 'permissions'
    ) {
        return tab;
    }
    return 'account';
}

const ProfilePage = ({ games = [], url }: ProfilePageProps) => {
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
    const { claims: myLootClaims, markClaimOpened } = useMyLootClaims();
    const {
        assignments: myDevAssignments,
        claims: myDevClaims,
        editRequests: myDevEdits,
        studioMemberships: myDevStudioMemberships = [],
        pendingEditsCount: myDevPendingEditsCount,
    } = useDeveloperWorkspace({ includeCatalogRecords: false });

    const [activeTab, setActiveTab] = useState<ProfileTab>(() => readTabFromSearch());
    const [xpState, setXpState] = useState<{ xp: number; level: number }>({ xp: 0, level: 1 });

    useEffect(() => {
        if (!url) return;
        const queryIdx = url.indexOf('?');
        const search = queryIdx >= 0 ? url.slice(queryIdx) : '';
        setActiveTab(readTabFromSearch(search));
    }, [url]);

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
    const [avatarPreviewError, setAvatarPreviewError] = useState(false);
    const [socialErr, setSocialErr] = useState<string | null>(null);
    const [touched, setTouched] = useState<{ handle?: boolean; displayName?: boolean }>({});
    const hydratedProfileKeyRef = useRef<string | null>(null);
    const profileTabRefs = useRef<Partial<Record<ProfileTab, HTMLButtonElement>>>({});

    // Sync form fields once per authenticated profile/session without wiping unsaved edits on background refreshes
    useEffect(() => {
        const profileKey = `${authUser?.sub ?? ''}|${myPublicProfile?.id ?? ''}`;
        if (hydratedProfileKeyRef.current === profileKey) return;
        if (!authUser && !myPublicProfile) return;
        hydratedProfileKeyRef.current = profileKey;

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
    const visitedGames = useMemo(
        () =>
            activityList
                .filter((a) => a.visitCount > 0)
                .sort((a, b) => (b.lastVisitAt ?? 0) - (a.lastVisitAt ?? 0) || b.visitCount - a.visitCount),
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

    const detectedStreamChannels = useMemo(
        () => detectStreamUrlsInSocials(socials),
        [socials]
    );

    const { isFeatureEnabled } = useSiteConfig();
    const toast = useToast();
    const blogEnabled = isFeatureEnabled(SITE_FEATURE_FLAGS.BLOG, true);
    const xpEnabled = isFeatureEnabled(SITE_FEATURE_FLAGS.XP, true);
    const streamsEnabled = isFeatureEnabled(SITE_FEATURE_FLAGS.STREAMS, true);
    const lootEnabled = isFeatureEnabled(SITE_FEATURE_FLAGS.LOOT_KEYS, true);

    const canWriteBlog = myPermissions.has(BLOG_PERMISSIONS.BLOG_WRITE_POST);
    const canEditAnyBlog = myPermissions.has(BLOG_PERMISSIONS.BLOG_EDIT_ANY_POST);
    const hasContentAccess = blogEnabled && (canWriteBlog || canEditAnyBlog);
    const canPublishStream =
        myPermissions.has(STREAM_PERMISSIONS.STREAMS_PUBLISH_CHANNEL) ||
        myPermissions.has(STREAM_PERMISSIONS.STREAMS_MANAGE_ANY);
    const hasStreamerAccess = streamsEnabled && canPublishStream;
    const hasRewardsTab = lootEnabled && myLootClaims.length > 0;
    const hasDeveloperTab =
        Boolean(myPermissions?.has?.(DEVELOPER_PERMISSIONS.EDIT_ASSIGNED_GAMES)) ||
        myDevAssignments.length > 0 ||
        myDevStudioMemberships.length > 0 ||
        myDevClaims.length > 0 ||
        myDevEdits.length > 0 ||
        activeTab === 'developer';
    const unopenedLootCount = useMemo(
        () => myLootClaims.filter((c) => c.openedAtMs === 0).length,
        [myLootClaims]
    );
    const hasSpecialPermissions = Array.from(myPermissions).some((p) => p !== 'loot_claim_drops');

    // Ensure activeTab is always valid for the user's current permissions
    const resolvedTab: ProfileTab =
        (activeTab === 'rewards' && !hasRewardsTab) ||
        (activeTab === 'developer' && !hasDeveloperTab) ||
        (activeTab === 'content' && !hasContentAccess) ||
        (activeTab === 'streamer' && !hasStreamerAccess) ||
        (activeTab === 'permissions' && !hasSpecialPermissions)
            ? 'account'
            : activeTab;

    useEffect(() => {
        const activeBtn = profileTabRefs.current[resolvedTab];
        if (activeBtn && typeof activeBtn.scrollIntoView === 'function') {
            activeBtn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
        }
    }, [resolvedTab]);

    const profileTabs: Array<{ id: ProfileTab; label: string; icon: typeof faUser }> = [
        { id: 'account', label: 'Cuenta y Perfil', icon: faUser },
        { id: 'favorites', label: `Favoritos (${favoriteGames.length})`, icon: faStar },
        { id: 'history', label: `Historial (${visitedGames.length})`, icon: faClockRotateLeft },
        ...(hasRewardsTab
            ? [
                  {
                      id: 'rewards' as const,
                      label:
                          unopenedLootCount > 0
                              ? `Premios (${unopenedLootCount})`
                              : 'Premios',
                      icon: faGift,
                  },
              ]
            : []),
        ...(hasDeveloperTab
            ? [
                  {
                      id: 'developer' as const,
                      label:
                          myDevPendingEditsCount > 0
                              ? `Mis Juegos (${myDevPendingEditsCount})`
                              : 'Mis Juegos',
                      icon: faGamepad,
                  },
              ]
            : []),
        ...(hasStreamerAccess
            ? [{ id: 'streamer' as const, label: 'Mi Canal de Stream', icon: faTowerBroadcast }]
            : []),
        ...(hasContentAccess ? [{ id: 'content' as const, label: 'Contenidos', icon: faLayerGroup }] : []),
        ...(hasSpecialPermissions ? [{ id: 'permissions' as const, label: 'Permisos', icon: faShieldHalved }] : []),
    ];

    const handleProfileTabKeyDown = (event: KeyboardEvent, currentTab: ProfileTab) => {
        const currentIndex = profileTabs.findIndex((tab) => tab.id === currentTab);
        let nextIndex: number;
        switch (event.key) {
            case 'ArrowRight':
                nextIndex = (currentIndex + 1) % profileTabs.length;
                break;
            case 'ArrowLeft':
                nextIndex = (currentIndex - 1 + profileTabs.length) % profileTabs.length;
                break;
            case 'Home':
                nextIndex = 0;
                break;
            case 'End':
                nextIndex = profileTabs.length - 1;
                break;
            default:
                return;
        }

        event.preventDefault();
        const nextTab = profileTabs[nextIndex].id;
        setActiveTab(nextTab);
        profileTabRefs.current[nextTab]?.focus();
    };

    const nextLevelXp = Math.max(1, xpState.level) * 100;
    const progress = Math.min(100, (xpState.xp / nextLevelXp) * 100);

    const handleAddSocial = () => {
        const rawUrl = newUrl.trim();
        if (!rawUrl) {
            const msg = 'Ingresa una URL para añadir el enlace.';
            setSocialErr(msg);
            toast.warning(msg, { title: 'Enlace incompleto' });
            return;
        }
        const normalizedUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
        try {
            new URL(normalizedUrl);
        } catch {
            const msg = 'Ingresa una URL válida (por ejemplo, https://itch.io/tu-perfil).';
            setSocialErr(msg);
            toast.warning(msg, { title: 'URL inválida' });
            return;
        }
        const platform = newPlatform.trim() || 'Web';
        setSocials((prev) => [...prev, { platform, url: normalizedUrl }]);
        setNewPlatform('');
        setNewUrl('');
        setSocialErr(null);
        toast.info(`Enlace de ${platform} añadido. Recuerda guardar los cambios del perfil.`, {
            title: 'Enlace añadido',
            duration: 3500,
        });
    };

    const handleRemoveSocial = (idx: number) => {
        setSocials((prev) => prev.filter((_, i) => i !== idx));
    };

    const handleTrimmed = handle.trim();
    const handleInvalidMsg =
        touched.handle && handleTrimmed.length > 0 && handleTrimmed.length < 3
            ? 'El nombre de usuario debe tener al menos 3 caracteres.'
            : touched.handle && handleTrimmed.length === 0
                ? 'El nombre de usuario es obligatorio.'
                : null;
    const displayNameInvalidMsg =
        touched.displayName && displayName.trim().length === 0
            ? 'El nombre visible es obligatorio.'
            : null;

    const handleSaveAccount = async (e: Event) => {
        e.preventDefault();
        if (!connection || saving) return;

        const cleanHandle = handle.trim();
        const cleanFirst = firstName.trim();
        const cleanLast = lastName.trim();
        const computedDisplay =
            displayName.trim() || [cleanFirst, cleanLast].filter(Boolean).join(' ').trim();

        if (cleanHandle.length < 3) {
            setTouched((prev) => ({ ...prev, handle: true }));
            const msg =
                cleanHandle.length === 0
                    ? 'El nombre de usuario es obligatorio.'
                    : 'El nombre de usuario debe tener al menos 3 caracteres.';
            setSaveErr(msg);
            toast.warning(msg, { title: 'Revisa los datos obligatorios' });
            return;
        }

        if (!computedDisplay) {
            setTouched((prev) => ({ ...prev, displayName: true }));
            const msg = 'El nombre visible es obligatorio.';
            setSaveErr(msg);
            toast.warning(msg, { title: 'Revisa los datos obligatorios' });
            return;
        }

        setSaving(true);
        setSaveMsg(null);
        setSaveErr(null);

        const nextMeta: Record<string, unknown> = {
            ...existingMeta,
            firstName: cleanFirst,
            lastName: cleanLast,
            nickname: cleanHandle.toLowerCase(),
        };

        try {
            await connection.reducers.upsertPublicProfile({
                handle: cleanHandle.toLowerCase(),
                displayName: computedDisplay,
                avatarUrl: avatarUrl.trim(),
                bio: bio.trim(),
                roleLabel: roleLabel.trim(),
                socialsJson: JSON.stringify(socials),
                metadataJson: JSON.stringify(nextMeta),
            });
            const msg = 'Los datos de tu perfil se guardaron correctamente.';
            setSaveMsg(msg);
            toast.success(msg, { title: 'Perfil actualizado' });
        } catch (err) {
            const cleanErr = formatFormErrorMessage(
                err,
                'No se pudieron guardar los cambios de tu perfil.'
            );
            setSaveErr(cleanErr);
            toast.error(cleanErr, { title: 'Error al guardar perfil' });
        } finally {
            setSaving(false);
        }
    };

    if (!isAuthenticated) {
        return (
            <PageLayout backButton>
                <div className="max-w-xl mx-auto py-16 text-center space-y-5">
                    <div className="mx-auto w-16 h-16 rounded-vj bg-accent-teal-dark/20 border border-accent-teal-dark/40 flex items-center justify-center text-accent-teal">
                        <FontAwesomeIcon icon={faUser} size="xl" />
                    </div>
                    <h1 className="text-[length:var(--vj-text-display)] font-black text-vj-text leading-[1.08] tracking-tight text-balance">
                        Tu perfil en Venezuela Juega
                    </h1>
                    <p className="text-sm text-base-content/70 leading-relaxed">
                        Inicia sesión para configurar tu nombre de usuario, nombre y apellido, conservar tus puntos y favoritos entre dispositivos, y gestionar tus contenidos.
                    </p>
                    <button
                        type="button"
                        onClick={() => login()}
                        disabled={!isAuthConfigured}
                        className="btn btn-primary rounded-vj-sm font-bold gap-2 px-8"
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
                <section className="rounded-vj border border-surface-700 bg-gradient-to-br from-base-200 via-base-200 to-accent-teal-dark/15 p-6 md:p-8 shadow-2xl">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                        <div className="flex items-center gap-5 min-w-0">
                            <div className="w-20 h-20 rounded-vj bg-base-300 border-2 border-accent-teal-dark/50 flex items-center justify-center text-2xl font-black text-accent-teal overflow-hidden flex-shrink-0 shadow-lg">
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
                                    <FontAwesomeIcon icon={faCircleCheck} className="text-vj-lime text-sm" aria-hidden="true" />
                                </div>
                                <div className="flex items-center gap-2 flex-wrap text-xs">
                                    {handle && (
                                        <span className="font-mono text-accent-teal font-bold">@{handle}</span>
                                    )}
                                    {roleLabel && (
                                        <span className="inline-block px-3 py-1 rounded-vj-sm border border-vj-border/70 bg-vj-surface-2/80 text-vj-text-soft font-semibold leading-snug">
                                            {roleLabel}
                                        </span>
                                    )}
                                </div>
                                {authUser?.email && !handle && !displayName && (
                                    <p className="text-xs text-base-content/60 truncate">{authUser.email}</p>
                                )}
                            </div>
                        </div>

                        {/* Level & XP Box */}
                        {xpEnabled && (
                            <div className="rounded-vj border border-surface-700 bg-base-100/50 px-5 py-3.5 min-w-[200px] space-y-2">
                                <div className="flex items-center justify-between text-xs">
                                    <span className="font-black uppercase tracking-wider text-accent-teal">
                                        Nivel {xpState.level}
                                    </span>
                                    <span className="font-mono text-base-content/75">
                                        {xpState.xp} / {nextLevelXp} XP
                                    </span>
                                </div>
                                <progress className="progress progress-accent w-full h-2" value={progress} max="100" />
                            </div>
                        )}
                    </div>
                </section>

                {/* Navigation Tabs (single-row horizontal swipeable pills on mobile, wrapped on desktop) */}
                <div className="relative">
                    <div
                        className="flex flex-nowrap overflow-x-auto snap-x snap-mandatory gap-2 border-b border-surface-700 pb-3 -mx-1 px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:flex-wrap sm:overflow-visible sm:mx-0 sm:px-0"
                        role="tablist"
                        aria-label="Secciones del perfil"
                    >
                        {profileTabs.map((tab) => (
                            <button
                                key={tab.id}
                                id={`profile-tab-${tab.id}`}
                                type="button"
                                role="tab"
                                aria-selected={resolvedTab === tab.id}
                                aria-controls={resolvedTab === tab.id ? `profile-panel-${tab.id}` : undefined}
                                tabIndex={resolvedTab === tab.id ? 0 : -1}
                                ref={(element) => {
                                    if (element) profileTabRefs.current[tab.id] = element;
                                }}
                                onClick={() => setActiveTab(tab.id)}
                                onKeyDown={(event) => handleProfileTabKeyDown(event, tab.id)}
                                className={`btn btn-sm min-h-11 flex-shrink-0 snap-center whitespace-nowrap rounded-vj-pill sm:rounded-vj-sm font-bold gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal ${
                                    resolvedTab === tab.id
                                        ? 'btn-primary'
                                        : 'btn-ghost border border-vj-border/60 bg-vj-surface/70 text-base-content/75 hover:bg-vj-surface-2 sm:border-transparent sm:bg-transparent'
                                }`}
                            >
                                <FontAwesomeIcon icon={tab.icon} className="text-xs" aria-hidden="true" />
                                {tab.label}
                            </button>
                        ))}
                    </div>
                </div>

                <div
                    id={`profile-panel-${resolvedTab}`}
                    role="tabpanel"
                    aria-labelledby={`profile-tab-${resolvedTab}`}
                    tabIndex={0}
                    className="focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal"
                >

                {/* Tab 1: Account & Basic Info */}
                {resolvedTab === 'account' && (
                    <form
                        onSubmit={handleSaveAccount}
                        className="rounded-vj border border-surface-700 bg-base-200/95 shadow-2xl overflow-hidden"
                    >
                        {/* Form Header */}
                        <div className="px-6 py-5 md:px-8 md:py-6 border-b border-surface-700/80 bg-gradient-to-r from-base-300/40 via-base-200 to-accent-teal-dark/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div className="space-y-1">
                                <h2 className="text-lg font-black text-white tracking-tight">
                                    Información de tu cuenta
                                </h2>
                                <p className="text-xs text-base-content/65 leading-relaxed max-w-xl">
                                    Personaliza cómo te ve la comunidad de Venezuela Juega en el catálogo, tus favoritos y artículos.
                                </p>
                            </div>
                            {authUser?.email && (
                                <div
                                    className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-vj-sm bg-base-100/70 border border-surface-700/90 text-xs self-start sm:self-center flex-shrink-0 max-w-full"
                                    title="Correo vinculado a tu sesión (solo lectura)"
                                >
                                    <FontAwesomeIcon
                                        icon={faLock}
                                        className="text-xs text-accent-teal flex-shrink-0"
                                        aria-hidden="true"
                                    />
                                    <span className="font-mono text-base-content/80 truncate">
                                        {authUser.email}
                                    </span>
                                    <span className="px-2 py-0.5 rounded-md bg-white/5 border border-surface-700 text-xs font-bold uppercase tracking-wider text-base-content/60 flex-shrink-0">
                                        Protegido
                                    </span>
                                </div>
                            )}
                        </div>

                        <div className="p-6 md:p-8 space-y-8">
                            {/* Feedback Banners */}
                            {saveMsg && (
                                <div
                                    role="status"
                                    className="flex items-center gap-3 px-4 py-3 rounded-vj bg-vj-lime/15 border border-vj-lime/40 text-vj-lime text-xs font-semibold"
                                >
                                    <FontAwesomeIcon icon={faCircleCheck} className="text-sm flex-shrink-0" aria-hidden="true" />
                                    <span>{saveMsg}</span>
                                </div>
                            )}
                            {saveErr && (
                                <div
                                    role="alert"
                                    className="flex items-center gap-3 px-4 py-3 rounded-vj bg-error/10 border border-error/40 text-error text-xs font-semibold"
                                >
                                    <FontAwesomeIcon icon={faTriangleExclamation} className="text-sm flex-shrink-0" aria-hidden="true" />
                                    <span>{saveErr}</span>
                                </div>
                            )}

                            {/* Section 1: Public Identity */}
                            <section className="space-y-4" aria-labelledby="profile-section-identity">
                                <div className="flex items-center gap-2.5">
                                    <span className="w-7 h-7 rounded-vj-sm bg-accent-teal/15 border border-accent-teal/30 flex items-center justify-center text-accent-teal flex-shrink-0">
                                        <FontAwesomeIcon icon={faIdBadge} className="text-xs" aria-hidden="true" />
                                    </span>
                                    <div>
                                        <h3 id="profile-section-identity" className="text-sm font-extrabold text-white">
                                            Identidad pública
                                        </h3>
                                        <p className="text-xs text-vj-muted">
                                            Cómo te identificarán otros jugadores y desarrolladores.
                                        </p>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                    {/* @Handle */}
                                    <div className="flex flex-col gap-1.5 w-full">
                                        <label htmlFor="profile-handle" className={FIELD_LABEL_CLASS}>
                                            Nombre de usuario <span className="text-accent-teal">*</span>
                                        </label>
                                        <div
                                            className={`flex items-center h-11 w-full rounded-vj-sm bg-base-100/80 border transition-colors overflow-hidden focus-within:ring-2 ${
                                                handleInvalidMsg
                                                    ? 'border-error focus-within:border-error focus-within:ring-error/25'
                                                    : 'border-surface-700 hover:border-surface-400/60 focus-within:border-accent-teal focus-within:ring-accent-teal/25'
                                            }`}
                                        >
                                            <span
                                                className="h-full px-3.5 flex items-center bg-base-300/60 border-r border-surface-700 text-sm font-mono font-bold text-accent-teal select-none"
                                                aria-hidden="true"
                                            >
                                                @
                                            </span>
                                            <input
                                                id="profile-handle"
                                                type="text"
                                                required
                                                minLength={3}
                                                maxLength={32}
                                                autoComplete="username"
                                                value={handle}
                                                onBlur={() => setTouched((prev) => ({ ...prev, handle: true }))}
                                                onInput={(e) => {
                                                    setHandle((e.target as HTMLInputElement).value);
                                                    setSaveMsg(null);
                                                }}
                                                placeholder="mi_usuario"
                                                aria-invalid={Boolean(handleInvalidMsg)}
                                                aria-describedby="profile-handle-hint"
                                                className="flex-1 min-w-0 h-full bg-transparent px-3 text-sm font-mono text-white placeholder:text-base-content/40 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent-teal"
                                            />
                                        </div>
                                        <p
                                            id="profile-handle-hint"
                                            className={handleInvalidMsg ? 'text-xs text-error font-medium' : FIELD_HINT_CLASS}
                                        >
                                            {handleInvalidMsg ?? 'Mínimo 3 caracteres. Se mostrará como tu @nickname.'}
                                        </p>
                                    </div>

                                    {/* Display Name */}
                                    <div className="flex flex-col gap-1.5 w-full">
                                        <label htmlFor="profile-display-name" className={FIELD_LABEL_CLASS}>
                                            Nombre visible <span className="text-accent-teal">*</span>
                                        </label>
                                        <input
                                            id="profile-display-name"
                                            type="text"
                                            required
                                            maxLength={80}
                                            autoComplete="nickname"
                                            value={displayName}
                                            onBlur={() => setTouched((prev) => ({ ...prev, displayName: true }))}
                                            onInput={(e) => {
                                                setDisplayName((e.target as HTMLInputElement).value);
                                                setSaveMsg(null);
                                            }}
                                            placeholder="Cómo quieres aparecer en la comunidad"
                                            aria-invalid={Boolean(displayNameInvalidMsg)}
                                            aria-describedby="profile-display-hint"
                                            className={`${FIELD_INPUT_CLASS} ${
                                                displayNameInvalidMsg
                                                    ? 'border-error focus:border-error focus:ring-error/25'
                                                    : ''
                                            }`}
                                        />
                                        <p
                                            id="profile-display-hint"
                                            className={displayNameInvalidMsg ? 'text-xs text-error font-medium' : FIELD_HINT_CLASS}
                                        >
                                            {displayNameInvalidMsg ?? 'Tu alias o nombre público en comentarios y perfil.'}
                                        </p>
                                    </div>

                                    {/* Role / Tag */}
                                    <div className="flex flex-col gap-1.5 w-full">
                                        <label htmlFor="profile-role" className={FIELD_LABEL_CLASS}>
                                            Rol o etiqueta pública
                                        </label>
                                        <input
                                            id="profile-role"
                                            type="text"
                                            maxLength={80}
                                            value={roleLabel}
                                            onInput={(e) => {
                                                setRoleLabel((e.target as HTMLInputElement).value);
                                                setSaveMsg(null);
                                            }}
                                            placeholder="Desarrollador Indie, Artista, Jugador…"
                                            className={FIELD_INPUT_CLASS}
                                        />
                                        <p className={FIELD_HINT_CLASS}>
                                            Opcional. Aparece junto a tu nombre en tu perfil.
                                        </p>
                                    </div>

                                    {/* Avatar URL with Live Preview */}
                                    <div className="flex flex-col gap-1.5 w-full">
                                        <label htmlFor="profile-avatar" className={FIELD_LABEL_CLASS}>
                                            URL del Avatar
                                        </label>
                                        <div className="flex items-center gap-3 w-full">
                                            <div
                                                className="w-11 h-11 rounded-vj-sm bg-base-100 border border-surface-700 flex items-center justify-center text-accent-teal font-black text-sm overflow-hidden flex-shrink-0"
                                                aria-hidden="true"
                                            >
                                                {avatarUrl.trim() && !avatarPreviewError ? (
                                                    <img
                                                        src={avatarUrl.trim()}
                                                        alt=""
                                                        onError={() => setAvatarPreviewError(true)}
                                                        className="w-full h-full object-cover"
                                                    />
                                                ) : (
                                                    <span>{initialLetter}</span>
                                                )}
                                            </div>
                                            <input
                                                id="profile-avatar"
                                                type="url"
                                                value={avatarUrl}
                                                onInput={(e) => {
                                                    setAvatarUrl((e.target as HTMLInputElement).value);
                                                    setAvatarPreviewError(false);
                                                    setSaveMsg(null);
                                                }}
                                                placeholder="https://ejemplo.com/tu-avatar.png"
                                                className={FIELD_INPUT_CLASS}
                                            />
                                        </div>
                                        <p className={avatarPreviewError ? 'text-xs text-warning font-medium' : FIELD_HINT_CLASS}>
                                            {avatarPreviewError
                                                ? 'No pudimos cargar esa imagen. Verifica que el enlace sea público.'
                                                : 'Enlace directo a una imagen cuadrada (PNG, JPG o WebP).'}
                                        </p>
                                    </div>
                                </div>
                            </section>

                            {/* Section 2: Personal Info & Bio */}
                            <section className="pt-6 border-t border-surface-700/70 space-y-5" aria-labelledby="profile-section-about">
                                <div className="flex items-center gap-2.5">
                                    <span className="w-7 h-7 rounded-lg bg-primary/15 border border-primary/30 flex items-center justify-center text-primary flex-shrink-0">
                                        <FontAwesomeIcon icon={faUser} className="text-xs" aria-hidden="true" />
                                    </span>
                                    <div>
                                        <h3 id="profile-section-about" className="text-sm font-extrabold text-white">
                                            Datos personales y biografía
                                        </h3>
                                        <p className="text-xs text-base-content/55">
                                            Campos opcionales para completar tu presentación en la comunidad.
                                        </p>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                                    <div className="flex flex-col gap-1.5 w-full">
                                        <label htmlFor="profile-first-name" className={FIELD_LABEL_CLASS}>
                                            Nombre
                                        </label>
                                        <input
                                            id="profile-first-name"
                                            type="text"
                                            maxLength={60}
                                            autoComplete="given-name"
                                            value={firstName}
                                            onInput={(e) => {
                                                setFirstName((e.target as HTMLInputElement).value);
                                                setSaveMsg(null);
                                            }}
                                            placeholder="Tu nombre"
                                            className={FIELD_INPUT_CLASS}
                                        />
                                    </div>

                                    <div className="flex flex-col gap-1.5 w-full">
                                        <label htmlFor="profile-last-name" className={FIELD_LABEL_CLASS}>
                                            Apellido
                                        </label>
                                        <input
                                            id="profile-last-name"
                                            type="text"
                                            maxLength={60}
                                            autoComplete="family-name"
                                            value={lastName}
                                            onInput={(e) => {
                                                setLastName((e.target as HTMLInputElement).value);
                                                setSaveMsg(null);
                                            }}
                                            placeholder="Tu apellido"
                                            className={FIELD_INPUT_CLASS}
                                        />
                                    </div>
                                </div>

                                <div className="flex flex-col gap-1.5 w-full">
                                    <div className="flex items-center justify-between gap-2">
                                        <label htmlFor="profile-bio" className={FIELD_LABEL_CLASS}>
                                            Biografía
                                        </label>
                                        <span
                                            className={`text-xs font-mono ${
                                                bio.length >= 460
                                                    ? 'text-warning font-bold'
                                                    : 'text-base-content/50'
                                            }`}
                                        >
                                            {bio.length} / 500
                                        </span>
                                    </div>
                                    <textarea
                                        id="profile-bio"
                                        rows={4}
                                        maxLength={500}
                                        value={bio}
                                        onInput={(e) => {
                                            setBio((e.target as HTMLTextAreaElement).value);
                                            setSaveMsg(null);
                                        }}
                                        placeholder="Cuéntale a la comunidad qué juegas, en qué proyectos trabajas o qué te apasiona del desarrollo de videojuegos…"
                                        className="w-full min-h-[112px] p-3.5 rounded-vj-sm bg-base-100/80 border border-surface-700 text-sm text-white placeholder:text-base-content/40 leading-relaxed resize-y transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-teal focus:border-accent-teal focus:ring-2 focus:ring-accent-teal/25 hover:border-surface-400/60"
                                    />
                                </div>
                            </section>

                            {/* Section 3: Social Links */}
                            <section className="pt-6 border-t border-surface-700/70 space-y-4" aria-labelledby="profile-section-links">
                                <div className="flex items-center gap-2.5">
                                    <span className="w-7 h-7 rounded-lg bg-accent/15 border border-accent/30 flex items-center justify-center text-accent flex-shrink-0">
                                        <FontAwesomeIcon icon={faLink} className="text-xs" aria-hidden="true" />
                                    </span>
                                    <div>
                                        <h3 id="profile-section-links" className="text-sm font-extrabold text-white">
                                            Enlaces y redes
                                        </h3>
                                        <p className="text-xs text-base-content/55">
                                            Comparte tu portafolio, Itch.io, GitHub o redes sociales.
                                        </p>
                                    </div>
                                </div>

                                {socials.length > 0 && (
                                    <ul className="space-y-2">
                                        {socials.map((s, idx) => (
                                            <li
                                                key={`${s.platform}-${idx}`}
                                                className="flex items-center justify-between gap-3 rounded-vj bg-base-100/60 border border-surface-700 px-3.5 py-2.5 text-xs group"
                                            >
                                                <div className="flex items-center gap-2.5 min-w-0">
                                                    <span className="px-2.5 py-1 rounded-vj-sm bg-accent-teal/15 border border-accent-teal/30 text-accent-teal font-bold text-xs flex-shrink-0">
                                                        {s.platform}
                                                    </span>
                                                    <a
                                                        href={s.url}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="text-base-content/80 hover:text-white truncate inline-flex items-center gap-1.5 transition-colors"
                                                    >
                                                        <span className="truncate">{s.url}</span>
                                                        <FontAwesomeIcon
                                                            icon={faArrowUpRightFromSquare}
                                                            className="text-xs opacity-60 flex-shrink-0"
                                                            aria-hidden="true"
                                                        />
                                                    </a>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => handleRemoveSocial(idx)}
                                                    className="w-8 h-8 vj-hit-44 flex items-center justify-center rounded-vj-sm text-vj-muted hover:text-error hover:bg-error/10 transition-colors flex-shrink-0 cursor-pointer"
                                                    aria-label={`Eliminar enlace de ${s.platform}`}
                                                >
                                                    <FontAwesomeIcon icon={faTrash} className="text-xs" aria-hidden="true" />
                                                </button>
                                            </li>
                                        ))}
                                    </ul>
                                )}

                                {/* Quick platform chips */}
                                <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="text-xs text-vj-muted mr-1">Sugerencias:</span>
                                    {QUICK_PLATFORMS.map((platform) => {
                                        const selected = newPlatform.trim().toLowerCase() === platform.toLowerCase();
                                        return (
                                            <button
                                                key={platform}
                                                type="button"
                                                aria-pressed={selected}
                                                onClick={() => {
                                                    setNewPlatform(platform);
                                                    setSocialErr(null);
                                                }}
                                                className={`min-h-[32px] vj-hit-44 px-2.5 py-1 rounded-vj-sm text-xs font-semibold border transition-colors cursor-pointer ${
                                                    selected
                                                        ? 'bg-accent-teal/20 border-accent-teal/50 text-accent-teal'
                                                        : 'bg-base-100/50 border-surface-700 text-base-content/70 hover:text-white hover:border-surface-400/60'
                                                }`}
                                            >
                                                {platform}
                                            </button>
                                        );
                                    })}
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-[180px_1fr_auto] gap-2.5">
                                    <input
                                        type="text"
                                        aria-label="Plataforma del enlace"
                                        value={newPlatform}
                                        onInput={(e) => {
                                            setNewPlatform((e.target as HTMLInputElement).value);
                                            setSocialErr(null);
                                        }}
                                        placeholder="Ej: Itch.io, GitHub"
                                        className={FIELD_INPUT_CLASS}
                                    />
                                    <input
                                        type="url"
                                        aria-label="URL del enlace"
                                        value={newUrl}
                                        onInput={(e) => {
                                            setNewUrl((e.target as HTMLInputElement).value);
                                            setSocialErr(null);
                                        }}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                                e.preventDefault();
                                                handleAddSocial();
                                            }
                                        }}
                                        placeholder="https://tu-enlace.com"
                                        className={FIELD_INPUT_CLASS}
                                    />
                                    <button
                                        type="button"
                                        onClick={handleAddSocial}
                                        className="h-11 px-4 rounded-vj-sm bg-base-300/80 hover:bg-base-300 border border-surface-700 hover:border-accent-teal/50 text-xs font-bold text-white inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                                    >
                                        <FontAwesomeIcon icon={faPlus} className="text-xs text-accent-teal" aria-hidden="true" />
                                        Añadir
                                    </button>
                                </div>
                                {socialErr && (
                                    <p role="alert" className="text-xs text-error font-medium">
                                        {socialErr}
                                    </p>
                                )}

                                {detectedStreamChannels.length > 0 && (
                                    <div className="rounded-vj border border-accent-teal/35 bg-accent-teal/10 p-4 space-y-3">
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="space-y-0.5">
                                                <h4 className="text-xs font-black text-white flex items-center gap-2">
                                                    <FontAwesomeIcon icon={faTowerBroadcast} className="text-accent-teal" aria-hidden="true" />
                                                    Canales de streaming detectados
                                                </h4>
                                                <p className="text-xs text-base-content/70">
                                                    {hasStreamerAccess
                                                        ? 'Puedes registrar estos enlaces como canales oficiales en la pestaña «Mi Canal de Stream».'
                                                        : 'Estos enlaces son compatibles con el rol Streamer y el reproductor integrado de Streams.'}
                                                </p>
                                            </div>
                                        </div>
                                        <ul className="space-y-2">
                                            {detectedStreamChannels.map((item) => {
                                                const platformMeta = getStreamPlatformMeta(item.parsed.platform);
                                                return (
                                                    <li
                                                        key={item.parsed.canonicalUrl}
                                                        className="flex flex-wrap items-center justify-between gap-2 rounded-vj bg-base-100/75 border border-surface-700 px-3 py-2 text-xs"
                                                    >
                                                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                                                            <span className={`px-2 py-0.5 rounded-full border text-xs font-bold ${platformMeta.badgeClasses}`}>
                                                                {platformMeta.label}
                                                            </span>
                                                            <span className="font-mono text-white truncate">
                                                                {item.parsed.displayIdentifier}
                                                            </span>
                                                            <span className="text-xs text-base-content/55">
                                                                ({getStreamKindLabel(item.parsed.kind)})
                                                            </span>
                                                        </div>
                                                        {hasStreamerAccess && (
                                                            <button
                                                                type="button"
                                                                onClick={() => setActiveTab('streamer')}
                                                                className="btn btn-xs rounded-lg bg-accent-teal text-surface-950 font-bold hover:brightness-110 border-none"
                                                            >
                                                                Gestionar canal
                                                            </button>
                                                        )}
                                                    </li>
                                                );
                                            })}
                                        </ul>
                                    </div>
                                )}
                            </section>
                        </div>

                        {/* Form Action Footer */}
                        <div className="px-6 py-4 md:px-8 border-t border-surface-700/80 bg-base-100/35 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3">
                            <p className="text-xs text-base-content/55">
                                Los campos con <span className="text-accent-teal font-bold">*</span> son obligatorios.
                            </p>
                            <button
                                type="submit"
                                disabled={saving || !isConnected}
                                className="btn btn-primary h-11 min-h-11 px-6 rounded-vj-sm font-bold text-sm gap-2 shadow-lg shadow-primary/20 w-full sm:w-auto"
                            >
                                <FontAwesomeIcon icon={faFloppyDisk} className="text-xs" aria-hidden="true" />
                                {saving ? 'Guardando cambios…' : 'Guardar cambios'}
                            </button>
                        </div>
                    </form>
                )}

                {/* Tab 2: Favorites & Activity */}
                {resolvedTab === 'favorites' && (
                    <section className="rounded-vj border border-surface-700 bg-base-200 p-6 space-y-5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <h2 className="text-base font-black text-white">
                                Juegos favoritos ({favoriteGames.length})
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
                                    className="btn btn-primary btn-sm rounded-vj-sm font-bold"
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
                                            className="flex items-center gap-3.5 p-3 rounded-vj bg-base-300/40 hover:bg-base-300/80 border border-surface-700 transition-all text-left cursor-pointer group"
                                        >
                                            <div className="w-14 h-14 rounded-vj-sm overflow-hidden bg-base-300 flex-shrink-0 border border-surface-700 flex items-center justify-center">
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
                                                <div className="text-xs text-base-content/60 flex items-center gap-1.5">
                                                    <span>{fav.visitCount} {fav.visitCount === 1 ? 'visita' : 'visitas'}</span>
                                                    {fav.hasLiked && (
                                                        <FontAwesomeIcon icon={faHeart} className="text-xs text-secondary" aria-label="Te gusta" />
                                                    )}
                                                </div>
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </section>
                )}

                {/* Tab 2b: Visited Games History */}
                {resolvedTab === 'history' && (
                    <section className="rounded-vj border border-surface-700 bg-base-200 p-6 space-y-5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <h2 className="text-base font-black text-white">
                                Historial de juegos visitados ({visitedGames.length})
                            </h2>
                            <span className="text-xs text-base-content/60">
                                {favoriteGames.length} favoritos · {likedCount} corazones dados
                            </span>
                        </div>

                        {visitedGames.length === 0 ? (
                            <div className="py-12 text-center space-y-3">
                                <p className="text-sm text-base-content/60">
                                    Todavía no has visitado juegos del catálogo.
                                </p>
                                <button
                                    type="button"
                                    onClick={() => route('/')}
                                    className="btn btn-primary btn-sm rounded-vj-sm font-bold"
                                >
                                    Explorar catálogo
                                </button>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                {visitedGames.map((item) => {
                                    const game = gamesBySlug.get(item.gameSlug);
                                    return (
                                        <button
                                            key={item.gameSlug}
                                            type="button"
                                            onClick={() => route(`/game/${item.gameSlug}`)}
                                            className="flex items-center gap-3.5 p-3 rounded-vj bg-base-300/40 hover:bg-base-300/80 border border-surface-700 transition-all text-left cursor-pointer group"
                                        >
                                            <div className="w-14 h-14 rounded-vj-sm overflow-hidden bg-base-300 flex-shrink-0 border border-surface-700 flex items-center justify-center">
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
                                                    {game?.title || item.gameSlug.replace(/-/g, ' ')}
                                                </div>
                                                <div className="text-xs text-base-content/60 flex items-center gap-1.5">
                                                    <span>{item.visitCount} {item.visitCount === 1 ? 'visita' : 'visitas'}</span>
                                                    {item.isFavorite && (
                                                        <FontAwesomeIcon icon={faStar} className="text-xs text-accent" aria-label="Favorito" />
                                                    )}
                                                    {item.hasLiked && (
                                                        <FontAwesomeIcon icon={faHeart} className="text-xs text-secondary" aria-label="Te gusta" />
                                                    )}
                                                </div>
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </section>
                )}

                {/* Tab 2c: Loot Rewards & Keys */}
                {resolvedTab === 'rewards' && hasRewardsTab && (
                    <ProfileLootRewardsSection
                        claims={myLootClaims}
                        onMarkOpened={markClaimOpened}
                    />
                )}

                {/* Tab 3: Contenidos (only rendered if user has content permissions) */}
                {resolvedTab === 'content' && hasContentAccess && (
                    <section className="rounded-vj border border-surface-700 bg-base-200 p-6 space-y-4">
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
                                    className="btn btn-primary btn-sm rounded-vj-sm font-bold gap-2"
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
                                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-vj border border-surface-700 bg-base-300/40 p-4"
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

                {/* Tab Developer: Mis Juegos */}
                {resolvedTab === 'developer' && hasDeveloperTab && (
                    <DeveloperProfilePanel games={games} />
                )}

                {/* Tab Streamer: Mi Canal de Stream (only rendered if user has streams_publish_channel) */}
                {resolvedTab === 'streamer' && hasStreamerAccess && (
                    <StreamerProfileManager
                        games={games}
                        detectedSocialStreams={detectedStreamChannels}
                    />
                )}

                {/* Tab 4: Permisos (only rendered if user has special permissions) */}
                {resolvedTab === 'permissions' && hasSpecialPermissions && (
                    <section className="rounded-vj border border-surface-700 bg-base-200 p-6 space-y-4">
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
                                        className="rounded-vj border border-accent-teal-dark/40 bg-accent-teal-dark/10 p-4 space-y-1"
                                    >
                                        <div className="text-xs font-black text-white">
                                            {info?.label || 'Acceso especial'}
                                        </div>
                                        {info?.desc ? (
                                            <p className="text-xs text-base-content/70 leading-relaxed">
                                                {info.desc}
                                            </p>
                                        ) : (
                                            <p className="text-xs font-mono text-accent-teal/80 break-all">
                                                {perm}
                                            </p>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </section>
                )}
                </div>
            </div>
        </PageLayout>
    );
};

export default ProfilePage;
