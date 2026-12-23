import { useEffect, useMemo, useState } from 'preact/hooks';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faArrowRight,
    faBookOpen,
    faClock,
    faGamepad,
    faNewspaper,
    faRocket,
    faStar,
    faTrophy,
    faUsers,
} from '@fortawesome/free-solid-svg-icons';
import type { Game } from '@/types';
import type { JamEvent } from '@/features/jam/types';
import { useBlogFeed } from '@/features/blog/hooks/useBlogFeed';
import { getBlogCategoryMeta } from '@/features/blog/categories';
import { formatBlogDate } from '@/features/blog/types';
import { getAllDocs } from '@/features/docs/registry';
import { getGameCoverSrc } from '@/common/components/layout/header/headerData';
import { selectHomeFeaturedGames, splitEditorialBlogPosts } from '../homeData';

interface HomeBlogSectionProps {
    games: Game[];
    activeJams: JamEvent[];
    catalogEnabled: boolean;
    gameDetailEnabled?: boolean;
    jamsEnabled: boolean;
    docsEnabled: boolean;
    aboutEnabled?: boolean;
    addGameEnabled: boolean;
    onNavigate: (path: string) => void;
}

const BlogVisualCard = ({
    slug,
    title,
    coverImage,
    category,
    dateLabel,
    readingMinutes,
    onNavigate,
}: {
    slug: string;
    title: string;
    coverImage: string;
    category: string;
    dateLabel: string;
    readingMinutes: number;
    onNavigate: (path: string) => void;
}) => {
    const [imgError, setImgError] = useState(false);
    const cat = getBlogCategoryMeta(category);
    const accent = cat.color || '#22D3EE';

    useEffect(() => {
        setImgError(false);
    }, [coverImage]);

    return (
        <button
            type="button"
            onClick={() => onNavigate(`/blog/${slug}`)}
            className="group relative min-h-[192px] flex-1 rounded-vj overflow-hidden border border-vj-hairline hover:border-vj-border bg-vj-surface flex flex-col justify-end p-5 text-left transition-colors duration-150 cursor-pointer"
        >
            {coverImage && !imgError ? (
                <img
                    src={coverImage}
                    alt={title}
                    loading="lazy"
                    decoding="async"
                    onError={() => setImgError(true)}
                    className="absolute inset-0 w-full h-full object-cover"
                />
            ) : (
                <div
                    className="absolute inset-0 flex items-center justify-center bg-vj-surface-2"
                    aria-hidden="true"
                >
                    <FontAwesomeIcon
                        icon={faNewspaper}
                        className="text-4xl opacity-20 text-vj-muted"
                    />
                </div>
            )}

            {/* Linear dark bottom scrim */}
            <div
                className="pointer-events-none absolute inset-0"
                style={{
                    background:
                        'linear-gradient(to top, rgba(14,15,18,0.96) 10%, rgba(14,15,18,0.72) 55%, rgba(14,15,18,0.22) 100%)',
                }}
                aria-hidden="true"
            />

            <div className="relative z-10 flex flex-col gap-2">
                <span className="inline-flex items-center gap-1.5 self-start px-2 py-0.5 rounded-md bg-vj-bg-deep/90 border border-vj-hairline text-xs font-medium text-vj-text-soft">
                    <span
                        className="w-1.5 h-1.5 rounded-full"
                        style={{ backgroundColor: accent }}
                        aria-hidden="true"
                    />
                    {cat.label}
                </span>

                <h3 className="text-base sm:text-lg font-semibold text-vj-text leading-snug line-clamp-2 group-hover:text-vj-yellow transition-colors">
                    {title}
                </h3>

                <div className="flex items-center gap-2 text-xs font-mono text-vj-text-soft">
                    <span>{dateLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                        <FontAwesomeIcon icon={faClock} className="text-xs" aria-hidden="true" />
                        {readingMinutes} min
                    </span>
                </div>
            </div>
        </button>
    );
};

export const HomeBlogSection = ({
    games,
    activeJams,
    catalogEnabled,
    gameDetailEnabled = true,
    jamsEnabled,
    docsEnabled,
    aboutEnabled = true,
    addGameEnabled,
    onNavigate,
}: HomeBlogSectionProps) => {
    const { posts, isLoading } = useBlogFeed({ publicPostsOnly: true });
    const [spotlightImgError, setSpotlightImgError] = useState(false);

    const { visualPosts, listPosts, totalPublished } = useMemo(
        () => splitEditorialBlogPosts(posts),
        [posts]
    );

    const publishedDocs = useMemo(() => (docsEnabled ? getAllDocs() : []), [docsEnabled]);

    const spotlightGame = useMemo(() => {
        if (!catalogEnabled) return undefined;
        return selectHomeFeaturedGames(games, 1)[0];
    }, [games, catalogEnabled]);

    // Build editorial Col 2 entries: up to 3 posts, optionally supplemented by published Docs if < 3 posts
    const columnTwoEntries = useMemo(() => {
        const items = listPosts.map((post) => {
            const cat = getBlogCategoryMeta(post.category);
            return {
                key: `post-${post.id}`,
                path: `/blog/${post.slug}`,
                dateLabel: formatBlogDate(post.publishedAt || post.createdAt),
                tag: cat.label,
                tagColor: cat.color || 'var(--vj-cyan)',
                title: post.title,
                excerpt: post.excerpt || 'Lee la crónica completa en el blog de Venezuela Juega.',
            };
        });

        if (items.length < 3 && publishedDocs.length > 0) {
            const needed = 3 - items.length;
            for (const doc of publishedDocs.slice(0, needed)) {
                items.push({
                    key: `doc-${doc.slug}`,
                    path: `/docs/${doc.slug}`,
                    dateLabel: `${doc.readingTime ?? 5} min de lectura`,
                    tag: 'Recurso',
                    tagColor: 'var(--vj-cyan)',
                    title: doc.title,
                    excerpt: doc.description,
                });
            }
        }
        return items;
    }, [listPosts, publishedDocs]);

    const spotlight = useMemo(() => {
        if (jamsEnabled && activeJams.length > 0) {
            const jam = activeJams[0];
            return {
                badge: jam.status === 'active' || jam.status === 'open' ? 'En curso' : 'Próximamente',
                badgeBg: 'bg-vj-surface-2 border-vj-yellow/40 text-vj-yellow',
                title: jam.name,
                subtitle: jam.tagline || 'Participa en la maratón de desarrollo venezolana.',
                image: jam.logo || jam.heroImage || '',
                fallbackIcon: faTrophy,
                ctaLabel: 'Explorar Game Jam',
                onClick: () => onNavigate(`/jam/${jam.slug}`),
            };
        }

        if (spotlightGame && gameDetailEnabled) {
            return {
                badge: spotlightGame.isHighlighted ? 'Destacado' : 'Catálogo',
                badgeBg: 'bg-vj-yellow text-vj-ink border-transparent',
                title: spotlightGame.title,
                subtitle:
                    spotlightGame.pitch ||
                    spotlightGame.developers?.join(', ') ||
                    'Título destacado de la industria venezolana.',
                image: getGameCoverSrc(spotlightGame),
                fallbackIcon: faStar,
                ctaLabel: 'Ver ficha del juego',
                onClick: () => onNavigate(`/game/${spotlightGame.slug}`),
            };
        }

        if (publishedDocs.length > 0) {
            const doc = publishedDocs[0];
            return {
                badge: 'Recurso',
                badgeBg: 'bg-vj-surface-2 border-vj-hairline text-vj-text-soft',
                title: doc.title,
                subtitle: doc.description,
                image: doc.coverImage || '',
                fallbackIcon: faBookOpen,
                ctaLabel: 'Leer guía completa',
                onClick: () => onNavigate(`/docs/${doc.slug}`),
            };
        }

        const fallbackPath = addGameEnabled ? '/add-game' : aboutEnabled ? '/about' : '/blog';
        const fallbackLabel = addGameEnabled
            ? 'Añadir un juego'
            : aboutEnabled
              ? 'Sobre Venezuela Juega'
              : 'Explorar el Blog';

        return {
            badge: 'Comunidad',
            badgeBg: 'bg-vj-surface-2 border-vj-hairline text-vj-text-soft',
            title: 'Impulsa el archivo nacional',
            subtitle: 'Documenta proyectos, colabora con la base de datos o conoce la iniciativa.',
            image: '',
            fallbackIcon: addGameEnabled ? faRocket : faUsers,
            ctaLabel: fallbackLabel,
            onClick: () => onNavigate(fallbackPath),
        };
    }, [jamsEnabled, activeJams, spotlightGame, gameDetailEnabled, publishedDocs, addGameEnabled, aboutEnabled, onNavigate]);

    useEffect(() => {
        setSpotlightImgError(false);
    }, [spotlight.image]);

    if (isLoading) {
        return (
            <section aria-label="Cargando artículos del blog" className="space-y-5">
                <div className="flex items-center justify-between">
                    <div className="skeleton h-8 w-56 opacity-45" />
                    <div className="skeleton h-11 w-36 rounded-vj-sm opacity-40" />
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                    <div className="lg:col-span-4 flex flex-col gap-4">
                        <div className="skeleton h-48 rounded-vj opacity-45" />
                        <div className="skeleton h-48 rounded-vj opacity-45" />
                    </div>
                    <div className="lg:col-span-4 space-y-4">
                        <div className="skeleton h-28 rounded-vj-sm opacity-40" />
                        <div className="skeleton h-28 rounded-vj-sm opacity-40" />
                        <div className="skeleton h-28 rounded-vj-sm opacity-40" />
                    </div>
                    <div className="lg:col-span-4">
                        <div className="skeleton h-full min-h-[360px] rounded-vj opacity-45" />
                    </div>
                </div>
            </section>
        );
    }

    if (totalPublished === 0) {
        return null;
    }

    const hasColTwo = columnTwoEntries.length > 0;

    return (
        <section
            aria-labelledby="home-blog-heading"
            data-testid="home-blog-section"
            className="space-y-6"
        >
            <div className="flex flex-wrap items-center justify-between gap-4">
                <h2
                    id="home-blog-heading"
                    className="text-[length:var(--vj-text-h2)] font-semibold text-vj-text tracking-tight text-balance"
                >
                    Últimos del blog
                </h2>

                <button
                    type="button"
                    onClick={() => onNavigate('/blog')}
                    className="min-h-[40px] px-4 py-2 rounded-vj-sm bg-vj-surface hover:bg-vj-surface-2 border border-vj-hairline text-sm font-medium text-vj-text flex items-center gap-2 transition-colors cursor-pointer"
                >
                    <span>Explorar el Blog</span>
                    <FontAwesomeIcon
                        icon={faArrowRight}
                        className="text-xs text-vj-muted"
                        aria-hidden="true"
                    />
                </button>
            </div>

            {/* 3-Column Editorial Bento inspired by P98EZu ("Blog Posts") */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                {/* Col 1: Up to 2 Stacked Visual Cards */}
                <div
                    className={`${
                        hasColTwo ? 'lg:col-span-4' : 'lg:col-span-7'
                    } flex flex-col gap-4`}
                >
                    {visualPosts.map((post) => (
                        <BlogVisualCard
                            key={post.id}
                            slug={post.slug}
                            title={post.title}
                            coverImage={post.coverImage}
                            category={post.category}
                            dateLabel={formatBlogDate(post.publishedAt || post.createdAt)}
                            readingMinutes={post.readingTimeMinutes || 1}
                            onNavigate={onNavigate}
                        />
                    ))}
                </div>

                {/* Col 2: Clean Editorial List Items */}
                {hasColTwo && (
                    <div className="lg:col-span-4 flex flex-col justify-between rounded-vj border border-vj-hairline bg-vj-surface p-5 gap-4">
                        {columnTwoEntries.map((entry) => (
                            <button
                                key={entry.key}
                                type="button"
                                onClick={() => onNavigate(entry.path)}
                                className="group text-left pb-4 last:pb-0 border-b border-vj-hairline last:border-b-0 flex flex-col gap-1.5 cursor-pointer"
                            >
                                <div className="flex items-center gap-2 text-xs text-vj-muted">
                                    <span className="font-mono">{entry.dateLabel}</span>
                                    <span aria-hidden="true">·</span>
                                    <span className="font-medium text-vj-text-soft">
                                        {entry.tag}
                                    </span>
                                </div>
                                <h3 className="text-base font-medium text-vj-text leading-snug line-clamp-2 group-hover:text-vj-yellow transition-colors">
                                    {entry.title}
                                </h3>
                                <p className="text-sm text-vj-text-soft line-clamp-2 leading-relaxed">
                                    {entry.excerpt}
                                </p>
                            </button>
                        ))}
                    </div>
                )}

                {/* Col 3: Spotlight Card */}
                <div className={hasColTwo ? 'lg:col-span-4' : 'lg:col-span-5'}>
                    <div className="relative h-full min-h-[360px] rounded-vj bg-vj-surface border border-vj-hairline overflow-hidden flex flex-col justify-between">
                        <div className="relative z-10 p-6 flex flex-col items-center text-center gap-3 flex-1 justify-center">
                            <span
                                className={`inline-flex items-center px-2.5 py-1 rounded-md border text-xs font-medium ${spotlight.badgeBg}`}
                            >
                                {spotlight.badge}
                            </span>

                            <h3 className="text-xl sm:text-2xl font-semibold text-vj-text leading-tight line-clamp-2">
                                {spotlight.title}
                            </h3>

                            {spotlight.image && !spotlightImgError ? (
                                <div className="my-2 w-40 h-28 rounded-vj-sm overflow-hidden border border-vj-hairline bg-vj-bg-deep">
                                    <img
                                        src={spotlight.image}
                                        alt={spotlight.title}
                                        loading="lazy"
                                        decoding="async"
                                        onError={() => setSpotlightImgError(true)}
                                        className="w-full h-full object-cover"
                                    />
                                </div>
                            ) : (
                                <div className="my-2 w-16 h-16 rounded-vj-sm flex items-center justify-center border border-vj-hairline bg-vj-surface-2 text-vj-muted">
                                    <FontAwesomeIcon
                                        icon={spotlight.fallbackIcon}
                                        className="text-2xl"
                                        aria-hidden="true"
                                    />
                                </div>
                            )}

                            <p className="text-sm text-vj-text-soft line-clamp-2 max-w-xs">
                                {spotlight.subtitle}
                            </p>
                        </div>

                        {/* Bottom Action Strip */}
                        <div className="relative z-10 border-t border-vj-hairline bg-vj-bg-deep/50">
                            <button
                                type="button"
                                onClick={spotlight.onClick}
                                className="relative w-full min-h-[48px] px-5 py-3 flex items-center justify-center gap-2 text-sm font-medium text-vj-text hover:text-vj-yellow transition-colors cursor-pointer"
                            >
                                <span>{spotlight.ctaLabel}</span>
                                <FontAwesomeIcon
                                    icon={faArrowRight}
                                    className="text-xs text-vj-muted"
                                    aria-hidden="true"
                                />
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
};

export default HomeBlogSection;
