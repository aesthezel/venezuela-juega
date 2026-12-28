import { describe, it, expect } from 'vitest';
import { Identity } from 'spacetimedb';
import { tables } from '@/spacetimedb/module_bindings';
import {
    buildCoreSubscriptionQueries,
    buildCriticalSubscriptionQueries,
    buildDeferredSubscriptionQueries,
    buildRbacRoleSubscriptionQueries,
} from '@/spacetimedb/SpacetimeDBProvider';
import { DEVELOPER_WORKSPACE_SUBSCRIPTION_SQL } from '@/features/developer/hooks/useDeveloperWorkspace';
import {
    buildBlogPostSubscriptionQueries,
    buildBlogPostSummarySubscriptionQueries,
} from '@/features/blog/hooks/useBlogFeed';
import { buildLiveStreamEnrichmentQueries } from '@/features/streams/hooks/useStreamsFeed';
import { buildFireflySubscriptionQueries } from '@/common/hooks/FireflyContext';
import { buildJamDetailSubscriptionQueries } from '@/features/jam/hooks/useJamDetail';
import {
    buildJamProfileEnrichmentQueries,
    buildJamWorkspaceSubscriptionQueries,
} from '@/features/jam/hooks/useJamWorkspace';

const TEST_IDENTITY = Identity.fromString(
    'c200000000000000000000000000000000000000000000000000000000000001'
);

function toSqlList(queries: Array<{ toSql(): string }>): string[] {
    return queries.map((q) => q.toSql());
}

describe('Frontend SpacetimeDB subscription queries', () => {
    it('subscribes to my_activity directly without a redundant player_id WHERE filter (Tier 2)', () => {
        const criticalSql = toSqlList(buildCriticalSubscriptionQueries(tables, TEST_IDENTITY, false));
        const deferredSql = toSqlList(buildDeferredSubscriptionQueries(tables, false));

        expect(criticalSql.some((q) => q.includes('my_activity'))).toBe(false);
        expect(deferredSql).toContain('SELECT * FROM "my_activity"');
        expect(deferredSql.some((q) => q.includes('my_activity') && q.includes('WHERE'))).toBe(false);
    });

    it('subscribes to site_config in Tier 1 using a single indexed scope filter instead of 20 PK queries or full scan', () => {
        const criticalSql = toSqlList(buildCriticalSubscriptionQueries(tables, TEST_IDENTITY, false));
        const siteConfigQueries = criticalSql.filter((q) => q.includes('site_config'));

        expect(criticalSql).not.toContain('SELECT * FROM "site_config"');
        expect(siteConfigQueries).toHaveLength(1);
        expect(siteConfigQueries[0]).toContain('scope');
        expect(siteConfigQueries[0]).toContain("'global'");
    });

    it('subscribes to community_banner in Tier 1 using indexed is_enabled filter instead of a full-table scan', () => {
        const sql = toSqlList(buildCriticalSubscriptionQueries(tables, TEST_IDENTITY, false));

        expect(sql).not.toContain('SELECT * FROM "community_banner"');
        expect(
            sql.some((q) => q.includes('community_banner') && q.includes('WHERE') && q.includes('is_enabled'))
        ).toBe(true);
    });

    it('omits rbac_role from initial core queries and only queries assigned role slugs by PK', () => {
        const coreSql = toSqlList(buildCoreSubscriptionQueries(tables, TEST_IDENTITY, false));
        expect(coreSql.some((q) => q.includes('rbac_role'))).toBe(false);

        expect(buildRbacRoleSubscriptionQueries(tables, [])).toEqual([]);

        const roleSql = toSqlList(
            buildRbacRoleSubscriptionQueries(tables, ['blog_author', 'admin', 'blog_author', ' '])
        );
        expect(roleSql).toHaveLength(2);
        expect(roleSql[0]).toContain('rbac_role');
        expect(roleSql[0]).toContain("'admin'");
        expect(roleSql[1]).toContain('rbac_role');
        expect(roleSql[1]).toContain("'blog_author'");
    });

    it('splits core boot into Tier 1 (critical shell) and Tier 2 (stats/activity/patch notes/loot) and moves developer views on-demand', () => {
        const guestTier1 = toSqlList(buildCriticalSubscriptionQueries(tables, TEST_IDENTITY, false));
        const guestTier2 = toSqlList(buildDeferredSubscriptionQueries(tables, false));
        const guestCore = toSqlList(buildCoreSubscriptionQueries(tables, TEST_IDENTITY, false));

        // Tier 1 stays lean: no game_stats, patch_note, my_activity, firefly, or auth views
        expect(guestTier1.some((q) => q.includes('game_stats'))).toBe(false);
        expect(guestTier1.some((q) => q.includes('patch_note'))).toBe(false);
        expect(guestTier1.some((q) => q.includes('jam_event'))).toBe(false);
        expect(guestTier1.some((q) => q.includes('"firefly"'))).toBe(false);
        expect(guestTier1).not.toContain('SELECT * FROM "my_account"');

        // Tier 2 scopes game_stats by indexed scope and uses lightweight patch_note & jam summaries
        expect(guestTier2).not.toContain('SELECT * FROM "game_stats"');
        expect(guestTier2.some((q) => q.includes('game_stats') && q.includes('scope') && q.includes("'global'"))).toBe(true);
        expect(guestTier2).toContain('SELECT * FROM "public_patch_note_summaries"');
        expect(guestTier2.some((q) => q.includes('"patch_note"'))).toBe(false);
        expect(guestTier2).toContain('SELECT * FROM "my_patch_note_read"');
        expect(guestTier2).toContain('SELECT * FROM "public_jam_event_summaries"');
        expect(guestTier2.some((q) => q.includes('"jam_event_published"'))).toBe(false);
        expect(guestCore).not.toContain('SELECT * FROM "my_loot_claims"');
        expect(guestCore).not.toContain('SELECT * FROM "my_loot_media"');

        const fireflySql = toSqlList(buildFireflySubscriptionQueries(tables, '/games/planetary-sim/'));
        expect(fireflySql).toHaveLength(1);
        expect(fireflySql[0]).toContain('firefly');
        expect(fireflySql[0]).toContain('location');
        expect(fireflySql[0]).toContain("'/games/planetary-sim'");

        // Authenticated Tier 1 has my_account; Tier 2 has loot claims/media; developer views are on-demand
        const authTier1 = toSqlList(buildCriticalSubscriptionQueries(tables, TEST_IDENTITY, true));
        const authTier2 = toSqlList(buildDeferredSubscriptionQueries(tables, true));
        const authCore = toSqlList(buildCoreSubscriptionQueries(tables, TEST_IDENTITY, true));

        expect(authTier1).toContain('SELECT * FROM "my_account"');
        expect(authTier2).toContain('SELECT * FROM "my_loot_claims"');
        expect(authTier2).toContain('SELECT * FROM "my_loot_media"');
        expect(authCore).not.toContain('SELECT * FROM "my_developer_assignments"');
        expect(authCore).not.toContain('SELECT * FROM "my_developer_claims"');
        expect(authCore).not.toContain('SELECT * FROM "my_developer_edit_requests"');
        expect(authCore).not.toContain('SELECT * FROM "my_developer_studio_memberships"');
        expect(authCore).not.toContain('SELECT * FROM "my_developer_studios"');
        expect(authCore).not.toContain('SELECT * FROM "my_developer_studio_games"');
        expect(authCore).not.toContain('SELECT * FROM "my_assigned_catalog_games"');

        // On-demand developer workspace SQL covers all 6 developer views
        expect(DEVELOPER_WORKSPACE_SUBSCRIPTION_SQL).toEqual([
            'SELECT * FROM my_developer_assignments',
            'SELECT * FROM my_developer_claims',
            'SELECT * FROM my_developer_edit_requests',
            'SELECT * FROM my_developer_studio_memberships',
            'SELECT * FROM my_developer_studios',
            'SELECT * FROM my_developer_studio_games',
        ]);
    });

    it('filters blog_post by indexed status and author_id according to user role', () => {
        const guestSql = toSqlList(
            buildBlogPostSubscriptionQueries(tables.blogPost, {
                currentIdentity: TEST_IDENTITY,
                isAuthenticated: false,
                canEditAny: false,
            })
        );
        expect(guestSql).toHaveLength(1);
        expect(guestSql[0]).toContain('blog_post');
        expect(guestSql[0]).toContain("'published'");

        const authorSql = toSqlList(
            buildBlogPostSubscriptionQueries(tables.blogPost, {
                currentIdentity: TEST_IDENTITY,
                isAuthenticated: true,
                canEditAny: false,
            })
        );
        expect(authorSql).toHaveLength(2);
        expect(authorSql[0]).toContain("'published'");
        expect(authorSql[1]).toContain('author_id');

        const editorSql = toSqlList(
            buildBlogPostSubscriptionQueries(tables.blogPost, {
                currentIdentity: TEST_IDENTITY,
                isAuthenticated: true,
                canEditAny: true,
            })
        );
        expect(editorSql).toHaveLength(3);
        expect(editorSql.some((q) => q.includes("'published'"))).toBe(true);
        expect(editorSql.some((q) => q.includes("'draft'"))).toBe(true);
        expect(editorSql.some((q) => q.includes("'archived'"))).toBe(true);
    });

    it('uses public_blog_post_summaries for listings and fetches full blog_post only for active slug/id or drafts', () => {
        const listGuestSql = toSqlList(
            buildBlogPostSummarySubscriptionQueries(tables, {
                currentIdentity: TEST_IDENTITY,
                isAuthenticated: false,
                canEditAny: false,
            })
        );
        expect(listGuestSql).toEqual(['SELECT * FROM "public_blog_post_summaries"']);

        const detailGuestSql = toSqlList(
            buildBlogPostSummarySubscriptionQueries(tables, {
                currentIdentity: TEST_IDENTITY,
                isAuthenticated: false,
                canEditAny: false,
                fullPostSlug: 'cronica-indie-ve',
            })
        );
        expect(detailGuestSql).toContain('SELECT * FROM "public_blog_post_summaries"');
        expect(detailGuestSql.some((q) => q.includes('blog_post') && q.includes("'cronica-indie-ve'"))).toBe(true);
        expect(detailGuestSql.some((q) => q.includes("'published'"))).toBe(false);

        const numericDetailSql = toSqlList(
            buildBlogPostSummarySubscriptionQueries(tables, {
                currentIdentity: TEST_IDENTITY,
                isAuthenticated: false,
                canEditAny: false,
                fullPostSlug: '42',
            })
        );
        expect(numericDetailSql.some((q) => q.includes('blog_post') && q.includes('id'))).toBe(true);
    });

    it('builds targeted live-stream enrichment queries only when live sessions exist', () => {
        // 0 live streams -> 0 secondary subscriptions (no full user_public_profile or channel scans)
        expect(buildLiveStreamEnrichmentQueries(tables, [])).toEqual([]);
        expect(
            buildLiveStreamEnrichmentQueries(tables, [
                { id: 1n, channelId: 10n, ownerId: TEST_IDENTITY, status: 'offline' },
            ])
        ).toEqual([]);

        // 1+ live streams -> targeted PK / indexed lookups only
        const liveSql = toSqlList(
            buildLiveStreamEnrichmentQueries(tables, [
                { id: 7n, channelId: 42n, ownerId: TEST_IDENTITY, status: 'live' },
                { id: 8n, channelId: 42n, ownerId: TEST_IDENTITY, status: 'live' },
            ])
        );
        expect(liveSql).not.toContain('SELECT * FROM "user_public_profile"');
        expect(liveSql).not.toContain('SELECT * FROM "streamer_channel"');
        expect(liveSql).not.toContain('SELECT * FROM "stream_viewer_presence"');
        expect(liveSql.filter((q) => q.includes('streamer_channel'))).toHaveLength(1);
        expect(liveSql.filter((q) => q.includes('user_public_profile'))).toHaveLength(1);
        expect(liveSql.filter((q) => q.includes('stream_viewer_presence'))).toHaveLength(2);
        expect(liveSql.some((q) => q.includes("'stream:7'"))).toBe(true);
        expect(liveSql.some((q) => q.includes("'stream:8'"))).toBe(true);
    });

    it('builds targeted jam detail queries by slug or slug_edition_key and optional editorial views', () => {
        const bySlugSql = toSqlList(
            buildJamDetailSubscriptionQueries(tables, { slug: 'GGJ-Caracas' })
        );
        expect(bySlugSql).toHaveLength(1);
        expect(bySlugSql[0]).toContain('jam_event_published');
        expect(bySlugSql[0]).toContain('slug');
        expect(bySlugSql[0]).toContain("'ggj-caracas'");
        expect(bySlugSql).not.toContain('SELECT * FROM "jam_event_published"');

        const byEditionSql = toSqlList(
            buildJamDetailSubscriptionQueries(tables, {
                slug: 'ggj-caracas',
                edition: '2027',
            })
        );
        expect(byEditionSql).toHaveLength(1);
        expect(byEditionSql[0]).toContain('slug_edition_key');
        expect(byEditionSql[0]).toContain("'ggj-caracas::2027'");

        const withDraftsSql = toSqlList(
            buildJamDetailSubscriptionQueries(tables, {
                slug: 'ggj-caracas',
                edition: '2027',
                includeMyDrafts: true,
                includeAdminDrafts: true,
            })
        );
        expect(withDraftsSql).toContain('SELECT * FROM "my_jam_events"');
        expect(withDraftsSql).toContain('SELECT * FROM "admin_jam_events"');
    });

    it('builds Tier 3 jam workspace queries and targeted PK profile enrichment queries', () => {
        const organizerSql = toSqlList(
            buildJamWorkspaceSubscriptionQueries(tables, { includeAdmin: false })
        );
        expect(organizerSql).toEqual([
            'SELECT * FROM "my_jam_events"',
            'SELECT * FROM "my_jam_organizer_memberships"',
        ]);

        const adminSql = toSqlList(
            buildJamWorkspaceSubscriptionQueries(tables, { includeAdmin: true })
        );
        expect(adminSql).toEqual([
            'SELECT * FROM "my_jam_events"',
            'SELECT * FROM "my_jam_organizer_memberships"',
            'SELECT * FROM "admin_jam_events"',
            'SELECT * FROM "admin_jam_organizers"',
        ]);

        expect(buildJamProfileEnrichmentQueries(tables, [])).toEqual([]);
        expect(buildJamProfileEnrichmentQueries(tables, ['invalid-hex', ''])).toEqual([]);

        const testHex2 = 'c200000000000000000000000000000000000000000000000000000000000002';
        const profileSql = toSqlList(
            buildJamProfileEnrichmentQueries(tables, [
                testHex2.toUpperCase(),
                TEST_IDENTITY.toHexString(),
                testHex2,
                'not-a-valid-identity',
            ])
        );
        expect(profileSql).toHaveLength(2);
        expect(profileSql[0]).toContain('user_public_profile');
        expect(profileSql[1]).toContain('user_public_profile');
        expect(profileSql.some((q) => q === 'SELECT * FROM "user_public_profile"')).toBe(false);
    });
});
