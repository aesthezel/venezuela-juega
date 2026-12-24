import { createContext } from 'preact';
import { ComponentChildren } from 'preact';
import { useContext, useEffect, useState, useMemo, useCallback, useRef } from 'preact/hooks';
import type { User } from 'oidc-client-ts';
import type { DbConnection, SubscriptionHandle } from './module_bindings';
import {
    SPACETIMEDB_URI,
    MODULE_NAME,
    AUTH_TOKEN_KEY,
    isSpacetimeAuthConfigured,
} from './config';
import { FRONTEND_SITE_CONFIG_KEYS } from './useSiteConfig';
import {
    AUTH_EXPLICIT_LOGOUT_KEY,
    AUTH_RENEW_LEAD_TIME_SECONDS,
    AuthUserInfo,
    clearLocalAuthSession,
    clearPendingGuestClaim,
    completeSpacetimeAuthCallback,
    extractAuthUserInfo,
    generateClaimSecret,
    getOidcUserStorageKey,
    getStoredAuthUser,
    getUserManager,
    hasExplicitlyLoggedOut,
    readPendingGuestClaim,
    recordSessionActivity,
    renewAuthSession,
    savePendingGuestClaim,
    startSpacetimeAuthLogin,
} from './auth';
import { generateSlug } from '@/utils/gameUtils';
import { trace, traceTableCounts, measureSync, countEvent } from './debug/sdbTrace';
import { getSpacetimeDBRetryDelay, isSpacetimeDBTokenAuthError } from './connectionRetry';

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

const EMPTY_PERMISSIONS = new Set<string>();
const EMPTY_ROLES = new Set<string>();
const VISITOR_PREVIEW_STORAGE_KEY = 'vj_visitor_preview_mode';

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
 * Construye las consultas iniciales del frontend usando vistas e índices/PKs:
 * - `my_activity` es una vista ya acotada por `ctx.sender` (sin `.where(playerId)` redundante).
 * - `site_config` se suscribe por PK (`key`) para las claves exactas consumidas en el frontend.
 * - `rbac_role` se suscribe aparte solo para los slugs presentes en `myRoles`.
 */
export function buildCoreSubscriptionQueries(
    tables: TablesModule,
    currentIdentity: NonNullable<DbConnection['identity']>,
    hasAuthToken: boolean
) {
    return [
        tables.game_stats.where((row) => row.scope.eq('global')),
        tables.my_activity,
        tables.profile.where((row) => row.id.eq(currentIdentity)),
        tables.userPublicProfile.where((row) => row.id.eq(currentIdentity)),
        tables.myPermissions,
        tables.myRoles,
        tables.patchNote.where((row) => row.status.eq('published')),
        tables.myPatchNoteRead,
        tables.communityBanner.where((row) => row.isEnabled.eq(true)),
        ...FRONTEND_SITE_CONFIG_KEYS.map((key) => tables.siteConfig.where((row) => row.key.eq(key))),
        ...(hasAuthToken
            ? [
                  tables.myAccount,
                  tables.myLootClaims,
                  tables.myLootMedia,
                  tables.myDeveloperAssignments,
                  tables.myDeveloperClaims,
                  tables.myDeveloperEditRequests,
                  tables.myDeveloperStudioMemberships,
                  tables.myDeveloperStudios,
                  tables.myDeveloperStudioGames,
              ]
            : []),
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
    const [identity, setIdentity] = useState<string | null>(null);
    const [isConnected, setIsConnected] = useState(false);
    const [isSiteConfigLoaded, setIsSiteConfigLoaded] = useState(false);
    const [connectionRetryTick, setConnectionRetryTick] = useState(0);
    const [gameStatsMap, setGameStatsMap] = useState<Record<string, GameStats>>({});
    const [myActivityMap, setMyActivityMap] = useState<Record<string, MyActivity>>({});
    const [myPublicProfile, setMyPublicProfile] = useState<MyPublicProfile | null>(null);
    const [myPermissions, setMyPermissions] = useState<Set<string>>(EMPTY_PERMISSIONS);
    const [myRoles, setMyRoles] = useState<Set<string>>(EMPTY_ROLES);
    const [siteConfigMap, setSiteConfigMap] = useState<Record<string, string>>({});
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
    const [isAuthLoading, setIsAuthLoading] = useState<boolean>(isSpacetimeAuthConfigured);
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

    const applyOidcUser = useCallback((user: User | null) => {
        const info = extractAuthUserInfo(user);
        if (info && user?.id_token) {
            authTokenRef.current = user.id_token;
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
            setAuthToken((prev) => (prev === user.id_token ? prev : user.id_token!));
        } else {
            authTokenRef.current = null;
            setAuthUser(null);
            setAuthToken(null);
        }
    }, []);

    // Initialize OIDC session from persistent storage & listen to token lifecycle events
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
        const manager = getUserManager();
        const isInteractiveCallback =
            typeof window !== 'undefined' && window.location.pathname === '/auth/callback';

        if (isInteractiveCallback) {
            // Avoid racing AuthCallbackPage's signinRedirectCallback(), but STILL attach
            // lifecycle/resume/storage listeners so the SPA tab stays protected after route().
            setIsAuthLoading(false);
        } else {
            getStoredAuthUser()
                .then((user) => {
                    if (!mounted) return;
                    applyOidcUser(user);
                })
                .finally(() => {
                    if (mounted) setIsAuthLoading(false);
                });
        }

        if (!manager) return () => { mounted = false; };

        const handleUserLoaded = (user: User) => {
            if (!mounted) return;
            recordSessionActivity(user);
            retriedOidc401Ref.current = false;
            applyOidcUser(user);
            setAuthError(null);
        };
        const handleUserUnloaded = () => {
            if (!mounted) return;
            applyOidcUser(null);
        };
        const handleTokenExpired = () => {
            if (!mounted || hasExplicitlyLoggedOut()) return;
            renewAuthSession({ allowIframeFallback: true })
                .then(({ user, terminal }) => {
                    if (!mounted) return;
                    if (user) {
                        applyOidcUser(user);
                        setAuthError(null);
                    } else if (terminal) {
                        applyOidcUser(null);
                    }
                    // On transient network/timeout failures, keep current session state so
                    // tab resume / online events recover automatically without dropping login.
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
                        // Recover automatically from cache / IdP cookie if session was retained (<7d).
                        return getStoredAuthUser().then((recovered) => {
                            if (mounted && recovered) {
                                applyOidcUser(recovered);
                                setAuthError(null);
                            }
                        });
                    }
                    const expiresIn =
                        typeof current.expires_in === 'number' ? current.expires_in : Infinity;
                    if (
                        current.expired ||
                        !current.id_token ||
                        expiresIn <= AUTH_RENEW_LEAD_TIME_SECONDS
                    ) {
                        return renewAuthSession({ allowIframeFallback: true }).then(
                            ({ user, terminal }) => {
                                if (!mounted) return;
                                if (user) {
                                    applyOidcUser(user);
                                    setAuthError(null);
                                } else if (terminal) {
                                    applyOidcUser(null);
                                }
                            }
                        );
                    }
                    // Sync token if another tab renewed it while this tab was backgrounded.
                    applyOidcUser(current);
                })
                .catch(() => {
                    /* keep current state on transient resume check errors */
                });
        };

        const oidcStorageKey = getOidcUserStorageKey();
        const handleStorageChange = (event: StorageEvent) => {
            if (!mounted) return;
            if (event.key === AUTH_EXPLICIT_LOGOUT_KEY && event.newValue === '1') {
                applyOidcUser(null);
                return;
            }
            if (event.key === oidcStorageKey || event.key === null) {
                manager
                    .getUser()
                    .then((updated) => {
                        if (!mounted) return;
                        if (updated && !updated.expired && updated.id_token) {
                            applyOidcUser(updated);
                        } else if (hasExplicitlyLoggedOut()) {
                            applyOidcUser(null);
                        }
                    })
                    .catch(() => {
                        /* ignore storage sync error */
                    });
            }
        };

        manager.events.addUserLoaded(handleUserLoaded);
        manager.events.addUserUnloaded(handleUserUnloaded);
        manager.events.addAccessTokenExpired(handleTokenExpired);
        manager.events.addSilentRenewError(handleSilentRenewError);

        if (typeof document !== 'undefined') {
            document.addEventListener('visibilitychange', checkSessionOnResume);
        }
        if (typeof window !== 'undefined') {
            window.addEventListener('online', checkSessionOnResume);
            window.addEventListener('focus', checkSessionOnResume);
            window.addEventListener('storage', handleStorageChange);
        }

        return () => {
            mounted = false;
            manager.events.removeUserLoaded(handleUserLoaded);
            manager.events.removeUserUnloaded(handleUserUnloaded);
            manager.events.removeAccessTokenExpired(handleTokenExpired);
            manager.events.removeSilentRenewError(handleSilentRenewError);
            if (typeof document !== 'undefined') {
                document.removeEventListener('visibilitychange', checkSessionOnResume);
            }
            if (typeof window !== 'undefined') {
                window.removeEventListener('online', checkSessionOnResume);
                window.removeEventListener('focus', checkSessionOnResume);
                window.removeEventListener('storage', handleStorageChange);
            }
        };
    }, [applyOidcUser]);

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

        setMyActivityMap((prev) => (areActivityMapsEqual(prev, result.out) ? prev : result.out));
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

        setGameStatsMap((prev) => (areGameStatsEqual(prev, result.out) ? prev : result.out));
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
    // Set to true only inside onApplied, once the full initial state has arrived.
    const isInitialSyncDoneRef = useRef(false);

    const onStatEvt = useCallback(() => {
        countEvent('callbacks:game_stats');
        if (!isInitialSyncDoneRef.current) return; // Block RAF during initial snapshot
        if (statRafRef.current) return; // Already scheduled for this frame
        statRafRef.current = requestAnimationFrame(() => {
            statRafRef.current = null;
            if (connInst) syncStats(connInst);
        });
    }, [syncStats]);

    const onActivityEvt = useCallback(() => {
        countEvent('callbacks:my_activity');
        if (!isInitialSyncDoneRef.current) return; // Block RAF during initial snapshot
        if (activityRafRef.current) return;
        activityRafRef.current = requestAnimationFrame(() => {
            activityRafRef.current = null;
            if (connInst) syncActivity(connInst);
        });
    }, [syncActivity]);

    const onPermissionsEvt = useCallback(() => {
        if (!isInitialSyncDoneRef.current) return;
        if (permRafRef.current) return;
        permRafRef.current = requestAnimationFrame(() => {
            permRafRef.current = null;
            if (connInst) syncPermissions(connInst);
        });
    }, [syncPermissions]);

    const onSiteConfigEvt = useCallback(() => {
        if (!isInitialSyncDoneRef.current) return;
        if (siteConfigRafRef.current) return;
        siteConfigRafRef.current = requestAnimationFrame(() => {
            siteConfigRafRef.current = null;
            if (connInst) syncSiteConfig(connInst);
        });
    }, [syncSiteConfig]);

    const onPublicProfileEvt = useCallback(() => {
        if (!isInitialSyncDoneRef.current) return;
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

        // onApplied fires once when the full initial snapshot has been processed.
        // This is the single safe moment to do the first bulk state sync,
        // replacing the blind setTimeout(500) that could race with the snapshot arrival.
        const requestedAt = performance.now();
        const queries = buildCoreSubscriptionQueries(
            tablesRef,
            currentIdentity,
            Boolean(authTokenRef.current)
        );

        c.subscriptionBuilder()
            .onApplied(() => {
                trace('subscription:applied', {
                    waitedMs: Math.round((performance.now() - requestedAt) * 100) / 100,
                });
                if (connInst !== c) return;
                traceTableCounts('subscription:snapshot', c.db, [
                    'game_stats', 'profile', 'my_activity',
                ]);
                isInitialSyncDoneRef.current = true;
                syncStats(c);
                syncActivity(c);
                syncPermissions(c);
                syncSiteConfig(c);
                syncPublicProfile(c);
                setIsSiteConfigLoaded(true);
            })
            .onError((ctx) => {
                const error = ctx.event;
                trace('subscription:error', {
                    error: error instanceof Error ? `${error.name}: ${error.message}` : String(error),
                });
                if (!isInitialSyncDoneRef.current) {
                    try {
                        c.disconnect();
                    } catch {
                        /* ignore if the connection is already closed */
                    }
                }
            })
            .subscribe(queries);
        trace('subscription:requested', {
            mode: 'targeted',
            identity: currentIdentity.toHexString().slice(0, 12),
            queries: [
                "game_stats WHERE scope = 'global'",
                'my_activity',
                'profile WHERE id = identity',
                'user_public_profile WHERE id = identity',
                'my_permissions',
                'my_roles',
                'community_banner WHERE is_enabled = true',
                `site_config (${FRONTEND_SITE_CONFIG_KEYS.length} PK keys)`,
                ...(authTokenRef.current ? ['my_account', 'my_loot_claims'] : []),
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
            isInitialSyncDoneRef.current = false;
            setIdentity(null);
            setIsConnected(false);
            setMyActivityMap({});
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
                        isInitialSyncDoneRef.current = false;
                        setIsConnected(false);
                        // Preserve last known siteConfig / permissions / profile during transient
                        // reconnects (stale-while-reconnecting) so routes and forms never unmount.

                        // Recover from stale/invalid JWTs (401 Unauthorized) instead of retrying forever.
                        if (effectiveToken && isSpacetimeDBTokenAuthError(err)) {
                            if (targetAuthToken) {
                                if (!retriedOidc401Ref.current) {
                                    retriedOidc401Ref.current = true;
                                    console.warn('[SpacetimeDB] OIDC token rejected (401); renewing session silently before reconnecting.');
                                    void renewAuthSession({ allowIframeFallback: true, force: true })
                                        .then(({ user, terminal }) => {
                                            if (cancelled) return;
                                            if (user?.id_token) {
                                                applyOidcUser(user);
                                                connectionRetryAttemptRef.current = 0;
                                                setConnectionRetryTick((tick) => tick + 1);
                                            } else if (terminal) {
                                                console.warn('[SpacetimeDB] OIDC session expired terminally; falling back to guest.');
                                                applyOidcUser(null);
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
                        isInitialSyncDoneRef.current = false;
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

        // Connect immediately on login/logout transitions; defer initial guest/cold load on idle for LCP
        if (hasConnectedOnceRef.current || targetAuthToken || connectionRetryTick > 0) {
            initConnection();
            return () => {
                cancelled = true;
            };
        }

        // Defer WebSocket connection so it does not compete with initial paint / LCP
        const idleCallback = typeof window !== 'undefined' && (window as any).requestIdleCallback;
        const cancelIdle = typeof window !== 'undefined' && (window as any).cancelIdleCallback;
        const scheduledAt = performance.now();
        const usesIdle = typeof idleCallback === 'function';
        const runInit = () => {
            trace('idle:fire', {
                api: usesIdle ? 'requestIdleCallback' : 'setTimeout',
                waitedMs: Math.round((performance.now() - scheduledAt) * 100) / 100,
            });
            initConnection();
        };

        const handle = usesIdle
            ? idleCallback(runInit, { timeout: 2000 })
            : setTimeout(runInit, 1500);
        trace('idle:requested', {
            api: usesIdle ? 'requestIdleCallback' : 'setTimeout',
            timeoutMs: usesIdle ? 2000 : 1500,
        });

        return () => {
            cancelled = true;
            trace('idle:cancelled', {
                api: usesIdle ? 'requestIdleCallback' : 'setTimeout',
                waitedMs: Math.round((performance.now() - scheduledAt) * 100) / 100,
            });
            if (typeof cancelIdle === 'function') {
                cancelIdle(handle);
            } else {
                clearTimeout(handle);
            }
        };
    }, [setup, isAuthLoading, authSessionSub, connectionRetryTick, applyOidcUser]);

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

        await startSpacetimeAuthLogin(returnTo);
    }, [isAuthenticated, identity]);

    const logout = useCallback(async () => {
        setAuthError(null);
        clearPendingGuestClaim();
        await clearLocalAuthSession({ explicit: true });
        setAuthUser(null);
        setAuthToken(null);
    }, []);

    const handleCompleteAuthCallback = useCallback(async (): Promise<string> => {
        const { user, returnTo } = await completeSpacetimeAuthCallback();
        applyOidcUser(user);
        setAuthError(null);
        return returnTo;
    }, [applyOidcUser]);

    const val = useMemo(
        () => ({
            connection: connInst,
            identity,
            isConnected,
            isSiteConfigLoaded,
            error: null,
            gameStatsMap,
            myActivityMap,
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
            gameStatsMap,
            myActivityMap,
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

    return <SpacetimeDBContext.Provider value={val}>{children}</SpacetimeDBContext.Provider>;
};

export const useSpacetimeDB = () => useContext(SpacetimeDBContext);
