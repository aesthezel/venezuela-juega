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
    const accent = cat.color || '#00a185';

    useEffect(() => {
        setImgError(false);
    }, [coverImage]);

    return (
        <button
            type="button"
            onClick={() => onNavigate(`/blog/${slug}`)}
            className="group relative min-h-[192px] flex-1 rounded-2xl overflow-hidden border border-white/10 hover:border-white/25 bg-surface-900 flex flex-col justify-end p-5 text-left transition-all duration-300 cursor-pointer shadow-lg"
        >
            {coverImage && !imgError ? (
                <img
                    src={coverImage}
                    alt={title}
                    loading="lazy"
                    decoding="async"
                    onError={() => setImgError(true)}
                    className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
            ) : (
                <div
                    className="absolute inset-0 flex items-center justify-center"
                    style={{
                        background: `linear-gradient(135deg, ${accent}33 0%, #18131e 65%, #0d0a11 100%)`,
                    }}
                    aria-hidden="true"
                >
                    <FontAwesomeIcon
                        icon={faNewspaper}
                        className="text-4xl opacity-20 text-white"
                    />
                </div>
            )}

            {/* Linear dark bottom scrim matching P98EZu visual cards */}
            <div
                className="pointer-events-none absolute inset-0"
                style={{
                    background:
                        'linear-gradient(to top, rgba(10,8,13,0.96) 10%, rgba(10,8,13,0.72) 55%, rgba(10,8,13,0.22) 100%)',
                }}
                aria-hidden="true"
            />

            <div className="relative z-10 flex flex-col gap-2">
                <span className="inline-flex items-center gap-1.5 self-start px-2.5 py-0.5 rounded-full bg-surface-950/75 border border-white/15 text-[10px] font-black uppercase tracking-wider text-white/90 backdrop-blur-md">
                    <span
                        className="w-1.5 h-1.5 rounded-full"
                        style={{ backgroundColor: accent }}
                        aria-hidden="true"
                    />
                    {cat.label}
                </span>

                <h3 className="text-base sm:text-lg font-extrabold text-white leading-snug line-clamp-2 group-hover:text-accent-teal transition-colors">
                    {title}
                </h3>

                <div className="flex items-center gap-2 text-[11px] text-base-content/70">
                    <span>{dateLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                        <FontAwesomeIcon icon={faClock} className="text-[10px]" aria-hidden="true" />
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
                tagColor: cat.color || '#00a185',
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
                    tagColor: '#457cd6',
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
            const accent = jam.accentColor || '#f97316';
            return {
                badge: jam.status === 'active' || jam.status === 'open' ? 'EN CURSO' : 'PRÓXIMAMENTE',
                badgeBg: 'bg-accent-orange/25 border-accent-orange/45 text-amber-200',
                glow: accent,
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
                badge: spotlightGame.isHighlighted ? 'DESTACADO' : 'CATÁLOGO',
                badgeBg: 'bg-brand-gold text-surface-950 border-brand-gold/60',
                glow: '#f2b63d',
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
                badge: 'RECURSO',
                badgeBg: 'bg-primary/25 border-primary/45 text-blue-200',
                glow: '#457cd6',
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
            badge: 'COMUNIDAD',
            badgeBg: 'bg-accent-teal/25 border-accent-teal/45 text-teal-200',
            glow: '#00a185',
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
                    <div className="skeleton h-10 w-36 opacity-40" />
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                    <div className="lg:col-span-4 flex flex-col gap-4">
                        <div className="skeleton h-48 rounded-2xl opacity-45" />
                        <div className="skeleton h-48 rounded-2xl opacity-45" />
                    </div>
                    <div className="lg:col-span-4 space-y-4">
                        <div className="skeleton h-28 rounded-xl opacity-40" />
                        <div className="skeleton h-28 rounded-xl opacity-40" />
                        <div className="skeleton h-28 rounded-xl opacity-40" />
                    </div>
                    <div className="lg:col-span-4">
                        <div className="skeleton h-full min-h-[360px] rounded-2xl opacity-45" />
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
            {/* Section Header matching P98EZu top bar */}
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <p className="text-[11px] font-black uppercase tracking-[0.22em] text-accent-teal mb-2">
                        Comunidad y Crónicas
                    </p>
                    <h2
                        id="home-blog-heading"
                        className="text-3xl sm:text-4xl md:text-[2.65rem] font-black text-white tracking-[-0.03em] leading-[1.05]"
                    >
                        Últimos del Blog
                    </h2>
                    <p className="text-sm sm:text-base text-base-content/65 mt-2">
                        Noticias, devlogs, entrevistas y análisis de la escena local
                    </p>
                </div>

                <button
                    type="button"
                    onClick={() => onNavigate('/blog')}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-bold text-white flex items-center gap-2 transition-colors cursor-pointer group"
                >
                    <span>Explorar el Blog</span>
                    <FontAwesomeIcon
                        icon={faArrowRight}
                        className="text-[11px] text-accent-teal group-hover:translate-x-0.5 transition-transform"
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
                    <div className="lg:col-span-4 flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-base-200/45 p-5 gap-4">
                        {columnTwoEntries.map((entry) => (
                            <button
                                key={entry.key}
                                type="button"
                                onClick={() => onNavigate(entry.path)}
                                className="group text-left pb-4 last:pb-0 border-b border-white/[0.08] last:border-b-0 flex flex-col gap-1.5 cursor-pointer"
                            >
                                <div className="flex items-center gap-2 text-[11px] text-base-content/55">
                                    <span>{entry.dateLabel}</span>
                                    <span aria-hidden="true">·</span>
                                    <span
                                        className="font-bold uppercase tracking-wider text-[10px]"
                                        style={{ color: entry.tagColor }}
                                    >
                                        {entry.tag}
                                    </span>
                                </div>
                                <h3 className="text-base font-extrabold text-white leading-snug line-clamp-2 group-hover:text-accent-teal transition-colors">
                                    {entry.title}
                                </h3>
                                <p className="text-xs sm:text-sm text-base-content/65 line-clamp-2 leading-relaxed">
                                    {entry.excerpt}
                                </p>
                            </button>
                        ))}
                    </div>
                )}

                {/* Col 3: Spotlight Card echoing I1Jvd in P98EZu */}
                <div className={hasColTwo ? 'lg:col-span-4' : 'lg:col-span-5'}>
                    <div className="relative h-full min-h-[360px] rounded-2xl bg-surface-950/90 border border-white/10 overflow-hidden flex flex-col justify-between shadow-xl">
                        {/* Ambient Radial Glow */}
                        <div
                            className="pointer-events-none absolute -top-16 left-1/2 -translate-x-1/2 w-80 h-64 rounded-full blur-3xl opacity-30"
                            style={{ backgroundColor: spotlight.glow }}
                            aria-hidden="true"
                        />

                        <div className="relative z-10 p-6 flex flex-col items-center text-center gap-3 flex-1 justify-center">
                            <span
                                className={`inline-flex items-center px-2.5 py-1 rounded-md border text-[10px] font-black uppercase tracking-wider ${spotlight.badgeBg}`}
                            >
                                {spotlight.badge}
                            </span>

                            <h3 className="text-xl sm:text-2xl font-black text-white leading-tight line-clamp-2">
                                {spotlight.title}
                            </h3>

                            {spotlight.image && !spotlightImgError ? (
                                <div className="my-2 w-40 h-28 rounded-xl overflow-hidden border border-white/15 bg-surface-900 shadow-2xl">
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
                                <div
                                    className="my-2 w-20 h-20 rounded-2xl flex items-center justify-center border border-white/15 bg-white/[0.05]"
                                    style={{ color: spotlight.glow }}
                                >
                                    <FontAwesomeIcon
                                        icon={spotlight.fallbackIcon}
                                        className="text-3xl"
                                        aria-hidden="true"
                                    />
                                </div>
                            )}

                            <p className="text-xs sm:text-sm text-base-content/70 line-clamp-2 max-w-xs">
                                {spotlight.subtitle}
                            </p>
                        </div>

                        {/* Warm Bottom Action Strip */}
                        <div className="relative z-10 border-t border-white/10">
                            <div
                                className="pointer-events-none absolute inset-0 opacity-20"
                                style={{
                                    background: `radial-gradient(ellipse at 50% 100%, ${spotlight.glow}, transparent 75%)`,
                                }}
                                aria-hidden="true"
                            />
                            <button
                                type="button"
                                onClick={spotlight.onClick}
                                className="relative w-full min-h-[52px] px-5 py-3 flex items-center justify-center gap-2 text-sm font-bold text-white hover:text-accent-teal transition-colors cursor-pointer group"
                            >
                                <span>{spotlight.ctaLabel}</span>
                                <FontAwesomeIcon
                                    icon={faArrowRight}
                                    className="text-xs group-hover:translate-x-1 transition-transform"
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
