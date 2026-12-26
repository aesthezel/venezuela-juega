import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { useSpacetimeDB } from '@/spacetimedb/SpacetimeDBProvider';
import { tables } from '@/spacetimedb/module_bindings';
import type { DbConnection, SubscriptionHandle } from '@/spacetimedb/module_bindings';
import {
    BLOG_PERMISSIONS,
    BlogActivityView,
    BlogContentDocument,
    BlogPostStatsView,
    BlogPostView,
    BlogStatus,
    PublicProfileView,
    estimateBlogReadingTime,
    microsToMs,
    parseBlogContent,
    parseMetadataJson,
    parseSocialsJson,
    parseStringArrayJson,
    serializeBlogContent,
} from '../types';

function identityHex(id: unknown): string {
    if (!id) return '';
    if (typeof id === 'string') return id;
    if (typeof (id as { toHexString?: () => string }).toHexString === 'function') {
        return (id as { toHexString: () => string }).toHexString();
    }
    return String(id);
}

const EMPTY_BLOG_CONTENT: BlogContentDocument = { version: 1, blocks: [] };

function mapBlogPost(row: any): BlogPostView {
    const content = parseBlogContent(String(row.contentJson ?? ''));
    const statusRaw = String(row.status ?? 'draft');
    const status: BlogStatus =
        statusRaw === 'published' || statusRaw === 'archived' ? statusRaw : 'draft';
    const idBigInt = typeof row.id === 'bigint' ? row.id : BigInt(row.id ?? 0);

    return {
        id: idBigInt.toString(),
        idBigInt,
        slug: String(row.slug ?? ''),
        authorId: identityHex(row.authorId),
        title: String(row.title ?? ''),
        excerpt: String(row.excerpt ?? ''),
        coverImage: String(row.coverImage ?? ''),
        category: String(row.category ?? 'general'),
        tags: parseStringArrayJson(String(row.tagsJson ?? '[]')),
        status,
        content,
        hasFullContent: true,
        createdAt: microsToMs(row.createdAt),
        updatedAt: microsToMs(row.updatedAt),
        publishedAt: microsToMs(row.publishedAt),
        readingTimeMinutes: estimateBlogReadingTime(content),
    };
}

function mapBlogPostSummary(row: any): BlogPostView {
    const statusRaw = String(row.status ?? 'published');
    const status: BlogStatus =
        statusRaw === 'published' || statusRaw === 'archived' ? statusRaw : 'draft';
    const idBigInt = typeof row.id === 'bigint' ? row.id : BigInt(row.id ?? 0);
    const readingTimeMinutes = Math.max(1, Number(row.readingTimeMinutes ?? 1));

    return {
        id: idBigInt.toString(),
        idBigInt,
        slug: String(row.slug ?? ''),
        authorId: identityHex(row.authorId),
        title: String(row.title ?? ''),
        excerpt: String(row.excerpt ?? ''),
        coverImage: String(row.coverImage ?? ''),
        category: String(row.category ?? 'general'),
        tags: parseStringArrayJson(String(row.tagsJson ?? '[]')),
        status,
        content: EMPTY_BLOG_CONTENT,
        hasFullContent: false,
        createdAt: microsToMs(row.createdAt),
        updatedAt: microsToMs(row.updatedAt),
        publishedAt: microsToMs(row.publishedAt),
        readingTimeMinutes,
    };
}

function mapStats(row: any): BlogPostStatsView {
    const postId = (typeof row.postId === 'bigint' ? row.postId : BigInt(row.postId ?? 0)).toString();
    return {
        postId,
        totalLikes: Number(row.totalLikes ?? 0n),
        totalSaves: Number(row.totalSaves ?? 0n),
        totalComments: Number(row.totalComments ?? 0n),
        totalViews: Number(row.totalViews ?? 0n),
    };
}

function mapPublicProfile(row: any): PublicProfileView {
    return {
        id: identityHex(row.id),
        handle: String(row.handle ?? ''),
        displayName: String(row.displayName ?? ''),
        avatarUrl: String(row.avatarUrl ?? ''),
        bio: String(row.bio ?? ''),
        roleLabel: String(row.roleLabel ?? ''),
        socials: parseSocialsJson(String(row.socialsJson ?? '[]')),
        metadata: parseMetadataJson(String(row.metadataJson ?? '{}')),
        createdAt: microsToMs(row.createdAt),
        updatedAt: microsToMs(row.updatedAt),
    };
}

function mapActivity(row: any): BlogActivityView {
    return {
        id: String(row.id ?? ''),
        postId: (typeof row.postId === 'bigint' ? row.postId : BigInt(row.postId ?? 0)).toString(),
        hasLiked: Boolean(row.hasLiked),
        isSaved: Boolean(row.isSaved),
        updatedAt: microsToMs(row.updatedAt),
    };
}

interface FeedSnapshot {
    posts: BlogPostView[];
    statsByPostId: Record<string, BlogPostStatsView>;
    profilesById: Record<string, PublicProfileView>;
    myActivityByPostId: Record<string, BlogActivityView>;
    enabledPermissions: Set<string>;
}

const EMPTY_SNAPSHOT: FeedSnapshot = {
    posts: [],
    statsByPostId: {},
    profilesById: {},
    myActivityByPostId: {},
    enabledPermissions: new Set<string>(),
};

function readFeedFromCache(conn: DbConnection): FeedSnapshot {
    const postsByIdMap = new Map<string, BlogPostView>();

    // 1. Seed published posts from lightweight summary view (zero `content_json` parsing)
    const dbAny = conn.db as unknown as {
        publicBlogPostSummaries?: { iter(): Iterable<unknown> };
    };
    if (dbAny.publicBlogPostSummaries) {
        for (const row of dbAny.publicBlogPostSummaries.iter()) {
            const summary = mapBlogPostSummary(row);
            postsByIdMap.set(summary.id, summary);
        }
    }

    // 2. Overlay full `blog_post` rows (active detail/editor post, drafts, or fallback)
    for (const row of conn.db.blogPost.iter()) {
        const full = mapBlogPost(row);
        postsByIdMap.set(full.id, full);
    }

    const posts = Array.from(postsByIdMap.values());
    // Orden determinista por publishedAt/createdAt descendente (nunca por autoInc id)
    posts.sort((a, b) => (b.publishedAt || b.createdAt) - (a.publishedAt || a.createdAt));

    const statsByPostId: Record<string, BlogPostStatsView> = {};
    for (const row of conn.db.blogPostStats.iter()) {
        const s = mapStats(row);
        statsByPostId[s.postId] = s;
    }

    const profilesById: Record<string, PublicProfileView> = {};
    for (const row of conn.db.userPublicProfile.iter()) {
        const p = mapPublicProfile(row);
        if (p.id) profilesById[p.id] = p;
    }

    const myActivityByPostId: Record<string, BlogActivityView> = {};
    for (const row of conn.db.myBlogActivity.iter()) {
        const a = mapActivity(row);
        myActivityByPostId[a.postId] = a;
    }

    const enabledPermissions = new Set<string>();
    for (const row of conn.db.myPermissions.iter()) {
        if (row.enabled && row.permission) {
            enabledPermissions.add(String(row.permission));
        }
    }

    return {
        posts,
        statsByPostId,
        profilesById,
        myActivityByPostId,
        enabledPermissions,
    };
}

export interface UpsertPostInput {
    slug: string;
    title: string;
    excerpt: string;
    coverImage: string;
    category: string;
    tags: string[];
    status: BlogStatus;
    content: BlogContentDocument;
}

export interface UpsertProfileInput {
    handle: string;
    displayName: string;
    avatarUrl: string;
    bio: string;
    roleLabel: string;
    socialsJson: string;
    metadataJson: string;
}

export interface BlogPostQueryOptions {
    currentIdentity: DbConnection['identity'] | null;
    isAuthenticated: boolean;
    canEditAny: boolean;
}

/**
 * Construye suscripciones indexadas para `blog_post` usando `blog_post_status_idx` y `blog_post_author_idx`:
 * - Todos los visitantes: artículos `published`.
 * - Editores globales (`blog_edit_any_post`): además `draft` y `archived`.
 * - Usuarios autenticados sin permiso global: sus propios artículos por `author_id` (incluye borradores propios).
 */
export function buildBlogPostSubscriptionQueries(
    blogPostTable: typeof tables.blogPost,
    { currentIdentity, isAuthenticated, canEditAny }: BlogPostQueryOptions
) {
    const queries = [blogPostTable.where((row) => row.status.eq('published'))];
    if (canEditAny) {
        queries.push(
            blogPostTable.where((row) => row.status.eq('draft')),
            blogPostTable.where((row) => row.status.eq('archived'))
        );
    } else if (isAuthenticated && currentIdentity) {
        queries.push(blogPostTable.where((row) => row.authorId.eq(currentIdentity)));
    }
    return queries;
}

export interface BlogSummaryQueryOptions extends BlogPostQueryOptions {
    /** Slug o ID numérico del artículo activo cuyo `content_json` completo sí debe cargarse. */
    fullPostSlug?: string;
}

/**
 * Construye suscripciones ligeras usando `public_blog_post_summaries` para artículos
 * publicados (sin `content_json`) y cargando el cuerpo completo únicamente para:
 * - el artículo activo (`fullPostSlug`, en detalle/editor)
 * - borradores/archivados (editores globales) o propios (autores autenticados).
 */
export function buildBlogPostSummarySubscriptionQueries(
    tablesMod: Pick<typeof tables, 'publicBlogPostSummaries' | 'blogPost'>,
    { currentIdentity, isAuthenticated, canEditAny, fullPostSlug }: BlogSummaryQueryOptions
) {
    const queries: any[] = [tablesMod.publicBlogPostSummaries];
    if (canEditAny) {
        queries.push(
            tablesMod.blogPost.where((row) => row.status.eq('draft')),
            tablesMod.blogPost.where((row) => row.status.eq('archived'))
        );
    } else if (isAuthenticated && currentIdentity) {
        queries.push(tablesMod.blogPost.where((row) => row.authorId.eq(currentIdentity)));
    }

    const trimmedSlug = fullPostSlug?.trim();
    if (trimmedSlug) {
        queries.push(tablesMod.blogPost.where((row) => row.slug.eq(trimmedSlug)));
        if (/^\d+$/.test(trimmedSlug)) {
            try {
                const numericId = BigInt(trimmedSlug);
                queries.push(tablesMod.blogPost.where((row) => row.id.eq(numericId)));
            } catch {
                /* ignore invalid bigint */
            }
        }
    }
    return queries;
}

/**
 * Hook reactivo principal para el sistema de Blog + Perfiles Públicos + Permisos.
 *
 * - Suscripción bajo demanda: solo se activa cuando un componente del blog está montado.
 * - RAF Batching + `isInitialSyncDoneRef`: evita tormentas de re-renders durante el snapshot inicial.
 * - Limpieza determinista de listeners, RAF y suscripción al desmontar.
 */
export interface UseBlogFeedOptions {
    /** Suscripción liviana solo a resúmenes de artículos publicados (ideal para HomeHub). */
    publicPostsOnly?: boolean;
    /** Usa `public_blog_post_summaries` en lugar de descargar `content_json` de todos los publicados. */
    summaryOnly?: boolean;
    /** Cuando `summaryOnly` es true, descarga además el `content_json` completo de este slug/id puntual. */
    fullPostSlug?: string;
}

export function useBlogFeed(options?: UseBlogFeedOptions) {
    const publicPostsOnly = Boolean(options?.publicPostsOnly);
    const summaryOnly = Boolean(options?.summaryOnly);
    const fullPostSlug = options?.fullPostSlug?.trim() || undefined;
    const { connection, identity, isConnected, isAuthenticated, myPermissions } = useSpacetimeDB();
    const canEditAny = !publicPostsOnly && myPermissions.has(BLOG_PERMISSIONS.BLOG_EDIT_ANY_POST);
    const [snapshot, setSnapshot] = useState<FeedSnapshot>(EMPTY_SNAPSHOT);
    const [isLoading, setIsLoading] = useState(true);
    const [subError, setSubError] = useState<string | null>(null);

    const isInitialSyncDoneRef = useRef(false);
    const rafRef = useRef<number | null>(null);

    useEffect(() => {
        if (!connection || !isConnected) {
            // Stale-While-Reconnecting: keep cached posts visible during transient disconnects.
            return;
        }

        let disposed = false;
        isInitialSyncDoneRef.current = false;
        setSubError(null);

        const flushSync = () => {
            if (disposed) return;
            setSnapshot(readFeedFromCache(connection));
        };

        const scheduleSync = () => {
            if (disposed || !isInitialSyncDoneRef.current) return;
            if (rafRef.current !== null) return;
            rafRef.current = window.requestAnimationFrame(() => {
                rafRef.current = null;
                flushSync();
            });
        };

        const db = connection.db as unknown as Record<string, any>;
        const summaryTable = db.publicBlogPostSummaries;
        const watchedTables = publicPostsOnly
            ? [db.blogPost, ...(summaryTable ? [summaryTable] : [])]
            : [
                  db.blogPost,
                  ...(summaryTable ? [summaryTable] : []),
                  db.blogPostStats,
                  db.userPublicProfile,
                  db.myBlogActivity,
                  db.myPermissions,
              ];

        for (const tbl of watchedTables) {
            tbl.onInsert(scheduleSync);
            tbl.onUpdate(scheduleSync);
            tbl.onDelete(scheduleSync);
        }

        const useSummaryView = publicPostsOnly || summaryOnly;
        const primarySubQueries = publicPostsOnly
            ? [tables.publicBlogPostSummaries]
            : useSummaryView
              ? [
                    ...buildBlogPostSummarySubscriptionQueries(tables, {
                        currentIdentity: connection.identity ?? null,
                        isAuthenticated,
                        canEditAny,
                        fullPostSlug,
                    }),
                    tables.blogPostStats,
                    tables.userPublicProfile,
                    tables.myBlogActivity,
                ]
              : [
                    ...buildBlogPostSubscriptionQueries(tables.blogPost, {
                        currentIdentity: connection.identity ?? null,
                        isAuthenticated,
                        canEditAny,
                    }),
                    tables.blogPostStats,
                    tables.userPublicProfile,
                    tables.myBlogActivity,
                ];

        const fallbackSubQueries = publicPostsOnly
            ? [tables.blogPost.where((row) => row.status.eq('published'))]
            : [
                  ...buildBlogPostSubscriptionQueries(tables.blogPost, {
                      currentIdentity: connection.identity ?? null,
                      isAuthenticated,
                      canEditAny,
                  }),
                  tables.blogPostStats,
                  tables.userPublicProfile,
                  tables.myBlogActivity,
              ];

        let subHandle: SubscriptionHandle | null = null;
        let fallbackSubHandle: SubscriptionHandle | null = null;

        try {
            subHandle = connection
                .subscriptionBuilder()
                .onApplied(() => {
                    if (disposed) return;
                    isInitialSyncDoneRef.current = true;
                    flushSync();
                    setIsLoading(false);
                })
                .onError((ctx) => {
                    if (disposed) return;
                    if (useSummaryView && !fallbackSubHandle) {
                        // Graceful fallback if remote SpacetimeDB module hasn't published
                        // `public_blog_post_summaries` yet.
                        try {
                            fallbackSubHandle = connection
                                .subscriptionBuilder()
                                .onApplied(() => {
                                    if (disposed) return;
                                    isInitialSyncDoneRef.current = true;
                                    flushSync();
                                    setIsLoading(false);
                                })
                                .onError((fallbackCtx) => {
                                    if (disposed) return;
                                    const err = fallbackCtx.event;
                                    setSubError(err instanceof Error ? err.message : String(err));
                                    setIsLoading(false);
                                })
                                .subscribe(fallbackSubQueries);
                            return;
                        } catch {
                            /* fall through to report error */
                        }
                    }
                    const err = ctx.event;
                    setSubError(err instanceof Error ? err.message : String(err));
                    setIsLoading(false);
                })
                .subscribe(primarySubQueries);
        } catch (err) {
            setSubError(err instanceof Error ? err.message : String(err));
            setIsLoading(false);
        }

        return () => {
            disposed = true;
            isInitialSyncDoneRef.current = false;
            if (rafRef.current !== null) {
                window.cancelAnimationFrame(rafRef.current);
                rafRef.current = null;
            }
            for (const tbl of watchedTables) {
                tbl.removeOnInsert(scheduleSync);
                tbl.removeOnUpdate(scheduleSync);
                tbl.removeOnDelete(scheduleSync);
            }

            if (subHandle && !subHandle.isEnded()) {
                try {
                    subHandle.unsubscribe();
                } catch {
                    /* ignore if socket already closed */
                }
            }
            if (fallbackSubHandle && !fallbackSubHandle.isEnded()) {
                try {
                    fallbackSubHandle.unsubscribe();
                } catch {
                    /* ignore if socket already closed */
                }
            }
        };
    }, [connection, isConnected, isAuthenticated, canEditAny, publicPostsOnly, summaryOnly, fullPostSlug]);

    const postsById = useMemo(() => {
        const map: Record<string, BlogPostView> = {};
        for (const post of snapshot.posts) map[post.id] = post;
        return map;
    }, [snapshot.posts]);

    const postsBySlug = useMemo(() => {
        const map: Record<string, BlogPostView> = {};
        for (const post of snapshot.posts) map[post.slug] = post;
        return map;
    }, [snapshot.posts]);

    const can = useCallback(
        (permission: string): boolean =>
            myPermissions.has(permission) || snapshot.enabledPermissions.has(permission),
        [myPermissions, snapshot.enabledPermissions]
    );

    const myProfile = useMemo(
        () => (identity ? snapshot.profilesById[identity] ?? null : null),
        [identity, snapshot.profilesById]
    );

    // ─── Acciones (Reducers con sintaxis de objeto) ──────────────────────────

    const toggleLike = useCallback(
        async (postId: bigint) => {
            if (!connection) throw new Error('Sin conexión con SpacetimeDB.');
            await connection.reducers.toggleBlogLike({ postId });
        },
        [connection]
    );

    const toggleSave = useCallback(
        async (postId: bigint) => {
            if (!connection) throw new Error('Sin conexión con SpacetimeDB.');
            await connection.reducers.toggleBlogSave({ postId });
        },
        [connection]
    );

    const createPost = useCallback(
        async (input: UpsertPostInput) => {
            if (!connection) throw new Error('Sin conexión con SpacetimeDB.');
            await connection.reducers.createBlogPost({
                slug: input.slug,
                title: input.title,
                excerpt: input.excerpt,
                coverImage: input.coverImage,
                category: input.category,
                tagsJson: JSON.stringify(input.tags),
                status: input.status,
                contentJson: serializeBlogContent(input.content),
            });
        },
        [connection]
    );

    const updatePost = useCallback(
        async (postId: bigint, input: UpsertPostInput) => {
            if (!connection) throw new Error('Sin conexión con SpacetimeDB.');
            await connection.reducers.updateBlogPost({
                postId,
                slug: input.slug,
                title: input.title,
                excerpt: input.excerpt,
                coverImage: input.coverImage,
                category: input.category,
                tagsJson: JSON.stringify(input.tags),
                status: input.status,
                contentJson: serializeBlogContent(input.content),
            });
        },
        [connection]
    );

    const deletePost = useCallback(
        async (postId: bigint) => {
            if (!connection) throw new Error('Sin conexión con SpacetimeDB.');
            await connection.reducers.deleteBlogPost({ postId });
        },
        [connection]
    );

    const upsertProfile = useCallback(
        async (input: UpsertProfileInput) => {
            if (!connection) throw new Error('Sin conexión con SpacetimeDB.');
            await connection.reducers.upsertPublicProfile({
                handle: input.handle,
                displayName: input.displayName,
                avatarUrl: input.avatarUrl,
                bio: input.bio,
                roleLabel: input.roleLabel,
                socialsJson: input.socialsJson,
                metadataJson: input.metadataJson,
            });
        },
        [connection]
    );

    return {
        posts: snapshot.posts,
        postsById,
        postsBySlug,
        statsByPostId: snapshot.statsByPostId,
        profilesById: snapshot.profilesById,
        myActivityByPostId: snapshot.myActivityByPostId,
        enabledPermissions: snapshot.enabledPermissions,
        myProfile,
        identity,
        isConnected,
        isLoading,
        error: subError,
        can,
        toggleLike,
        toggleSave,
        createPost,
        updatePost,
        deletePost,
        upsertProfile,
    };
}
