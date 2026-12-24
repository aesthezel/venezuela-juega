import { describe, it, expect } from 'vitest';
import { Identity } from 'spacetimedb';
import { tables } from '@/spacetimedb/module_bindings';
import {
    buildCoreSubscriptionQueries,
    buildRbacRoleSubscriptionQueries,
} from '@/spacetimedb/SpacetimeDBProvider';
import { FRONTEND_SITE_CONFIG_KEYS } from '@/spacetimedb/useSiteConfig';
import { buildBlogPostSubscriptionQueries } from '@/features/blog/hooks/useBlogFeed';
import { buildFireflySubscriptionQueries } from '@/common/hooks/FireflyContext';

const TEST_IDENTITY = Identity.fromString(
    'c200000000000000000000000000000000000000000000000000000000000001'
);

function toSqlList(queries: Array<{ toSql(): string }>): string[] {
    return queries.map((q) => q.toSql());
}

describe('Frontend SpacetimeDB subscription queries', () => {
    it('subscribes to my_activity directly without a redundant player_id WHERE filter', () => {
        const sql = toSqlList(buildCoreSubscriptionQueries(tables, TEST_IDENTITY, false));

        expect(sql).toContain('SELECT * FROM "my_activity"');
        expect(sql.some((q) => q.includes('my_activity') && q.includes('WHERE'))).toBe(false);
    });

    it('subscribes to site_config by exact PK keys instead of a full-table scan', () => {
        const sql = toSqlList(buildCoreSubscriptionQueries(tables, TEST_IDENTITY, false));

        expect(sql).not.toContain('SELECT * FROM "site_config"');
        for (const key of FRONTEND_SITE_CONFIG_KEYS) {
            expect(sql.some((q) => q.includes('site_config') && q.includes(`'${key}'`))).toBe(true);
        }
    });

    it('subscribes to community_banner using indexed is_enabled filter instead of a full-table scan', () => {
        const sql = toSqlList(buildCoreSubscriptionQueries(tables, TEST_IDENTITY, false));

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

    it('scopes game_stats by indexed scope, moves firefly out of core queries, and gates auth views', () => {
        const guestSql = toSqlList(buildCoreSubscriptionQueries(tables, TEST_IDENTITY, false));
        expect(guestSql).not.toContain('SELECT * FROM "game_stats"');
        expect(guestSql.some((q) => q.includes('game_stats') && q.includes('scope') && q.includes("'global'"))).toBe(true);
        expect(guestSql.some((q) => q.includes('"firefly"'))).toBe(false);
        expect(guestSql).not.toContain('SELECT * FROM "my_account"');
        expect(guestSql).not.toContain('SELECT * FROM "my_loot_claims"');
        expect(guestSql).not.toContain('SELECT * FROM "my_loot_media"');
        expect(guestSql).not.toContain('SELECT * FROM "my_developer_assignments"');
        expect(guestSql).not.toContain('SELECT * FROM "my_developer_claims"');
        expect(guestSql).not.toContain('SELECT * FROM "my_developer_edit_requests"');
        expect(guestSql).not.toContain('SELECT * FROM "my_developer_studio_memberships"');
        expect(guestSql).not.toContain('SELECT * FROM "my_developer_studios"');
        expect(guestSql).not.toContain('SELECT * FROM "my_developer_studio_games"');
        expect(guestSql).not.toContain('SELECT * FROM "my_assigned_catalog_games"');

        const fireflySql = toSqlList(buildFireflySubscriptionQueries(tables, '/games/planetary-sim/'));
        expect(fireflySql).toHaveLength(1);
        expect(fireflySql[0]).toContain('firefly');
        expect(fireflySql[0]).toContain('location');
        expect(fireflySql[0]).toContain("'/games/planetary-sim'");

        const authSql = toSqlList(buildCoreSubscriptionQueries(tables, TEST_IDENTITY, true));
        expect(authSql).toContain('SELECT * FROM "my_account"');
        expect(authSql).toContain('SELECT * FROM "my_loot_claims"');
        expect(authSql).toContain('SELECT * FROM "my_loot_media"');
        expect(authSql).toContain('SELECT * FROM "my_developer_assignments"');
        expect(authSql).toContain('SELECT * FROM "my_developer_claims"');
        expect(authSql).toContain('SELECT * FROM "my_developer_edit_requests"');
        expect(authSql).toContain('SELECT * FROM "my_developer_studio_memberships"');
        expect(authSql).toContain('SELECT * FROM "my_developer_studios"');
        expect(authSql).toContain('SELECT * FROM "my_developer_studio_games"');
        expect(authSql).not.toContain('SELECT * FROM "my_assigned_catalog_games"');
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
});
