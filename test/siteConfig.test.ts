// @vitest-environment happy-dom
import { describe, it, expect, beforeEach } from 'vitest';
import { parseSiteConfigValue, SITE_FEATURE_FLAGS, SITE_SECTIONS } from '@/spacetimedb/useSiteConfig';
import {
    readCachedSiteConfig,
    writeCachedSiteConfig,
    SITE_CONFIG_CACHE_TTL_MS,
} from '@/spacetimedb/siteConfigCache';

describe('site_config runtime parser', () => {
    it('parses valid JSON values and falls back safely on invalid/missing entries', () => {
        expect(parseSiteConfigValue<boolean>('false', true)).toBe(false);
        expect(parseSiteConfigValue<boolean>(undefined, true)).toBe(true);
        expect(parseSiteConfigValue<{ enabled: boolean }>('not-json', { enabled: false })).toEqual({
            enabled: false,
        });
        expect(
            parseSiteConfigValue<{ enabled: boolean; title: string }>(
                '{"enabled":true,"title":"Jam 2026"}',
                { enabled: false, title: '' }
            )
        ).toEqual({ enabled: true, title: 'Jam 2026' });
    });
});

describe('site_config SWR localStorage cache', () => {
    beforeEach(() => {
        window.localStorage.clear();
    });

    it('persists allowed public section flags while excluding volatile keys and honoring module + TTL', () => {
        const now = 1_750_000_000_000;
        writeCachedSiteConfig(
            'venezuela-juega',
            {
                [SITE_SECTIONS.BLOG]: '{"status":"enabled","message":""}',
                [SITE_SECTIONS.STREAMS]: '{"status":"disabled","message":""}',
                [SITE_FEATURE_FLAGS.WRAP_2026]: 'false',
                maintenance_mode: '{"enabled":true,"message":"En pausa"}',
                catalog_sync_meta: '{"mainSheetUpdatedAtMs":123}',
                unknown_internal_key: '"secret"',
            },
            now
        );

        const cached = readCachedSiteConfig('venezuela-juega', now + 1000);
        expect(cached).toEqual({
            [SITE_SECTIONS.BLOG]: '{"status":"enabled","message":""}',
            [SITE_SECTIONS.STREAMS]: '{"status":"disabled","message":""}',
            [SITE_FEATURE_FLAGS.WRAP_2026]: 'false',
        });

        // Different module name discards cache
        expect(readCachedSiteConfig('venezuela-juega-staging', now + 1000)).toBeNull();

        // Expired TTL discards cache
        expect(readCachedSiteConfig('venezuela-juega', now + SITE_CONFIG_CACHE_TTL_MS + 1)).toBeNull();
    });
});
