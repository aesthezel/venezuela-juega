// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/preact';

const mockUseSpacetimeDB = vi.fn();

vi.mock('@/spacetimedb/connection', () => ({
    useSpacetimeDB: () => mockUseSpacetimeDB(),
}));

vi.mock('@/common/components/layout/UserProfile', () => ({
    default: () => null,
}));

vi.mock('@/features/jam/registry', () => ({
    getActiveJams: () => [],
}));

import Header from '@/common/components/layout/Header';
import { SITE_FEATURE_FLAGS, useSiteConfig } from '@/spacetimedb/useSiteConfig';

const HookProbe = ({ flagKey }: { flagKey: string }) => {
    const { isFeatureEnabled } = useSiteConfig();
    return <span data-testid="flag-value">{String(isFeatureEnabled(flagKey, true))}</span>;
};

describe('Frontend feature flags (site_config)', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    afterEach(() => {
        cleanup();
    });

    it('hides the Blog navigation item when feature_blog_enabled is false', () => {
        mockUseSpacetimeDB.mockReturnValue({
            siteConfigMap: {
                [SITE_FEATURE_FLAGS.BLOG]: 'false',
            },
        });

        const { queryAllByText } = render(<Header currentPath="/" />);
        expect(queryAllByText('Blog')).toHaveLength(0);
    });

    it('shows the Blog navigation item when feature_blog_enabled is true or missing', () => {
        mockUseSpacetimeDB.mockReturnValue({
            siteConfigMap: {},
        });

        const { queryAllByText, rerender } = render(<Header currentPath="/" />);
        expect(queryAllByText('Blog').length).toBeGreaterThan(0);

        mockUseSpacetimeDB.mockReturnValue({
            siteConfigMap: {
                [SITE_FEATURE_FLAGS.BLOG]: 'true',
            },
        });
        rerender(<Header currentPath="/" />);
        expect(queryAllByText('Blog').length).toBeGreaterThan(0);
    });

    it('evaluates isFeatureEnabled safely for booleans, missing keys, and invalid JSON', () => {
        mockUseSpacetimeDB.mockReturnValue({
            siteConfigMap: {
                [SITE_FEATURE_FLAGS.BLOG]: 'false',
                [SITE_FEATURE_FLAGS.XP]: 'not-valid-json',
            },
        });

        const { getByTestId, rerender } = render(<HookProbe flagKey={SITE_FEATURE_FLAGS.BLOG} />);
        expect(getByTestId('flag-value').textContent).toBe('false');

        rerender(<HookProbe flagKey={SITE_FEATURE_FLAGS.XP} />);
        expect(getByTestId('flag-value').textContent).toBe('true');

        rerender(<HookProbe flagKey={SITE_FEATURE_FLAGS.FIREFLIES} />);
        expect(getByTestId('flag-value').textContent).toBe('true');
    });
});
