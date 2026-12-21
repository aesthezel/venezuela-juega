export const SPACETIMEDB_RETRY_BASE_DELAY_MS = 5_000;
export const SPACETIMEDB_RETRY_MAX_DELAY_MS = 5 * 60_000;

export function getSpacetimeDBRetryDelay(attempt: number): number {
    const safeAttempt = Number.isFinite(attempt) ? Math.max(0, Math.floor(attempt)) : 0;
    return Math.min(
        SPACETIMEDB_RETRY_BASE_DELAY_MS * 2 ** safeAttempt,
        SPACETIMEDB_RETRY_MAX_DELAY_MS
    );
}

/**
 * Detects 401 / invalid JWT handshake failures from SpacetimeDB (e.g. a stale guest token
 * stored from a different server/database or an expired OIDC id_token).
 */
export function isSpacetimeDBTokenAuthError(err: unknown): boolean {
    if (!err) return false;
    const record = err as { status?: unknown; name?: unknown; message?: unknown };
    if (record.status === 401) return true;
    const name = typeof record.name === 'string' ? record.name : '';
    const message = typeof record.message === 'string' ? record.message : String(err);
    return (
        name === 'WebSocketTokenError' ||
        /\b401\b/.test(message) ||
        /unauthorized/i.test(message) ||
        /failed to verify token/i.test(message)
    );
}