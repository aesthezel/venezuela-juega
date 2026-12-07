import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Identity } from 'spacetimedb';
import { useSpacetimeDB } from '@/spacetimedb/SpacetimeDBProvider';
import { tables } from '@/spacetimedb/module_bindings';
import type { DbConnection, SubscriptionHandle } from '@/spacetimedb/module_bindings';
import { extractReferencedPostRefs } from '@/common/markdown';
import {
    BlogCommentNode,
    BlogCommentView,
    BlogEditorRole,
    BlogEditorView,
    microsToMs,
    parseStringArrayJson,
} from '../types';

function identityHex(id: unknown): string {
    if (!id) return '';
    if (typeof id === 'string') return id;
    if (typeof (id as { toHexString?: () => string }).toHexString === 'function') {
        return (id as { toHexString: () => string }).toHexString();
    }
    return String(id);
}

function mapComment(row: any): BlogCommentView {
    const idBigInt = typeof row.id === 'bigint' ? row.id : BigInt(row.id ?? 0);
    const postIdBigInt = typeof row.postId === 'bigint' ? row.postId : BigInt(row.postId ?? 0);
    const parentCommentIdBigInt =
        typeof row.parentCommentId === 'bigint' ? row.parentCommentId : BigInt(row.parentCommentId ?? 0);

    return {
        id: idBigInt.toString(),
        idBigInt,
        postId: postIdBigInt.toString(),
        postIdBigInt,
        parentCommentId: parentCommentIdBigInt.toString(),
        parentCommentIdBigInt,
        authorId: identityHex(row.authorId),
        bodyMd: String(row.bodyMd ?? ''),
        referencedPostIds: parseStringArrayJson(String(row.referencedPostIdsJson ?? '[]')),
        isEdited: Boolean(row.isEdited),
        createdAt: microsToMs(row.createdAt),
        updatedAt: microsToMs(row.updatedAt),
    };
}

function mapEditor(row: any): BlogEditorView {
    const roleRaw = String(row.role ?? 'editor');
    const role: BlogEditorRole = roleRaw === 'coauthor' ? 'coauthor' : 'editor';
    return {
        id: String(row.id ?? ''),
        postId: (typeof row.postId === 'bigint' ? row.postId : BigInt(row.postId ?? 0)).toString(),
        editorId: identityHex(row.editorId),
        role,
        addedBy: identityHex(row.addedBy),
        addedAt: microsToMs(row.addedAt),
    };
}

function readDetailsFromCache(conn: DbConnection, postId: bigint): {
    comments: BlogCommentView[];
    editors: BlogEditorView[];
} {
    const postIdStr = postId.toString();
    const comments: BlogCommentView[] = [];
    for (const row of conn.db.blogComment.iter()) {
        const mapped = mapComment(row);
        if (mapped.postId === postIdStr) {
            comments.push(mapped);
        }
    }
    // Orden cronológico ascendente usando timestamp (nunca autoInc id)
    comments.sort((a, b) => a.createdAt - b.createdAt);

    const editors: BlogEditorView[] = [];
    for (const row of conn.db.blogPostEditor.iter()) {
        const mapped = mapEditor(row);
        if (mapped.postId === postIdStr) {
            editors.push(mapped);
        }
    }
    editors.sort((a, b) => a.addedAt - b.addedAt);

    return { comments, editors };
}

export function buildCommentTree(comments: BlogCommentView[]): BlogCommentNode[] {
    const byId = new Map<string, BlogCommentNode>();
    for (const comment of comments) {
        byId.set(comment.id, { comment, replies: [] });
    }

    const createsCycle = (childId: string, parentId: string): boolean => {
        let cursor: string | undefined = parentId;
        const visited = new Set<string>([childId]);
        while (cursor && cursor !== '0') {
            if (visited.has(cursor)) return true;
            visited.add(cursor);
            cursor = byId.get(cursor)?.comment.parentCommentId;
        }
        return false;
    };

    const roots: BlogCommentNode[] = [];
    for (const comment of comments) {
        const node = byId.get(comment.id)!;
        if (
            comment.parentCommentId !== '0' &&
            byId.has(comment.parentCommentId) &&
            !createsCycle(comment.id, comment.parentCommentId)
        ) {
            byId.get(comment.parentCommentId)!.replies.push(node);
        } else {
            roots.push(node);
        }
    }
    return roots;
}

/**
 * Suscripción dirigida (scoped) por `postId` para comentarios y editores.
 * Nunca suscribe a todos los comentarios de la BD: escala independientemente del número de artículos.
 */
export function useBlogPostDetails(postId: bigint | null) {
    const { connection, isConnected } = useSpacetimeDB();
    const [comments, setComments] = useState<BlogCommentView[]>([]);
    const [editors, setEditors] = useState<BlogEditorView[]>([]);
    const [isLoadingDetails, setIsLoadingDetails] = useState(false);

    const isInitialSyncDoneRef = useRef(false);
    const rafRef = useRef<number | null>(null);
    const viewedPostIdRef = useRef<string | null>(null);
    const lastPostIdRef = useRef<bigint | null>(postId);

    useEffect(() => {
        if (postId !== lastPostIdRef.current) {
            lastPostIdRef.current = postId;
            setComments([]);
            setEditors([]);
        }
        if (postId === null) {
            setComments([]);
            setEditors([]);
            setIsLoadingDetails(false);
            return;
        }
        if (!connection || !isConnected) {
            // Stale-While-Reconnecting: preserve cached comments & editors during transient disconnects.
            return;
        }

        let disposed = false;
        isInitialSyncDoneRef.current = false;
        setIsLoadingDetails(true);

        const flushSync = () => {
            if (disposed) return;
            const data = readDetailsFromCache(connection, postId);
            setComments(data.comments);
            setEditors(data.editors);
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
        db.blogComment.onInsert(scheduleSync);
        db.blogComment.onUpdate(scheduleSync);
        db.blogComment.onDelete(scheduleSync);

        db.blogPostEditor.onInsert(scheduleSync);
        db.blogPostEditor.onUpdate(scheduleSync);
        db.blogPostEditor.onDelete(scheduleSync);

        let subHandle: SubscriptionHandle | null = null;
        try {
            subHandle = connection
                .subscriptionBuilder()
                .onApplied(() => {
                    if (disposed) return;
                    isInitialSyncDoneRef.current = true;
                    flushSync();
                    setIsLoadingDetails(false);
                })
                .onError(() => {
                    if (disposed) return;
                    setIsLoadingDetails(false);
                })
                .subscribe([
                    tables.blogComment.where((row) => row.postId.eq(postId)),
                    tables.blogPostEditor.where((row) => row.postId.eq(postId)),
                ]);
        } catch {
            setIsLoadingDetails(false);
        }

        // Registrar 1 vista por sesión/visita de artículo
        const postIdStr = postId.toString();
        if (viewedPostIdRef.current !== postIdStr) {
            viewedPostIdRef.current = postIdStr;
            connection.reducers.recordBlogView({ postId }).catch(() => {
                /* no bloquear UI si falla el contador */
            });
        }

        return () => {
            disposed = true;
            isInitialSyncDoneRef.current = false;
            if (rafRef.current !== null) {
                window.cancelAnimationFrame(rafRef.current);
                rafRef.current = null;
            }
            db.blogComment.removeOnInsert(scheduleSync);
            db.blogComment.removeOnUpdate(scheduleSync);
            db.blogComment.removeOnDelete(scheduleSync);

            db.blogPostEditor.removeOnInsert(scheduleSync);
            db.blogPostEditor.removeOnUpdate(scheduleSync);
            db.blogPostEditor.removeOnDelete(scheduleSync);

            if (subHandle && !subHandle.isEnded()) {
                try {
                    subHandle.unsubscribe();
                } catch {
                    /* ignore */
                }
            }
        };
    }, [connection, isConnected, postId]);

    const commentTree = useMemo(() => buildCommentTree(comments), [comments]);

    const createComment = useCallback(
        async (bodyMd: string, parentCommentId: bigint = 0n) => {
            if (!connection || postId === null) throw new Error('Sin conexión con SpacetimeDB.');
            const refs = extractReferencedPostRefs(bodyMd);
            await connection.reducers.createBlogComment({
                postId,
                parentCommentId,
                bodyMd,
                referencedPostIdsJson: JSON.stringify(refs),
            });
        },
        [connection, postId]
    );

    const updateComment = useCallback(
        async (commentId: bigint, bodyMd: string) => {
            if (!connection) throw new Error('Sin conexión con SpacetimeDB.');
            const refs = extractReferencedPostRefs(bodyMd);
            await connection.reducers.updateBlogComment({
                commentId,
                bodyMd,
                referencedPostIdsJson: JSON.stringify(refs),
            });
        },
        [connection]
    );

    const deleteComment = useCallback(
        async (commentId: bigint) => {
            if (!connection) throw new Error('Sin conexión con SpacetimeDB.');
            await connection.reducers.deleteBlogComment({ commentId });
        },
        [connection]
    );

    const addEditor = useCallback(
        async (editorIdentityHex: string, role: BlogEditorRole) => {
            if (!connection || postId === null) throw new Error('Sin conexión con SpacetimeDB.');
            const editorId = Identity.fromString(editorIdentityHex.trim());
            await connection.reducers.addBlogEditor({ postId, editorId, role });
        },
        [connection, postId]
    );

    const removeEditor = useCallback(
        async (editorIdentityHex: string) => {
            if (!connection || postId === null) throw new Error('Sin conexión con SpacetimeDB.');
            const editorId = Identity.fromString(editorIdentityHex.trim());
            await connection.reducers.removeBlogEditor({ postId, editorId });
        },
        [connection, postId]
    );

    return {
        comments,
        commentTree,
        editors,
        isLoadingDetails,
        createComment,
        updateComment,
        deleteComment,
        addEditor,
        removeEditor,
    };
}
