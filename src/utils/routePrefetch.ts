/**
 * Centralized, deduplicated route and lazy-chunk prefetcher.
 * Respects Data-Saver / ultra-slow connections so prefetching never hurts
 * metered or constrained mobile networks.
 */

const prefetchedKeys = new Set<string>();

function isConstrainedNetwork(): boolean {
    if (typeof navigator === 'undefined') return false;
    const conn = (
        navigator as Navigator & {
            connection?: { saveData?: boolean; effectiveType?: string };
        }
    ).connection;
    if (!conn) return false;
    if (conn.saveData) return true;
    return conn.effectiveType === 'slow-2g' || conn.effectiveType === '2g';
}

const EXACT_PREFETCHERS: Record<string, () => Promise<unknown>> = {
    '/games': () => import('@/pages/CatalogPage'),
    '/catalog': () => import('@/pages/CatalogPage'),
    '/catalogo': () => import('@/pages/CatalogPage'),
    '/jams': () => import('@/pages/JamListPage'),
    '/jams/studio': () => import('@/pages/JamStudioPage'),
    '/jams/new': () => import('@/pages/JamEditorPage'),
    '/game-jams': () => import('@/pages/JamListPage'),
    '/streams': () => import('@/pages/StreamsPage'),
    '/blog': () => import('@/pages/BlogListPage'),
    '/blog/new': () => import('@/pages/BlogEditorPage'),
    '/calendar': () => import('@/pages/CalendarPage'),
    '/charts': () => import('@/pages/ChartsPage'),
    '/docs': () => import('@/pages/DocsListPage'),
    '/recursos': () => import('@/pages/DocsListPage'),
    '/about': () => import('@/pages/AboutPage'),
    '/credits': () => import('@/pages/AboutPage'),
    '/add-game': () => import('@/pages/AddGamePage'),
    '/profile': () => import('@/pages/ProfilePage'),
};

const PREFIX_PREFETCHERS: ReadonlyArray<{
    key: string;
    prefix: string;
    load: () => Promise<unknown>;
}> = [
    { key: 'game-detail', prefix: '/game/', load: () => import('@/pages/GameDetailPage') },
    { key: 'game-detail', prefix: '/games/', load: () => import('@/pages/GameDetailPage') },
    { key: 'blog-edit', prefix: '/blog/edit/', load: () => import('@/pages/BlogEditorPage') },
    { key: 'blog-detail', prefix: '/blog/', load: () => import('@/pages/BlogDetailPage') },
    { key: 'doc-detail', prefix: '/docs/', load: () => import('@/pages/DocDetailPage') },
    { key: 'jam-detail', prefix: '/jam/', load: () => import('@/pages/JamDetailPage') },
    { key: 'developer', prefix: '/developer/', load: () => import('@/pages/DeveloperPage') },
    { key: 'streams', prefix: '/streams/', load: () => import('@/pages/StreamsPage') },
];

function triggerOnce(key: string, loader: () => Promise<unknown>): void {
    if (prefetchedKeys.has(key) || isConstrainedNetwork()) return;
    prefetchedKeys.add(key);
    loader().catch(() => {
        // Allow retry if transient network failure occurred during prefetch
        prefetchedKeys.delete(key);
    });
}

/**
 * Prefetches the lazy JS chunk for a target internal route on hover/focus intent.
 */
export function prefetchRoute(rawPath: string): void {
    if (!rawPath || typeof rawPath !== 'string') return;
    const cleanPath = rawPath.split(/[?#]/, 1)[0].replace(/\/+$/, '') || '/';

    const exact = EXACT_PREFETCHERS[cleanPath];
    if (exact) {
        triggerOnce(`exact:${cleanPath}`, exact);
        return;
    }

    if (/^\/jam\/[^/]+(?:\/[^/]+)?\/edit$/.test(cleanPath)) {
        triggerOnce('pattern:jam-edit', () => import('@/pages/JamEditorPage'));
        return;
    }

    for (const entry of PREFIX_PREFETCHERS) {
        if (cleanPath.startsWith(entry.prefix)) {
            triggerOnce(`prefix:${entry.key}`, entry.load);
            return;
        }
    }
}

/**
 * Starts downloading HomePage's lazy dynamic sections (`HomeBlogSection` and
 * `HomeLiveStreamsSection`) in parallel with SpacetimeDB boot so they don't
 * wait sequentially behind `isSiteConfigLoaded`.
 */
export function prefetchHomeDynamicSections(options?: {
    blog?: boolean;
    streams?: boolean;
}): void {
    const loadBlog = options?.blog ?? true;
    const loadStreams = options?.streams ?? true;

    if (loadBlog) {
        triggerOnce('home:blog', () => import('@/features/home/components/HomeBlogSection'));
    }
    if (loadStreams) {
        triggerOnce('home:streams', () => import('@/features/home/components/HomeLiveStreamsSection'));
    }
}

/**
 * Prefetches the lazy Wrap 2026 interactive Stories modal (including GSAP and
 * canvas-confetti) on hover/focus intent over the homepage Wrap banner.
 */
export function prefetchWrap2026Modal(): void {
    triggerOnce(
        'modal:wrap-2026',
        () => import('@/features/wrap2026/components/Wrap2026StoriesModal')
    );
}
