export const SPACETIMEDB_RETRY_BASE_DELAY_MS = 5_000;
export const SPACETIMEDB_RETRY_MAX_DELAY_MS = 5 * 60_000;

export function getSpacetimeDBRetryDelay(attempt: number): number {
    const safeAttempt = Number.isFinite(attempt) ? Math.max(0, Math.floor(attempt)) : 0;
    return Math.min(
        SPACETIMEDB_RETRY_BASE_DELAY_MS * 2 ** safeAttempt,
        SPACETIMEDB_RETRY_MAX_DELAY_MS
    );
}