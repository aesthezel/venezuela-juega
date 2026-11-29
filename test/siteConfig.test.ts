import { describe, it, expect } from 'vitest';
import { parseSiteConfigValue } from '@/spacetimedb/useSiteConfig';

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
