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
        createdAt: microsToMs(row.createdAt),
        updatedAt: microsToMs(row.updatedAt),
        publishedAt: microsToMs(row.publishedAt),
        readingTimeMinutes: estimateBlogReadingTime(content),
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
    const posts: BlogPostView[] = [];
    for (const row of conn.db.blogPost.iter()) {
        posts.push(mapBlogPost(row));
    }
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

/**
 * Hook reactivo principal para el sistema de Blog + Perfiles Públicos + Permisos.
 *
 * - Suscripción bajo demanda: solo se activa cuando un componente del blog está montado.
 * - RAF Batching + `isInitialSyncDoneRef`: evita tormentas de re-renders durante el snapshot inicial.
 * - Limpieza determinista de listeners, RAF y suscripción al desmontar.
 */
export function useBlogFeed() {
    const { connection, identity, isConnected, isAuthenticated, myPermissions } = useSpacetimeDB();
    const canEditAny = myPermissions.has(BLOG_PERMISSIONS.BLOG_EDIT_ANY_POST);
    const [snapshot, setSnapshot] = useState<FeedSnapshot>(EMPTY_SNAPSHOT);
    const [isLoading, setIsLoading] = useState(true);
    const [subError, setSubError] = useState<string | null>(null);

    const isInitialSyncDoneRef = useRef(false);
    const rafRef = useRef<number | null>(null);

    useEffect(() => {
        if (!connection || !isConnected) {
            setIsLoading(true);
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

        const db = connection.db;
        db.blogPost.onInsert(scheduleSync);
        db.blogPost.onUpdate(scheduleSync);
        db.blogPost.onDelete(scheduleSync);

        db.blogPostStats.onInsert(scheduleSync);
        db.blogPostStats.onUpdate(scheduleSync);
        db.blogPostStats.onDelete(scheduleSync);

        db.userPublicProfile.onInsert(scheduleSync);
        db.userPublicProfile.onUpdate(scheduleSync);
        db.userPublicProfile.onDelete(scheduleSync);

        db.myBlogActivity.onInsert(scheduleSync);
        db.myBlogActivity.onUpdate(scheduleSync);
        db.myBlogActivity.onDelete(scheduleSync);

        db.myPermissions.onInsert(scheduleSync);
        db.myPermissions.onUpdate(scheduleSync);
        db.myPermissions.onDelete(scheduleSync);

        let subHandle: SubscriptionHandle | null = null;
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
                    const err = ctx.event;
                    setSubError(err instanceof Error ? err.message : String(err));
                    setIsLoading(false);
                })
                .subscribe([
                    ...buildBlogPostSubscriptionQueries(tables.blogPost, {
                        currentIdentity: connection.identity ?? null,
                        isAuthenticated,
                        canEditAny,
                    }),
                    tables.blogPostStats,
                    tables.userPublicProfile,
                    tables.myBlogActivity,
                ]);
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
            db.blogPost.removeOnInsert(scheduleSync);
            db.blogPost.removeOnUpdate(scheduleSync);
            db.blogPost.removeOnDelete(scheduleSync);

            db.blogPostStats.removeOnInsert(scheduleSync);
            db.blogPostStats.removeOnUpdate(scheduleSync);
            db.blogPostStats.removeOnDelete(scheduleSync);

            db.userPublicProfile.removeOnInsert(scheduleSync);
            db.userPublicProfile.removeOnUpdate(scheduleSync);
            db.userPublicProfile.removeOnDelete(scheduleSync);

            db.myBlogActivity.removeOnInsert(scheduleSync);
            db.myBlogActivity.removeOnUpdate(scheduleSync);
            db.myBlogActivity.removeOnDelete(scheduleSync);

            db.myPermissions.removeOnInsert(scheduleSync);
            db.myPermissions.removeOnUpdate(scheduleSync);
            db.myPermissions.removeOnDelete(scheduleSync);

            if (subHandle && !subHandle.isEnded()) {
                try {
                    subHandle.unsubscribe();
                } catch {
                    /* ignore if socket already closed */
                }
            }
        };
    }, [connection, isConnected, isAuthenticated, canEditAny]);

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
