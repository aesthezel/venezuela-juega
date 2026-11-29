import { describe, expect, it } from 'vitest';
import {
    getSpacetimeDBRetryDelay,
    SPACETIMEDB_RETRY_MAX_DELAY_MS,
} from '../src/spacetimedb/connectionRetry';

describe('SpacetimeDB connection retry policy', () => {
    it('doubles the delay after each consecutive failed attempt', () => {
        expect([0, 1, 2, 3].map(getSpacetimeDBRetryDelay)).toEqual([
            5_000,
            10_000,
            20_000,
            40_000,
        ]);
    });

    it('caps long outages at five minutes and handles invalid attempt values safely', () => {
        expect(getSpacetimeDBRetryDelay(20)).toBe(SPACETIMEDB_RETRY_MAX_DELAY_MS);
        expect(getSpacetimeDBRetryDelay(-1)).toBe(5_000);
        expect(getSpacetimeDBRetryDelay(Number.NaN)).toBe(5_000);
    });
});