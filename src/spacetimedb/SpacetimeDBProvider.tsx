import { createContext } from 'preact';
import { ComponentChildren } from 'preact';
import { useContext, useEffect, useState, useMemo, useCallback, useRef } from 'preact/hooks';
import { signal, batch, type Signal } from '@preact/signals';
import type { User } from 'oidc-client-ts';
import type { DbConnection, SubscriptionHandle } from './module_bindings';
import {
    SPACETIMEDB_URI,
    MODULE_NAME,
    AUTH_TOKEN_KEY,
    isSpacetimeAuthConfigured,
} from './config';
import { readCachedSiteConfig, writeCachedSiteConfig } from './siteConfigCache';
import {
    hasFeatureBypassAccess,
    hasFeatureBypassRole,
} from './featureBypassRoles';
import {
    parseSectionState,
    type SectionState,
} from './siteSections';
import {
    AUTH_EXPLICIT_LOGOUT_KEY,
    AUTH_RENEW_LEAD_TIME_SECONDS,
    AuthUserInfo,
    clearPendingGuestClaim,
    generateClaimSecret,
    getOidcUserStorageKey,
    hasExplicitlyLoggedOut,
    hasPotentialStoredAuthSession,
    readPendingGuestClaim,
    savePendingGuestClaim,
} from './authStorage';
import { generateSlug } from '@/utils/gameUtils';
import { trace, traceTableCounts, measureSync, countEvent } from './debug/sdbTrace';
import { getSpacetimeDBRetryDelay, isSpacetimeDBTokenAuthError } from './connectionRetry';

type AuthModule = typeof import('./auth');
let authModulePromise: Promise<AuthModule> | null = null;
function loadAuthModule(): Promise<AuthModule> {
    if (!authModulePromise) {
        authModulePromise = import('./auth');
    }
    return authModulePromise;
}

/** Minimal interface for SpacetimeDB identity objects returned by the SDK. */
interface SdbIdentity {
    toHexString(): string;
    data?: Uint8Array;
}

export interface GameStats { gameSlug: string; totalHearts: number; totalVisits: number; }
export interface MyActivity { gameSlug: string; hasLiked: boolean; isFavorite: boolean; visitCount: number; lastVisitAt?: number; }
export interface MyPublicProfile {
    id: string;
    handle: string;
    displayName: string;
    avatarUrl: string;
    bio: string;
    roleLabel: string;
    socialsJson: string;
    metadataJson: string;
}

interface SpacetimeDBContextType {
    connection: DbConnection | null;
    identity: string | null;
    isConnected: boolean;
    isSiteConfigLoaded: boolean;
    error: string | null;
    gameStatsMap: Record<string, GameStats>;
    myActivityMap: Record<string, MyActivity>;
    myPublicProfile: MyPublicProfile | null;
    isAuthenticated: boolean;
    isAuthLoading: boolean;
    isAuthConfigured: boolean;
    authUser: AuthUserInfo | null;
    myPermissions: Set<string>;
    myRoles: Set<string>;
    siteConfigMap: Record<string, string>;
    visitorPreviewMode: boolean;
    setVisitorPreviewMode: (enabled: boolean) => void;
    authError: string | null;
    login: () => Promise<void>;
    logout: () => Promise<void>;
    completeAuthCallback: () => Promise<string>;
}

export interface SpacetimeAnnouncementBannerConfig {
    enabled: boolean;
    title: string;
    message: string;
    url: string;
    ctaLabel: string;
    variant: 'info' | 'warning' | 'success';
}

export interface SpacetimeMaintenanceModeConfig {
    enabled: boolean;
    message: string;
}

export interface SpacetimeCatalogSyncMetaConfig {
    envLabel: string;
    mainSheetUpdatedAtMs: number;
    jamsSheetUpdatedAtMs: number;
    lastStaticBuildTriggeredAtMs: number;
    mainCount: number;
    jamsCount: number;
}

function parseJsonOrFallback<T>(raw: string | undefined, fallback: T): T {
    if (!raw) return fallback;
    try {
        return JSON.parse(raw) as T;
    } catch {
        return fallback;
    }
}

const DEFAULT_ANNOUNCEMENT_BANNER: SpacetimeAnnouncementBannerConfig = {
    enabled: false,
    title: '',
    message: '',
    url: '',
    ctaLabel: '',
    variant: 'info',
};

const DEFAULT_MAINTENANCE_MODE: SpacetimeMaintenanceModeConfig = {
    enabled: false,
    message: '',
};

const DEFAULT_CATALOG_SYNC_META: SpacetimeCatalogSyncMetaConfig = {
    envLabel: 'production',
    mainSheetUpdatedAtMs: 0,
    jamsSheetUpdatedAtMs: 0,
    lastStaticBuildTriggeredAtMs: 0,
    mainCount: 0,
    jamsCount: 0,
};

const EMPTY_PERMISSIONS = new Set<string>();
const EMPTY_ROLES = new Set<string>();
const EMPTY_PARSED_SECTIONS = new Map<string, SectionState>();
const EMPTY_PARSED_VALUES = new Map<string, unknown>();
const VISITOR_PREVIEW_STORAGE_KEY = 'vj_visitor_preview_mode';

// ─── Granular Reactive Store for Game Stats & Activity ───────────────────────
// Stored in @preact/signals so live stats/activity ticks NEVER re-render
// SpacetimeDBProvider or consumers of useSpacetimeDB() that don't read them,
// and each GameCard only subscribes to its own slug signal.
const gameStatsMapSignal = signal<Record<string, GameStats>>({});
const myActivityMapSignal = signal<Record<string, MyActivity>>({});
const gameStatsSlugSignals = new Map<string, Signal<GameStats | undefined>>();
const myActivitySlugSignals = new Map<string, Signal<MyActivity | undefined>>();

function getGameStatsSignal(slug: string): Signal<GameStats | undefined> {
    let sig = gameStatsSlugSignals.get(slug);
    if (!sig) {
        sig = signal<GameStats | undefined>(gameStatsMapSignal.peek()[slug]);
        gameStatsSlugSignals.set(slug, sig);
    }
    return sig;
}

function getMyActivitySignal(slug: string): Signal<MyActivity | undefined> {
    let sig = myActivitySlugSignals.get(slug);
    if (!sig) {
        sig = signal<MyActivity | undefined>(myActivityMapSignal.peek()[slug]);
        myActivitySlugSignals.set(slug, sig);
    }
    return sig;
}

/** Non-subscribing snapshot of the current gameStatsMap (e.g. for modals). */
export function getGameStatsMapSnapshot(): Record<string, GameStats> {
    return gameStatsMapSignal.peek();
}

interface SpacetimeConnectionContextType {
    connection: DbConnection | null;
    identity: string | null;
    isConnected: boolean;
    error: string | null;
    myPublicProfile: MyPublicProfile | null;
    isAuthenticated: boolean;
    isAuthLoading: boolean;
    isAuthConfigured: boolean;
    authUser: AuthUserInfo | null;
    myPermissions: Set<string>;
    myRoles: Set<string>;
    visitorPreviewMode: boolean;
    setVisitorPreviewMode: (enabled: boolean) => void;
    authError: string | null;
    login: () => Promise<void>;
    logout: () => Promise<void>;
    completeAuthCallback: () => Promise<string>;
}

export interface SpacetimeSiteConfigContextType {
    siteConfigMap: Record<string, string>;
    isSiteConfigLoaded: boolean;
    parsedSectionStates: Map<string, SectionState>;
    parsedConfigValues: Map<string, unknown>;
    announcementBanner: SpacetimeAnnouncementBannerConfig;
    maintenanceMode: SpacetimeMaintenanceModeConfig;
    catalogSyncMeta: SpacetimeCatalogSyncMetaConfig;
    canBypassFeatures: boolean;
    isSuperAdminBypass: boolean;
    isVisitorPreview: boolean;
    bypassDisabledFeatures: boolean;
    setVisitorPreviewMode: (enabled: boolean) => void;
}

const SpacetimeConnectionContext = createContext<SpacetimeConnectionContextType>({
    connection: null,
    identity: null,
    isConnected: false,
    error: null,
    myPublicProfile: null,
    isAuthenticated: false,
    isAuthLoading: false,
    isAuthConfigured: false,
    authUser: null,
    myPermissions: EMPTY_PERMISSIONS,
    myRoles: EMPTY_ROLES,
    visitorPreviewMode: false,
    setVisitorPreviewMode: () => {},
    authError: null,
    login: async () => {},
    logout: async () => {},
    completeAuthCallback: async () => '/',
});

const SpacetimeSiteConfigContext = createContext<SpacetimeSiteConfigContextType>({
    siteConfigMap: {},
    isSiteConfigLoaded: false,
    parsedSectionStates: EMPTY_PARSED_SECTIONS,
    parsedConfigValues: EMPTY_PARSED_VALUES,
    announcementBanner: DEFAULT_ANNOUNCEMENT_BANNER,
    maintenanceMode: DEFAULT_MAINTENANCE_MODE,
    catalogSyncMeta: DEFAULT_CATALOG_SYNC_META,
    canBypassFeatures: false,
    isSuperAdminBypass: false,
    isVisitorPreview: false,
    bypassDisabledFeatures: false,
    setVisitorPreviewMode: () => {},
});

const SpacetimeDBContext = createContext<SpacetimeDBContextType>({
    connection: null,
    identity: null,
    isConnected: false,
    isSiteConfigLoaded: false,
    error: null,
    gameStatsMap: {},
    myActivityMap: {},
    myPublicProfile: null,
    isAuthenticated: false,
    isAuthLoading: false,
    isAuthConfigured: false,
    authUser: null,
    myPermissions: EMPTY_PERMISSIONS,
    myRoles: EMPTY_ROLES,
    siteConfigMap: {},
    visitorPreviewMode: false,
    setVisitorPreviewMode: () => {},
    authError: null,
    login: async () => {},
    logout: async () => {},
    completeAuthCallback: async () => '/',
});

let connInst: DbConnection | null = null;
/** Session identity key (`sub` or `null` for guest) used by the active `connInst`. */
let connSessionSub: string | null | undefined = undefined;
type TablesModule = typeof import('./module_bindings').tables;

/**
 * Tier 1 (crítico para el shell/navegación): se suscribe inmediatamente al conectar y
 * desbloquea `isSiteConfigLoaded` en cuanto llega el snapshot mínimo (~6-7 queries).
 * - `site_config` usa el índice `site_config_scope_idx` (`scope = 'global'`, 1 query vs 20 PKs).
 * - `rbac_role` se suscribe aparte solo para los slugs presentes en `myRoles`.
 */
export function buildCriticalSubscriptionQueries(
    tables: TablesModule,
    currentIdentity: NonNullable<DbConnection['identity']>,
    hasAuthToken: boolean
) {
    return [
        tables.siteConfig.where((row) => row.scope.eq('global')),
        tables.profile.where((row) => row.id.eq(currentIdentity)),
        tables.userPublicProfile.where((row) => row.id.eq(currentIdentity)),
        tables.myPermissions,
        tables.myRoles,
        tables.communityBanner.where((row) => row.isEnabled.eq(true)),
        ...(hasAuthToken ? [tables.myAccount] : []),
    ];
}

/**
 * Tier 2 (diferido, no bloquea `isSiteConfigLoaded`): estadísticas globales, actividad personal,
 * resúmenes ligeros de notas de parche (sin `content_md`) y loot del usuario autenticado.
 * El `content_md` de cada parche se suscribe bajo demanda por PK al abrir `PatchNotesModal`.
 * Las 6 vistas del espacio de desarrollador (`my_developer_*`) se suscriben bajo demanda
 * únicamente cuando se monta `useDeveloperWorkspace`.
 */
export function buildDeferredSubscriptionQueries(
    tables: TablesModule,
    hasAuthToken: boolean
) {
    return [
        tables.game_stats.where((row) => row.scope.eq('global')),
        tables.my_activity,
        tables.publicPatchNoteSummaries,
        tables.myPatchNoteRead,
        tables.publicJamEventSummaries,
        ...(hasAuthToken ? [tables.myLootClaims, tables.myLootMedia] : []),
    ];
}

/**
 * Combinación de Tier 1 + Tier 2 para compatibilidad con herramientas y pruebas existentes.
 */
export function buildCoreSubscriptionQueries(
    tables: TablesModule,
    currentIdentity: NonNullable<DbConnection['identity']>,
    hasAuthToken: boolean
) {
    return [
        ...buildCriticalSubscriptionQueries(tables, currentIdentity, hasAuthToken),
        ...buildDeferredSubscriptionQueries(tables, hasAuthToken),
    ];
}

/**
 * Construye consultas puntuales por PK (`slug`) para los roles asignados al usuario actual.
 * Retorna vacío para invitados/usuarios sin roles (evitando escaneos secuenciales sobre `rbac_role`).
 */
export function buildRbacRoleSubscriptionQueries(
    tables: TablesModule,
    roleSlugs: Iterable<string>
) {
    const uniqueSorted = Array.from(
        new Set(Array.from(roleSlugs, (s) => s.trim()).filter(Boolean))
    ).sort();
    return uniqueSorted.map((slug) => tables.rbacRole.where((row) => row.slug.eq(slug)));
}

/**
 * Generated table definitions. They are imported lazily together with the
 * SpacetimeDB SDK so the ~40 KB SDK bundle does not compete with LCP.
 */
let tablesRef: TablesModule | null = null;
/** Timestamp (performance.now) of the last builder attempt, used by the trace. */
let connectionRequestedAt = 0;

const getHex = (id: unknown): string | null => {
    if (!id) return null;
    if (typeof id === 'string') return id;
    const asIdentity = id as SdbIdentity;
    if (typeof asIdentity.toHexString === 'function') return asIdentity.toHexString();
    if (asIdentity.data instanceof Uint8Array) return Array.from(asIdentity.data).map((b: number) => b.toString(16).padStart(2, '0')).join('');
    if (id instanceof Uint8Array) return Array.from(id).map((b: number) => b.toString(16).padStart(2, '0')).join('');
    return null;
};

/** Access a row property by camelCase or snake_case key — needed for SDK version compatibility. */
const getP = (r: Record<string, unknown>, c: string, s: string): unknown => {
    if (!r) return undefined;
    if (typeof r[c] !== 'undefined') return r[c];
    if (typeof r[s] !== 'undefined') return r[s];
    return undefined;
};

/** Typed accessors built on top of getP. */
const getString = (r: Record<string, unknown>, c: string, s: string): string => String(getP(r, c, s) ?? '');
const getNum    = (r: Record<string, unknown>, c: string, s: string): number => Number(getP(r, c, s) ?? 0);
const getBool   = (r: Record<string, unknown>, c: string, s: string): boolean => !!getP(r, c, s);

function areStringSetsEqual(a: ReadonlySet<string>, b: ReadonlySet<string>): boolean {
    if (a === b) return true;
    if (a.size !== b.size) return false;
    for (const item of a) {
        if (!b.has(item)) return false;
    }
    return true;
}

function areStringRecordsEqual(
    a: Readonly<Record<string, string>>,
    b: Readonly<Record<string, string>>
): boolean {
    if (a === b) return true;
    const keysA = Object.keys(a);
    const keysB = Object.keys(b);
    if (keysA.length !== keysB.length) return false;
    for (const k of keysA) {
        if (a[k] !== b[k]) return false;
    }
    return true;
}

function arePublicProfilesEqual(a: MyPublicProfile | null, b: MyPublicProfile | null): boolean {
    if (a === b) return true;
    if (!a || !b) return false;
    return (
        a.id === b.id &&
        a.handle === b.handle &&
        a.displayName === b.displayName &&
        a.avatarUrl === b.avatarUrl &&
        a.bio === b.bio &&
        a.roleLabel === b.roleLabel &&
        a.socialsJson === b.socialsJson &&
        a.metadataJson === b.metadataJson
    );
}

function areGameStatsEqual(
    a: Readonly<Record<string, GameStats>>,
    b: Readonly<Record<string, GameStats>>
): boolean {
    if (a === b) return true;
    const keysA = Object.keys(a);
    const keysB = Object.keys(b);
    if (keysA.length !== keysB.length) return false;
    for (const k of keysA) {
        const va = a[k];
        const vb = b[k];
        if (!vb || va.totalHearts !== vb.totalHearts || va.totalVisits !== vb.totalVisits) {
            return false;
        }
    }
    return true;
}

function areActivityMapsEqual(
    a: Readonly<Record<string, MyActivity>>,
    b: Readonly<Record<string, MyActivity>>
): boolean {
    if (a === b) return true;
    const keysA = Object.keys(a);
    const keysB = Object.keys(b);
    if (keysA.length !== keysB.length) return false;
    for (const k of keysA) {
        const va = a[k];
        const vb = b[k];
        if (
            !vb ||
            va.hasLiked !== vb.hasLiked ||
            va.isFavorite !== vb.isFavorite ||
            va.visitCount !== vb.visitCount ||
            va.lastVisitAt !== vb.lastVisitAt
        ) {
            return false;
        }
    }
    return true;
}

export const SpacetimeDBProvider = ({ children }: { children: ComponentChildren }) => {
    const initialCachedSiteConfigRef = useRef<Record<string, string> | null | undefined>(undefined);
    if (initialCachedSiteConfigRef.current === undefined) {
        initialCachedSiteConfigRef.current = readCachedSiteConfig(MODULE_NAME);
    }

    const [identity, setIdentity] = useState<string | null>(null);
    const [isConnected, setIsConnected] = useState(false);
    const [isSiteConfigLoaded, setIsSiteConfigLoaded] = useState<boolean>(
        () => initialCachedSiteConfigRef.current !== null
    );
    const [connectionRetryTick, setConnectionRetryTick] = useState(0);
    const [myPublicProfile, setMyPublicProfile] = useState<MyPublicProfile | null>(null);
    const [myPermissions, setMyPermissions] = useState<Set<string>>(EMPTY_PERMISSIONS);
    const [myRoles, setMyRoles] = useState<Set<string>>(EMPTY_ROLES);
    const [siteConfigMap, setSiteConfigMap] = useState<Record<string, string>>(
        () => initialCachedSiteConfigRef.current ?? {}
    );
    const [visitorPreviewMode, setVisitorPreviewModeState] = useState<boolean>(() => {
        if (typeof window === 'undefined') return false;
        try {
            return sessionStorage.getItem(VISITOR_PREVIEW_STORAGE_KEY) === 'true';
        } catch {
            return false;
        }
    });

    const setVisitorPreviewMode = useCallback((enabled: boolean) => {
        setVisitorPreviewModeState(enabled);
        if (typeof window === 'undefined') return;
        try {
            if (enabled) {
                sessionStorage.setItem(VISITOR_PREVIEW_STORAGE_KEY, 'true');
            } else {
                sessionStorage.removeItem(VISITOR_PREVIEW_STORAGE_KEY);
            }
        } catch {
            /* ignore storage errors */
        }
    }, []);

    const [authUser, setAuthUser] = useState<AuthUserInfo | null>(null);
    const [authToken, setAuthToken] = useState<string | null>(null);
    // Only block initial connection on OIDC restoration when the browser actually has a
    // stored/retained session. Anonymous visitors skip loading the ~69 KB oidc-client-ts bundle.
    const shouldBootstrapOidc = useMemo(() => {
        if (!isSpacetimeAuthConfigured || typeof window === 'undefined') return false;
        const path = window.location.pathname;
        if (path === '/auth/silent-callback' || path === '/auth/callback') return false;
        return hasPotentialStoredAuthSession();
    }, []);
    const [isAuthLoading, setIsAuthLoading] = useState<boolean>(shouldBootstrapOidc);
    const [authError, setAuthError] = useState<string | null>(null);

    const authTokenRef = useRef<string | null>(null);
    authTokenRef.current = authToken;
    const authSessionSub = authUser?.sub ?? (authToken ? '__authenticated__' : null);
    const hasConnectedOnceRef = useRef(false);
    const claimingGuestRef = useRef(false);
    const connectionRetryAttemptRef = useRef(0);
    const connectionRetryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const connectionGenerationRef = useRef(0);
    const previousSessionSubRef = useRef<string | null>(authSessionSub);
    const clearedInvalidGuestTokenRef = useRef(false);
    const retriedOidc401Ref = useRef(false);

    const applyOidcUserInfo = useCallback((info: AuthUserInfo | null, idToken: string | null) => {
        if (info && idToken) {
            authTokenRef.current = idToken;
            setAuthUser((prev) => {
                if (
                    prev &&
                    prev.sub === info.sub &&
                    prev.email === info.email &&
                    prev.name === info.name &&
                    prev.picture === info.picture &&
                    prev.roles.length === info.roles.length &&
                    prev.roles.every((r, idx) => r === info.roles[idx])
                ) {
                    return prev;
                }
                return info;
            });
            setAuthToken((prev) => (prev === idToken ? prev : idToken));
        } else {
            authTokenRef.current = null;
            setAuthUser(null);
            setAuthToken(null);
        }
    }, []);

    const applyOidcUser = useCallback(
        (user: User | null, authMod?: AuthModule) => {
            if (!user || !user.id_token || !authMod) {
                applyOidcUserInfo(null, null);
                return;
            }
            const info = authMod.extractAuthUserInfo(user);
            applyOidcUserInfo(info, user.id_token ?? null);
        },
        [applyOidcUserInfo]
    );

    // Initialize OIDC session lazily (only when a session exists, on /auth/callback, or when
    // another tab logs in) so anonymous visitors never download oidc-client-ts on cold boot.
    useEffect(() => {
        if (!isSpacetimeAuthConfigured) {
            setIsAuthLoading(false);
            return;
        }

        if (typeof window !== 'undefined' && window.location.pathname === '/auth/silent-callback') {
            setIsAuthLoading(false);
            return;
        }

        let mounted = true;
        let cleanupOidcListeners: (() => void) | null = null;
        let oidcAttached = false;
        const oidcStorageKey = getOidcUserStorageKey();
        const isInteractiveCallback =
            typeof window !== 'undefined' && window.location.pathname === '/auth/callback';

        const attachOidcLifecycle = async (restoreStoredUser: boolean) => {
            if (oidcAttached) return;
            oidcAttached = true;

            let authMod: AuthModule;
            try {
                authMod = await loadAuthModule();
            } catch {
                if (mounted) setIsAuthLoading(false);
                oidcAttached = false;
                return;
            }

            if (!mounted) return;

            if (restoreStoredUser) {
                let authBootSettled = false;
                let redirectingForSilentSso = false;
                const settleAuthBoot = () => {
                    if (authBootSettled || !mounted) return;
                    authBootSettled = true;
                    setIsAuthLoading(false);
                };
                // Never allow a slow/unreachable IdP renewal to freeze SpacetimeDB boot:
                // unblock after 2.5s while renewal finishes in the background.
                const bootTimeoutId =
                    typeof window !== 'undefined'
                        ? window.setTimeout(settleAuthBoot, 2500)
                        : null;
                try {
                    const user = await authMod.getStoredAuthUser({ allowTopLevelSso: true });
                    redirectingForSilentSso = !user && Boolean(authMod.readPendingSilentSso());
                    if (mounted && !redirectingForSilentSso) {
                        applyOidcUser(user, authMod);
                    }
                } finally {
                    if (!redirectingForSilentSso) {
                        if (bootTimeoutId !== null && typeof window !== 'undefined') {
                            window.clearTimeout(bootTimeoutId);
                        }
                        settleAuthBoot();
                    }
                }
            } else if (mounted) {
                setIsAuthLoading(false);
            }

            if (!mounted) return;
            const manager = authMod.getUserManager();
            if (!manager) return;

            const handleUserLoaded = (user: User) => {
                if (!mounted) return;
                authMod.recordSessionActivity(user);
                retriedOidc401Ref.current = false;
                applyOidcUser(user, authMod);
                setAuthError(null);
            };
            const handleUserUnloaded = () => {
                if (!mounted) return;
                if (hasExplicitlyLoggedOut()) {
                    applyOidcUser(null, authMod);
                }
            };
            // Proactive serialized renewal (replaces oidc-client-ts's built-in SilentRenewService
            // so rotating refresh_tokens are always serialized across tabs via navigator.locks).
            const handleTokenExpiring = () => {
                if (!mounted || hasExplicitlyLoggedOut()) return;
                authMod
                    .renewAuthSession({ allowIframeFallback: false })
                    .then(({ user }) => {
                        if (!mounted) return;
                        if (user) {
                            applyOidcUser(user, authMod);
                            setAuthError(null);
                        }
                    })
                    .catch(() => {
                        /* keep current state on transient failure */
                    });
            };
            const handleTokenExpired = () => {
                if (!mounted || hasExplicitlyLoggedOut()) return;
                authMod
                    .renewAuthSession({ allowIframeFallback: false })
                    .then(({ user, terminal, needsTopLevelSso }) => {
                        if (!mounted) return;
                        if (user) {
                            applyOidcUser(user, authMod);
                            setAuthError(null);
                        } else if (terminal && !needsTopLevelSso && !connInst?.isActive) {
                            applyOidcUser(null, authMod);
                        }
                    })
                    .catch(() => {
                        /* keep current state on transient failure */
                    });
            };
            const handleSilentRenewError = (err: Error) => {
                console.warn('[SpacetimeAuth] Silent renew failed:', err);
            };

            const checkSessionOnResume = () => {
                if (!mounted || hasExplicitlyLoggedOut()) return;
                if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
                manager
                    .getUser()
                    .then((current) => {
                        if (!mounted) return;
                        if (!current) {
                            return authMod
                                .getStoredAuthUser({ allowTopLevelSso: !authTokenRef.current })
                                .then((recovered) => {
                                    if (mounted && recovered) {
                                        applyOidcUser(recovered, authMod);
                                        setAuthError(null);
                                    }
                                });
                        }
                        const remaining = authMod.getEffectiveTokenRemainingSeconds(current);
                        if (
                            !authMod.isUserFresh(current) ||
                            (remaining !== null && remaining <= AUTH_RENEW_LEAD_TIME_SECONDS)
                        ) {
                            return authMod
                                .renewAuthSession({ allowIframeFallback: false })
                                .then(({ user, terminal, needsTopLevelSso }) => {
                                    if (!mounted) return;
                                    if (user) {
                                        applyOidcUser(user, authMod);
                                        setAuthError(null);
                                    } else if (
                                        terminal &&
                                        !needsTopLevelSso &&
                                        !connInst?.isActive
                                    ) {
                                        applyOidcUser(null, authMod);
                                    }
                                });
                        }
                        applyOidcUser(current, authMod);
                    })
                    .catch(() => {
                        /* keep current state on transient resume check errors */
                    });
            };

            manager.events.addUserLoaded(handleUserLoaded);
            manager.events.addUserUnloaded(handleUserUnloaded);
            manager.events.addAccessTokenExpiring(handleTokenExpiring);
            manager.events.addAccessTokenExpired(handleTokenExpired);
            manager.events.addSilentRenewError(handleSilentRenewError);

            if (typeof document !== 'undefined') {
                document.addEventListener('visibilitychange', checkSessionOnResume);
            }
            if (typeof window !== 'undefined') {
                window.addEventListener('online', checkSessionOnResume);
                window.addEventListener('focus', checkSessionOnResume);
            }

            cleanupOidcListeners = () => {
                manager.events.removeUserLoaded(handleUserLoaded);
                manager.events.removeUserUnloaded(handleUserUnloaded);
                manager.events.removeAccessTokenExpiring(handleTokenExpiring);
                manager.events.removeAccessTokenExpired(handleTokenExpired);
                manager.events.removeSilentRenewError(handleSilentRenewError);
                if (typeof document !== 'undefined') {
                    document.removeEventListener('visibilitychange', checkSessionOnResume);
                }
                if (typeof window !== 'undefined') {
                    window.removeEventListener('online', checkSessionOnResume);
                    window.removeEventListener('focus', checkSessionOnResume);
                }
            };
        };

        if (isInteractiveCallback) {
            void attachOidcLifecycle(false);
        } else if (shouldBootstrapOidc) {
            void attachOidcLifecycle(true);
        } else {
            setIsAuthLoading(false);
        }

        const handleStorageChange = (event: StorageEvent) => {
            if (!mounted) return;
            if (event.key === AUTH_EXPLICIT_LOGOUT_KEY && event.newValue === '1') {
                applyOidcUserInfo(null, null);
                return;
            }
            if (event.key === oidcStorageKey || event.key === null) {
                if (!hasPotentialStoredAuthSession()) {
                    if (hasExplicitlyLoggedOut()) applyOidcUserInfo(null, null);
                    return;
                }
                void loadAuthModule()
                    .then(async (authMod) => {
                        if (!mounted) return;
                        if (!oidcAttached) {
                            await attachOidcLifecycle(false);
                        }
                        const manager = authMod.getUserManager();
                        if (!manager) return;
                        const updated = await manager.getUser();
                        if (!mounted) return;
                        if (authMod.isUserFresh(updated)) {
                            applyOidcUser(updated, authMod);
                        } else if (hasExplicitlyLoggedOut()) {
                            applyOidcUserInfo(null, null);
                        }
                    })
                    .catch(() => {
                        /* ignore storage sync error */
                    });
            }
        };

        if (typeof window !== 'undefined') {
            window.addEventListener('storage', handleStorageChange);
        }

        return () => {
            mounted = false;
            cleanupOidcListeners?.();
            if (typeof window !== 'undefined') {
                window.removeEventListener('storage', handleStorageChange);
            }
        };
    }, [applyOidcUser, applyOidcUserInfo, shouldBootstrapOidc]);

    const syncActivity = useCallback((c: DbConnection) => {
        if (!c || !c.identity) return;
        const mid = getHex(c.identity);
        if (!mid) return;

        const result = measureSync('sync:activity', () => {
            const out: Record<string, MyActivity> = {};
            let scanned = 0;
            let matched = 0;
            for (const r of c.db.my_activity.iter()) {
                scanned += 1;
                const row = r as Record<string, unknown>;
                if (getHex(getP(row, 'playerId', 'player_id')) === mid) {
                    matched += 1;
                    const s = generateSlug(getString(row, 'gameSlug', 'game_slug'));
                    if (s) {
                        out[s] = {
                            gameSlug: s,
                            hasLiked:   getBool(row, 'hasLiked',    'has_liked'),
                            isFavorite: getBool(row, 'isFavorite',  'is_favorite'),
                            visitCount: getNum(row,  'visitCount',  'visit_count'),
                            lastVisitAt: getNum(row, 'lastVisitAt', 'last_visit_at')
                        };
                    }
                }
            }
            return { out, scanned, matched };
        }, ({ out, scanned, matched }) => ({
            rowsInCache: Number(c.db.my_activity.count()),
            scanned,
            matched,
            games: Object.keys(out).length,
        }));

        const prevMap = myActivityMapSignal.peek();
        if (areActivityMapsEqual(prevMap, result.out)) return;
        batch(() => {
            myActivityMapSignal.value = result.out;
            for (const [slug, sig] of myActivitySlugSignals) {
                const next = result.out[slug];
                const prev = sig.peek();
                if (
                    prev?.hasLiked !== next?.hasLiked ||
                    prev?.isFavorite !== next?.isFavorite ||
                    prev?.visitCount !== next?.visitCount ||
                    prev?.lastVisitAt !== next?.lastVisitAt
                ) {
                    sig.value = next;
                }
            }
        });
    }, []);

    const syncStats = useCallback((c: DbConnection) => {
        if (!c) return;
        const result = measureSync('sync:stats', () => {
            const out: Record<string, GameStats> = {};
            let scanned = 0;
            for (const r of c.db.game_stats.iter()) {
                scanned += 1;
                const row = r as Record<string, unknown>;
                const s = generateSlug(getString(row, 'gameSlug', 'game_slug'));
                if (s) {
                    out[s] = {
                        gameSlug: s,
                        totalHearts: getNum(row, 'totalHearts', 'total_hearts'),
                        totalVisits: getNum(row, 'totalVisits', 'total_visits')
                    };
                }
            }
            return { out, scanned };
        }, ({ out, scanned }) => ({
            rowsInCache: Number(c.db.game_stats.count()),
            scanned,
            games: Object.keys(out).length,
        }));

        const prevMap = gameStatsMapSignal.peek();
        if (areGameStatsEqual(prevMap, result.out)) return;
        batch(() => {
            gameStatsMapSignal.value = result.out;
            for (const [slug, sig] of gameStatsSlugSignals) {
                const next = result.out[slug];
                const prev = sig.peek();
                if (
                    prev?.totalHearts !== next?.totalHearts ||
                    prev?.totalVisits !== next?.totalVisits
                ) {
                    sig.value = next;
                }
            }
        });
    }, []);

    const syncPermissions = useCallback((c: DbConnection) => {
        if (!c) return;
        const next = new Set<string>();
        const rolesBySlug = new Map<string, string[]>();
        for (const roleRow of c.db.rbacRole.iter()) {
            try {
                const parsed = JSON.parse(String(roleRow.permissionsJson ?? '[]'));
                if (Array.isArray(parsed)) {
                    rolesBySlug.set(
                        String(roleRow.slug),
                        parsed.filter((v): v is string => typeof v === 'string')
                    );
                }
            } catch {
                /* ignore malformed role permissions */
            }
        }
        const nextRoles = new Set<string>();
        for (const assignment of c.db.myRoles.iter()) {
            const slug = String(assignment.roleSlug ?? '').trim();
            if (slug) nextRoles.add(slug);
            const perms = rolesBySlug.get(slug);
            if (perms) {
                for (const p of perms) next.add(p);
            }
        }
        // Usuarios autenticados sin rol explícito heredan los permisos del rol base `user`
        if (nextRoles.size === 0 && authTokenRef.current) {
            const defaultPerms = rolesBySlug.get('user');
            if (defaultPerms) {
                for (const p of defaultPerms) next.add(p);
            }
        }
        setMyRoles((prev) => (areStringSetsEqual(prev, nextRoles) ? prev : nextRoles));
        for (const r of c.db.myPermissions.iter()) {
            const row = r as Record<string, unknown>;
            const enabled = getBool(row, 'enabled', 'enabled');
            const perm = getString(row, 'permission', 'permission');
            if (!perm) continue;
            if (enabled) next.add(perm);
            else next.delete(perm);
        }
        setMyPermissions((prev) => (areStringSetsEqual(prev, next) ? prev : next));
    }, []);

    const syncSiteConfig = useCallback((c: DbConnection) => {
        if (!c) return;
        const out: Record<string, string> = {};
        for (const r of c.db.siteConfig.iter()) {
            const key = String(r.key ?? '');
            if (key) out[key] = String(r.valueJson ?? '');
        }
        writeCachedSiteConfig(MODULE_NAME, out);
        setSiteConfigMap((prev) => (areStringRecordsEqual(prev, out) ? prev : out));
    }, []);

    const syncPublicProfile = useCallback((c: DbConnection) => {
        if (!c || !c.identity) return;
        const mid = getHex(c.identity);
        if (!mid) return;
        let found: MyPublicProfile | null = null;
        for (const r of c.db.userPublicProfile.iter()) {
            const row = r as Record<string, unknown>;
            if (getHex(row.id) === mid) {
                found = {
                    id: mid,
                    handle: getString(row, 'handle', 'handle'),
                    displayName: getString(row, 'displayName', 'display_name'),
                    avatarUrl: getString(row, 'avatarUrl', 'avatar_url'),
                    bio: getString(row, 'bio', 'bio'),
                    roleLabel: getString(row, 'roleLabel', 'role_label'),
                    socialsJson: getString(row, 'socialsJson', 'socials_json'),
                    metadataJson: getString(row, 'metadataJson', 'metadata_json'),
                };
                break;
            }
        }
        setMyPublicProfile((prev) => (arePublicProfilesEqual(prev, found) ? prev : found));
    }, []);

    const statRafRef = useRef<number | null>(null);
    const activityRafRef = useRef<number | null>(null);
    const permRafRef = useRef<number | null>(null);
    const siteConfigRafRef = useRef<number | null>(null);
    const profileRafRef = useRef<number | null>(null);
    // Prevents RAF updates from firing during the initial SpacetimeDB snapshot flood.
    // Tier 1 unlocks config/permissions/profile; Tier 2 unlocks stats/activity.
    const isCriticalSyncDoneRef = useRef(false);
    const isDeferredSyncDoneRef = useRef(false);

    const onStatEvt = useCallback(() => {
        countEvent('callbacks:game_stats');
        if (!isDeferredSyncDoneRef.current) return; // Block RAF during initial Tier 2 snapshot
        if (statRafRef.current) return; // Already scheduled for this frame
        statRafRef.current = requestAnimationFrame(() => {
            statRafRef.current = null;
            if (connInst) syncStats(connInst);
        });
    }, [syncStats]);

    const onActivityEvt = useCallback(() => {
        countEvent('callbacks:my_activity');
        if (!isDeferredSyncDoneRef.current) return; // Block RAF during initial Tier 2 snapshot
        if (activityRafRef.current) return;
        activityRafRef.current = requestAnimationFrame(() => {
            activityRafRef.current = null;
            if (connInst) syncActivity(connInst);
        });
    }, [syncActivity]);

    const onPermissionsEvt = useCallback(() => {
        if (!isCriticalSyncDoneRef.current) return;
        if (permRafRef.current) return;
        permRafRef.current = requestAnimationFrame(() => {
            permRafRef.current = null;
            if (connInst) syncPermissions(connInst);
        });
    }, [syncPermissions]);

    const onSiteConfigEvt = useCallback(() => {
        if (!isCriticalSyncDoneRef.current) return;
        if (siteConfigRafRef.current) return;
        siteConfigRafRef.current = requestAnimationFrame(() => {
            siteConfigRafRef.current = null;
            if (connInst) syncSiteConfig(connInst);
        });
    }, [syncSiteConfig]);

    const onPublicProfileEvt = useCallback(() => {
        if (!isCriticalSyncDoneRef.current) return;
        if (profileRafRef.current) return;
        profileRafRef.current = requestAnimationFrame(() => {
            profileRafRef.current = null;
            if (connInst) syncPublicProfile(connInst);
        });
    }, [syncPublicProfile]);

    const isSetupRef = useRef(false);

    const setup = useCallback((c: DbConnection) => {
        const currentIdentity = c.identity;
        if (!currentIdentity) {
            trace('subscription:skipped', { reason: 'missing-identity' });
            return;
        }
        if (isSetupRef.current) return;
        if (!tablesRef) {
            trace('subscription:skipped', { reason: 'tables-not-loaded' });
            return;
        }
        isSetupRef.current = true;
        const activeTables = tablesRef;
        const hasAuthToken = Boolean(authTokenRef.current);

        trace('subscription:listeners', {
            gameStats: ['insert', 'update'],
            myActivity: ['insert', 'update', 'delete'],
        });

        c.db.game_stats.onInsert(onStatEvt);
        c.db.game_stats.onUpdate(onStatEvt);
        c.db.my_activity.onInsert(onActivityEvt);
        c.db.my_activity.onUpdate(onActivityEvt);
        c.db.my_activity.onDelete(onActivityEvt);
        c.db.myPermissions.onInsert(onPermissionsEvt);
        c.db.myPermissions.onUpdate(onPermissionsEvt);
        c.db.myPermissions.onDelete(onPermissionsEvt);
        c.db.myRoles.onInsert(onPermissionsEvt);
        c.db.myRoles.onUpdate(onPermissionsEvt);
        c.db.myRoles.onDelete(onPermissionsEvt);
        c.db.rbacRole.onInsert(onPermissionsEvt);
        c.db.rbacRole.onUpdate(onPermissionsEvt);
        c.db.rbacRole.onDelete(onPermissionsEvt);
        c.db.siteConfig.onInsert(onSiteConfigEvt);
        c.db.siteConfig.onUpdate(onSiteConfigEvt);
        c.db.siteConfig.onDelete(onSiteConfigEvt);
        c.db.userPublicProfile.onInsert(onPublicProfileEvt);
        c.db.userPublicProfile.onUpdate(onPublicProfileEvt);
        c.db.userPublicProfile.onDelete(onPublicProfileEvt);

        // Two-tier subscription:
        // Tier 1 (critical shell): site_config (single indexed scope query) + permissions/roles/profile/banners.
        // Unlocks `isSiteConfigLoaded` as fast as possible before downloading heavy stats & patch notes.
        const tier1RequestedAt = performance.now();
        const criticalQueries = buildCriticalSubscriptionQueries(
            activeTables,
            currentIdentity,
            hasAuthToken
        );

        const subscribeTier2 = () => {
            if (connInst !== c) return;
            const tier2RequestedAt = performance.now();
            const coreDeferredQueries = [
                activeTables.game_stats.where((row) => row.scope.eq('global')),
                activeTables.my_activity,
                activeTables.myPatchNoteRead,
                ...(hasAuthToken ? [activeTables.myLootClaims, activeTables.myLootMedia] : []),
            ];

            c.subscriptionBuilder()
                .onApplied(() => {
                    trace('subscription:deferred-applied', {
                        waitedMs: Math.round((performance.now() - tier2RequestedAt) * 100) / 100,
                    });
                    if (connInst !== c) return;
                    traceTableCounts('subscription:snapshot', c.db, [
                        'game_stats', 'profile', 'my_activity',
                    ]);
                    isDeferredSyncDoneRef.current = true;
                    syncStats(c);
                    syncActivity(c);
                })
                .onError((ctx) => {
                    const error = ctx.event;
                    trace('subscription:deferred-error', {
                        error: error instanceof Error ? `${error.name}: ${error.message}` : String(error),
                    });
                })
                .subscribe(coreDeferredQueries);

            // Lightweight patch-note summaries (without `content_md`) with automatic fallback to
            // full `patch_note` if the remote module has not been republished with the view yet.
            c.subscriptionBuilder()
                .onError(() => {
                    if (connInst !== c) return;
                    try {
                        c.subscriptionBuilder().subscribe([
                            activeTables.patchNote.where((row) => row.status.eq('published')),
                        ]);
                    } catch {
                        /* ignore if socket already closed */
                    }
                })
                .subscribe([activeTables.publicPatchNoteSummaries]);

            // Lightweight jam event summaries (without `sections_json`) with automatic fallback to
            // `jam_event_published` if the remote module lacks the view yet.
            c.subscriptionBuilder()
                .onError(() => {
                    if (connInst !== c) return;
                    try {
                        c.subscriptionBuilder()
                            .onError(() => {
                                /* remote module has not published Game Jams tables yet */
                            })
                            .subscribe([
                                activeTables.jamEventPublished.where((row) => row.scope.eq('global')),
                            ]);
                    } catch {
                        /* ignore if socket already closed */
                    }
                })
                .subscribe([activeTables.publicJamEventSummaries]);
        };

        c.subscriptionBuilder()
            .onApplied(() => {
                trace('subscription:applied', {
                    tier: 'critical',
                    waitedMs: Math.round((performance.now() - tier1RequestedAt) * 100) / 100,
                });
                if (connInst !== c) return;
                isCriticalSyncDoneRef.current = true;
                syncPermissions(c);
                syncSiteConfig(c);
                syncPublicProfile(c);
                setIsSiteConfigLoaded(true);
                subscribeTier2();
            })
            .onError((ctx) => {
                const error = ctx.event;
                trace('subscription:error', {
                    tier: 'critical',
                    error: error instanceof Error ? `${error.name}: ${error.message}` : String(error),
                });
                if (!isCriticalSyncDoneRef.current) {
                    try {
                        c.disconnect();
                    } catch {
                        /* ignore if the connection is already closed */
                    }
                }
            })
            .subscribe(criticalQueries);
        trace('subscription:requested', {
            mode: 'two-tier',
            identity: currentIdentity.toHexString().slice(0, 12),
            tier1Queries: [
                "site_config WHERE scope = 'global'",
                'profile WHERE id = identity',
                'user_public_profile WHERE id = identity',
                'my_permissions',
                'my_roles',
                'community_banner WHERE is_enabled = true',
                ...(hasAuthToken ? ['my_account'] : []),
            ],
            tier2Queries: [
                "game_stats WHERE scope = 'global'",
                'my_activity',
                'public_patch_note_summaries',
                'my_patch_note_read',
                'public_jam_event_summaries',
                ...(hasAuthToken ? ['my_loot_claims', 'my_loot_media'] : []),
            ],
        });
    }, [onStatEvt, onActivityEvt, onPermissionsEvt, onSiteConfigEvt, onPublicProfileEvt, syncStats, syncActivity, syncPermissions, syncSiteConfig, syncPublicProfile]);

    const myRolesKey = useMemo(
        () => Array.from(myRoles).sort().join('\0'),
        [myRoles]
    );

    // Suscripción reactiva y puntual a `rbac_role` por PK (`slug`) para los roles asignados
    // en `myRoles` (o el rol por defecto `user` para usuarios autenticados sin rol explícito).
    useEffect(() => {
        if (!isConnected || !connInst || !tablesRef) return;
        const activeConn = connInst;
        const effectiveSlugs =
            myRoles.size > 0
                ? myRoles
                : authTokenRef.current
                  ? ['user']
                  : [];
        const roleQueries = buildRbacRoleSubscriptionQueries(tablesRef, effectiveSlugs);
        if (roleQueries.length === 0) return;

        let disposed = false;
        let subHandle: SubscriptionHandle | null = null;
        try {
            subHandle = activeConn
                .subscriptionBuilder()
                .onApplied(() => {
                    if (disposed || connInst !== activeConn) return;
                    syncPermissions(activeConn);
                })
                .onError((ctx) => {
                    if (disposed) return;
                    const error = ctx.event;
                    trace('subscription:rbac-role-error', {
                        error: error instanceof Error ? `${error.name}: ${error.message}` : String(error),
                    });
                })
                .subscribe(roleQueries);
        } catch {
            /* ignore if connection closed before subscribing */
        }

        return () => {
            disposed = true;
            if (subHandle && !subHandle.isEnded()) {
                try {
                    subHandle.unsubscribe();
                } catch {
                    /* ignore if socket already closed */
                }
            }
        };
    }, [isConnected, myRolesKey, syncPermissions]);

    useEffect(() => {
        if (previousSessionSubRef.current !== authSessionSub) {
            previousSessionSubRef.current = authSessionSub;
            connectionGenerationRef.current += 1;
            connectionRetryAttemptRef.current = 0;
            if (connectionRetryTimerRef.current !== null) {
                clearTimeout(connectionRetryTimerRef.current);
                connectionRetryTimerRef.current = null;
            }
        }

        if (isAuthLoading) return;

        // Only tear down the active socket when the actual authenticated user identity (`sub`)
        // changes (login / logout / account switch). Silent OIDC token renewals keep the same
        // `sub` and therefore NEVER disconnect or reset UI state.
        if (connInst && connSessionSub !== authSessionSub) {
            try {
                connInst.disconnect();
            } catch {
                /* ignore if already closed */
            }
            connInst = null;
            connSessionSub = undefined;
            isSetupRef.current = false;
            isCriticalSyncDoneRef.current = false;
            isDeferredSyncDoneRef.current = false;
            setIdentity(null);
            setIsConnected(false);
            batch(() => {
                myActivityMapSignal.value = {};
                for (const sig of myActivitySlugSignals.values()) {
                    if (sig.peek() !== undefined) sig.value = undefined;
                }
            });
            setMyPublicProfile(null);
            setMyPermissions(EMPTY_PERMISSIONS);
            setMyRoles(EMPTY_ROLES);
        }

        trace('provider:effect', {
            hasConnection: !!connInst,
            active: connInst ? connInst.isActive : null,
        });

        if (connInst) {
            if (connInst.isActive && connInst.identity) {
                const h = connInst.identity.toHexString();
                setIdentity(h);
                setIsConnected(true);
                setup(connInst);
            }
            return;
        }

        let cancelled = false;
        const targetAuthToken = authTokenRef.current;
        const targetSessionSub = authSessionSub;
        const scheduleRetry = () => {
            if (cancelled || connectionRetryTimerRef.current !== null) return;
            const attempt = connectionRetryAttemptRef.current;
            const delayMs = getSpacetimeDBRetryDelay(attempt);
            connectionRetryAttemptRef.current += 1;
            trace('conn:retry-scheduled', { attempt: attempt + 1, delayMs });
            connectionRetryTimerRef.current = setTimeout(() => {
                connectionRetryTimerRef.current = null;
                setConnectionRetryTick((tick) => tick + 1);
            }, delayMs);
        };

        const initConnection = async () => {
            if (cancelled || connInst) {
                trace('conn:skipped', { cancelled, hasConnection: !!connInst });
                return;
            }

            // Lazy-load the generated bindings + SDK on idle. Keeping this out
            // of the initial bundle removes ~40 KB of JavaScript from LCP.
            let DbConnectionRuntime: typeof import('./module_bindings').DbConnection;
            try {
                const bindings = await import('./module_bindings');
                DbConnectionRuntime = bindings.DbConnection;
                tablesRef = bindings.tables;
            } catch (err) {
                trace('conn:import-error', {
                    error: err instanceof Error ? `${err.name}: ${err.message}` : String(err),
                });
                scheduleRetry();
                return;
            }

            if (cancelled || connInst) return;

            let storedGuestToken: string | undefined;
            try {
                storedGuestToken = localStorage.getItem(AUTH_TOKEN_KEY) || undefined;
            } catch {
                storedGuestToken = undefined;
            }
            const effectiveToken = targetAuthToken ?? storedGuestToken;

            trace('conn:builder-start', {
                uri: SPACETIMEDB_URI,
                module: MODULE_NAME,
                hasToken: !!effectiveToken,
                authMode: targetAuthToken ? 'spacetimeauth' : 'guest',
            });
            connectionRequestedAt = performance.now();
            const connectionGeneration = ++connectionGenerationRef.current;

            try {
                connSessionSub = targetSessionSub;
                connInst = DbConnectionRuntime.builder()
                    .withUri(SPACETIMEDB_URI)
                    .withDatabaseName(MODULE_NAME)
                    .withToken(effectiveToken)
                    .onConnect((c: DbConnection, id: SdbIdentity, t: string) => {
                        if (connectionGeneration !== connectionGenerationRef.current) return;
                        trace('conn:connected', {
                            identity: id.toHexString().slice(0, 12),
                            msSinceBuilder: Math.round((performance.now() - connectionRequestedAt) * 100) / 100,
                        });
                        hasConnectedOnceRef.current = true;
                        connectionRetryAttemptRef.current = 0;
                        clearedInvalidGuestTokenRef.current = false;
                        retriedOidc401Ref.current = false;
                        if (connectionRetryTimerRef.current !== null) {
                            clearTimeout(connectionRetryTimerRef.current);
                            connectionRetryTimerRef.current = null;
                        }
                        setIdentity(id.toHexString());
                        setIsConnected(true);
                        // Only persist SpacetimeDB's anonymous guest token; OIDC id_tokens live in oidc-client-ts store
                        if (!targetAuthToken) {
                            try {
                                localStorage.setItem(AUTH_TOKEN_KEY, t);
                            } catch {
                                /* ignore restricted/full localStorage so setup(c) always runs */
                            }
                        }
                        setup(c);
                    })
                    .onConnectError((_c, err) => {
                        if (connectionGeneration !== connectionGenerationRef.current) return;
                        trace('conn:error', {
                            error: err instanceof Error ? `${err.name}: ${err.message}` : String(err),
                            msSinceBuilder: Math.round((performance.now() - connectionRequestedAt) * 100) / 100,
                        });
                        console.warn('[SpacetimeDB] Connection failed:', err);
                        connInst = null;
                        connSessionSub = undefined;
                        isSetupRef.current = false;
                        isCriticalSyncDoneRef.current = false;
                        isDeferredSyncDoneRef.current = false;
                        setIsConnected(false);
                        // Preserve last known siteConfig / permissions / profile during transient
                        // reconnects (stale-while-reconnecting) so routes and forms never unmount.

                        // Recover from stale/invalid JWTs (401 Unauthorized) instead of retrying forever.
                        if (effectiveToken && isSpacetimeDBTokenAuthError(err)) {
                            if (targetAuthToken) {
                                if (!retriedOidc401Ref.current) {
                                    retriedOidc401Ref.current = true;
                                    console.warn('[SpacetimeDB] OIDC token rejected (401); renewing session silently before reconnecting.');
                                    void loadAuthModule()
                                        .then(async (authMod) => {
                                            const { user, terminal, needsTopLevelSso } =
                                                await authMod.renewAuthSession({
                                                    allowIframeFallback: false,
                                                    force: true,
                                                });
                                            if (cancelled) return;
                                            if (user?.id_token) {
                                                applyOidcUser(user, authMod);
                                                connectionRetryAttemptRef.current = 0;
                                                setConnectionRetryTick((tick) => tick + 1);
                                            } else if (needsTopLevelSso) {
                                                const redirected =
                                                    await authMod.startSilentSsoRedirect();
                                                if (!redirected && !cancelled) {
                                                    if (terminal) {
                                                        console.warn('[SpacetimeDB] OIDC session expired; falling back to guest.');
                                                        applyOidcUserInfo(null, null);
                                                    } else {
                                                        scheduleRetry();
                                                    }
                                                }
                                            } else if (terminal) {
                                                console.warn('[SpacetimeDB] OIDC session expired terminally; falling back to guest.');
                                                applyOidcUserInfo(null, null);
                                            } else {
                                                scheduleRetry();
                                            }
                                        })
                                        .catch(() => {
                                            if (!cancelled) scheduleRetry();
                                        });
                                    return;
                                }
                                scheduleRetry();
                                return;
                            }
                            if (!clearedInvalidGuestTokenRef.current) {
                                clearedInvalidGuestTokenRef.current = true;
                                console.warn('[SpacetimeDB] Stale guest token rejected (401); clearing token and reconnecting.');
                                try {
                                    localStorage.removeItem(AUTH_TOKEN_KEY);
                                } catch {
                                    /* ignore storage errors */
                                }
                                connectionRetryAttemptRef.current = 0;
                                if (!cancelled) {
                                    setConnectionRetryTick((tick) => tick + 1);
                                }
                                return;
                            }
                        }

                        scheduleRetry();
                    })
                    .onDisconnect(() => {
                        if (connectionGeneration !== connectionGenerationRef.current) return;
                        trace('conn:disconnect', {});
                        connInst = null;
                        connSessionSub = undefined;
                        isCriticalSyncDoneRef.current = false;
                        isDeferredSyncDoneRef.current = false;
                        isSetupRef.current = false;
                        setIsConnected(false);
                        scheduleRetry();
                    })
                    .build();

                trace('conn:build-returned', {
                    msSinceBuilder: Math.round((performance.now() - connectionRequestedAt) * 100) / 100,
                });
            } catch (err) {
                trace('conn:builder-error', {
                    error: err instanceof Error ? `${err.name}: ${err.message}` : String(err),
                });
                console.warn('[SpacetimeDB] Error during builder init:', err);
                connInst = null;
                connSessionSub = undefined;
                scheduleRetry();
            }
        };

        // Connect immediately on login/logout transitions or retries.
        if (hasConnectedOnceRef.current || targetAuthToken || connectionRetryTick > 0) {
            initConnection();
            return () => {
                cancelled = true;
            };
        }

        // Start connecting right after the first paint (~16ms) instead of waiting 1.5–2s on idle,
        // so live site_config, banners, and dynamic sections resolve immediately without blocking LCP.
        const scheduledAt = performance.now();
        const usesRaf = typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function';
        const runInit = () => {
            trace('idle:fire', {
                api: usesRaf ? 'requestAnimationFrame' : 'setTimeout',
                waitedMs: Math.round((performance.now() - scheduledAt) * 100) / 100,
            });
            initConnection();
        };

        const handle = usesRaf ? window.requestAnimationFrame(runInit) : setTimeout(runInit, 0);
        trace('idle:requested', {
            api: usesRaf ? 'requestAnimationFrame' : 'setTimeout',
            timeoutMs: 0,
        });

        return () => {
            cancelled = true;
            trace('idle:cancelled', {
                api: usesRaf ? 'requestAnimationFrame' : 'setTimeout',
                waitedMs: Math.round((performance.now() - scheduledAt) * 100) / 100,
            });
            if (usesRaf) {
                window.cancelAnimationFrame(handle as number);
            } else {
                clearTimeout(handle as ReturnType<typeof setTimeout>);
            }
        };
    }, [setup, isAuthLoading, authSessionSub, connectionRetryTick, applyOidcUser, applyOidcUserInfo]);

    useEffect(() => () => {
        if (connectionRetryTimerRef.current !== null) {
            clearTimeout(connectionRetryTimerRef.current);
            connectionRetryTimerRef.current = null;
        }
        if (typeof cancelAnimationFrame === 'function') {
            if (statRafRef.current !== null) { cancelAnimationFrame(statRafRef.current); statRafRef.current = null; }
            if (activityRafRef.current !== null) { cancelAnimationFrame(activityRafRef.current); activityRafRef.current = null; }
            if (permRafRef.current !== null) { cancelAnimationFrame(permRafRef.current); permRafRef.current = null; }
            if (siteConfigRafRef.current !== null) { cancelAnimationFrame(siteConfigRafRef.current); siteConfigRafRef.current = null; }
            if (profileRafRef.current !== null) { cancelAnimationFrame(profileRafRef.current); profileRafRef.current = null; }
        }
    }, []);

    const isAuthenticated = Boolean(authUser && authToken);

    // Automatically migrate pending guest progress once authenticated connection is active
    useEffect(() => {
        if (!isConnected || !isAuthenticated || !identity || !connInst) return;
        const pending = readPendingGuestClaim();
        if (!pending) return;

        if (pending.guestIdentity === identity) {
            clearPendingGuestClaim();
            return;
        }
        if (claimingGuestRef.current) return;

        claimingGuestRef.current = true;
        const activeConn = connInst;

        (async () => {
            try {
                const { Identity } = await import('spacetimedb');
                await activeConn.reducers.claimGuestProgress({
                    guestId: Identity.fromString(pending.guestIdentity),
                    claimSecret: pending.claimSecret,
                });
                localStorage.removeItem(AUTH_TOKEN_KEY);
            } catch (err) {
                console.warn('[SpacetimeAuth] Could not migrate guest progress:', err);
            } finally {
                clearPendingGuestClaim();
                claimingGuestRef.current = false;
            }
        })();
    }, [isConnected, isAuthenticated, identity]);

    const login = useCallback(async () => {
        if (!isSpacetimeAuthConfigured) {
            setAuthError('SpacetimeAuth aún no está configurado en el cliente (VITE_SPACETIMEAUTH_CLIENT_ID).');
            return;
        }

        setAuthError(null);
        const returnTo =
            typeof window !== 'undefined'
                ? `${window.location.pathname}${window.location.search}`
                : '/';

        if (!isAuthenticated && connInst && identity) {
            const claimSecret = generateClaimSecret();
            savePendingGuestClaim({
                guestIdentity: identity,
                claimSecret,
                returnTo,
            });
            try {
                await connInst.reducers.prepareGuestMigration({ claimSecret });
            } catch (err) {
                console.warn('[SpacetimeAuth] prepareGuestMigration failed, proceeding with login:', err);
            }
        }

        const authMod = await loadAuthModule();
        await authMod.startSpacetimeAuthLogin(returnTo);
    }, [isAuthenticated, identity]);

    const logout = useCallback(async () => {
        setAuthError(null);
        clearPendingGuestClaim();
        const authMod = await loadAuthModule();
        await authMod.clearLocalAuthSession({ explicit: true });
        applyOidcUserInfo(null, null);
    }, [applyOidcUserInfo]);

    const handleCompleteAuthCallback = useCallback(async (): Promise<string> => {
        const authMod = await loadAuthModule();
        const { user, returnTo } = await authMod.completeSpacetimeAuthCallback();
        if (user) {
            applyOidcUser(user, authMod);
        } else {
            applyOidcUserInfo(null, null);
        }
        setAuthError(null);
        return returnTo;
    }, [applyOidcUser, applyOidcUserInfo]);

    const parsedSiteConfig = useMemo(() => {
        const parsedSectionStates = new Map<string, SectionState>();
        const parsedConfigValues = new Map<string, unknown>();
        for (const [key, raw] of Object.entries(siteConfigMap)) {
            parsedSectionStates.set(key, parseSectionState(raw));
            try {
                parsedConfigValues.set(key, JSON.parse(raw));
            } catch {
                /* keep unset so fallback is used */
            }
        }
        return {
            parsedSectionStates,
            parsedConfigValues,
            announcementBanner: parseJsonOrFallback<SpacetimeAnnouncementBannerConfig>(
                siteConfigMap['banner_announcement'],
                DEFAULT_ANNOUNCEMENT_BANNER
            ),
            maintenanceMode: parseJsonOrFallback<SpacetimeMaintenanceModeConfig>(
                siteConfigMap['maintenance_mode'],
                DEFAULT_MAINTENANCE_MODE
            ),
            catalogSyncMeta: parseJsonOrFallback<SpacetimeCatalogSyncMetaConfig>(
                siteConfigMap['catalog_sync_meta'],
                DEFAULT_CATALOG_SYNC_META
            ),
        };
    }, [siteConfigMap]);

    const { canBypassFeatures, isSuperAdminBypass } = useMemo(() => {
        const combinedRoles: string[] = [];
        myRoles.forEach((r) => combinedRoles.push(r));
        if (authUser?.roles) {
            authUser.roles.forEach((r) => combinedRoles.push(r));
        }
        return {
            canBypassFeatures: hasFeatureBypassAccess(combinedRoles, myPermissions),
            isSuperAdminBypass: hasFeatureBypassRole(combinedRoles),
        };
    }, [myRoles, myPermissions, authUser?.roles]);

    const isVisitorPreview = canBypassFeatures && Boolean(visitorPreviewMode);
    const bypassDisabledFeatures = canBypassFeatures && !isVisitorPreview;

    const connectionContextVal = useMemo<SpacetimeConnectionContextType>(
        () => ({
            connection: connInst,
            identity,
            isConnected,
            error: null,
            myPublicProfile,
            isAuthenticated,
            isAuthLoading,
            isAuthConfigured: isSpacetimeAuthConfigured,
            authUser,
            myPermissions,
            myRoles,
            visitorPreviewMode,
            setVisitorPreviewMode,
            authError,
            login,
            logout,
            completeAuthCallback: handleCompleteAuthCallback,
        }),
        [
            identity,
            isConnected,
            myPublicProfile,
            isAuthenticated,
            isAuthLoading,
            authUser,
            myPermissions,
            myRoles,
            visitorPreviewMode,
            setVisitorPreviewMode,
            authError,
            login,
            logout,
            handleCompleteAuthCallback,
        ]
    );

    const siteConfigContextVal = useMemo<SpacetimeSiteConfigContextType>(
        () => ({
            siteConfigMap,
            isSiteConfigLoaded,
            parsedSectionStates: parsedSiteConfig.parsedSectionStates,
            parsedConfigValues: parsedSiteConfig.parsedConfigValues,
            announcementBanner: parsedSiteConfig.announcementBanner,
            maintenanceMode: parsedSiteConfig.maintenanceMode,
            catalogSyncMeta: parsedSiteConfig.catalogSyncMeta,
            canBypassFeatures,
            isSuperAdminBypass,
            isVisitorPreview,
            bypassDisabledFeatures,
            setVisitorPreviewMode,
        }),
        [
            siteConfigMap,
            isSiteConfigLoaded,
            parsedSiteConfig,
            canBypassFeatures,
            isSuperAdminBypass,
            isVisitorPreview,
            bypassDisabledFeatures,
            setVisitorPreviewMode,
        ]
    );

    // Lazy signal getters for gameStatsMap & myActivityMap:
    // Consumers of useSpacetimeDB() that do NOT read these properties never subscribe
    // to stats/activity ticks and never re-render when hearts/visits change.
    const val = useMemo<SpacetimeDBContextType>(
        () => ({
            connection: connInst,
            identity,
            isConnected,
            isSiteConfigLoaded,
            error: null,
            get gameStatsMap() {
                return gameStatsMapSignal.value;
            },
            get myActivityMap() {
                return myActivityMapSignal.value;
            },
            myPublicProfile,
            isAuthenticated,
            isAuthLoading,
            isAuthConfigured: isSpacetimeAuthConfigured,
            authUser,
            myPermissions,
            myRoles,
            siteConfigMap,
            visitorPreviewMode,
            setVisitorPreviewMode,
            authError,
            login,
            logout,
            completeAuthCallback: handleCompleteAuthCallback,
        }),
        [
            identity,
            isConnected,
            isSiteConfigLoaded,
            myPublicProfile,
            isAuthenticated,
            isAuthLoading,
            authUser,
            myPermissions,
            myRoles,
            siteConfigMap,
            visitorPreviewMode,
            setVisitorPreviewMode,
            authError,
            login,
            logout,
            handleCompleteAuthCallback,
        ]
    );

    return (
        <SpacetimeConnectionContext.Provider value={connectionContextVal}>
            <SpacetimeSiteConfigContext.Provider value={siteConfigContextVal}>
                <SpacetimeDBContext.Provider value={val}>{children}</SpacetimeDBContext.Provider>
            </SpacetimeSiteConfigContext.Provider>
        </SpacetimeConnectionContext.Provider>
    );
};

export const useSpacetimeDB = () => useContext(SpacetimeDBContext);
export const useSpacetimeConnection = () => useContext(SpacetimeConnectionContext);
export const useSpacetimeSiteConfig = () => useContext(SpacetimeSiteConfigContext);

/**
 * Granular per-slug subscription for GameCard / GameList / GameDetail.
 * Subscribes ONLY to this slug's stats & activity signals and connection status.
 */
export function useGameStatsForSlug(slug: string) {
    const { connection, isConnected, identity, error } = useContext(SpacetimeConnectionContext);
    const stats = slug ? getGameStatsSignal(slug).value : undefined;
    const activity = slug ? getMyActivitySignal(slug).value : undefined;
    return {
        connection,
        isConnected,
        identity,
        error,
        stats,
        activity,
    };
}
