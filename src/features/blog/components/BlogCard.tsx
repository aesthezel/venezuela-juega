import { h } from 'preact';
import { memo } from 'preact/compat';
import { route } from 'preact-router';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faHeart,
    faBookmark,
    faComment,
    faClock,
    faEye,
    faArrowRight,
} from '@fortawesome/free-solid-svg-icons';
import { getBlogCategoryMeta } from '../categories';
import {
    BlogActivityView,
    BlogPostStatsView,
    BlogPostView,
    PublicProfileView,
    formatBlogDate,
    shortIdentity,
} from '../types';

interface BlogCardProps {
    post: BlogPostView;
    stats?: BlogPostStatsView;
    authorProfile?: PublicProfileView;
    myActivity?: BlogActivityView;
    onToggleLike: (postId: bigint) => void;
    onToggleSave: (postId: bigint) => void;
}

const BlogCard = memo(
    ({ post, stats, authorProfile, myActivity, onToggleLike, onToggleSave }: BlogCardProps) => {
        const cat = getBlogCategoryMeta(post.category);
        const accent = cat.color || '#00a185';
        const href = `/blog/${post.slug}`;
        const authorName = authorProfile?.displayName || shortIdentity(post.authorId);

        const handleOpen = (e: MouseEvent) => {
            if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                e.preventDefault();
                route(href);
            }
        };

        return (
            <article
                className="group flex flex-col rounded-vj border border-vj-border bg-vj-surface overflow-hidden transition-colors duration-300 hover:-translate-y-0.5 hover:border-vj-cyan/60 hover:shadow-[0_18px_40px_-18px_rgba(0,0,0,0.9)]"
                style={{ boxShadow: `inset 0 1px 0 0 ${accent}18` }}
            >
                <a href={href} onClick={handleOpen} className="block relative aspect-[16/9] bg-vj-surface-2 overflow-hidden">
                    {post.coverImage ? (
                        <img
                            src={post.coverImage}
                            alt={post.title}
                            loading="lazy"
                            className="w-full h-full object-cover transition-transform duration-500"
                        />
                    ) : (
                        <div
                            className="w-full h-full flex items-center justify-center"
                            style={{ background: `linear-gradient(135deg, ${accent}25, #141519)` }}
                            aria-hidden="true"
                        >
                            <FontAwesomeIcon icon={cat.faIcon} className="text-4xl" style={{ color: accent }} />
                        </div>
                    )}

                    <div className="absolute top-3 left-3 flex items-center gap-2">
                        <span
                            className="text-xs font-semibold tracking-[0.01em] px-2.5 py-1 rounded-vj-sm border backdrop-blur-md"
                            style={{
                                color: accent,
                                background: 'rgba(14, 15, 18, 0.88)',
                                borderColor: `${accent}66`,
                            }}
                        >
                            <FontAwesomeIcon icon={cat.faIcon} className="mr-1.5 text-[11px]" aria-hidden="true" />
                            <span>{cat.label}</span>
                        </span>
                        {post.status !== 'published' && (
                            <span className="text-xs font-semibold tracking-[0.01em] px-2.5 py-1 rounded-vj-sm bg-vj-yellow text-vj-ink">
                                {post.status === 'draft' ? 'Borrador' : 'Archivado'}
                            </span>
                        )}
                    </div>
                </a>

                <div className="flex flex-col flex-1 p-5 sm:p-6 gap-3.5">
                    <div className="flex items-center justify-between text-xs text-vj-muted">
                        <span className="font-semibold text-vj-text-soft truncate max-w-[55%]">
                            {authorName}
                        </span>
                        <span className="flex items-center gap-1.5 flex-shrink-0">
                            <FontAwesomeIcon icon={faClock} className="text-xs" aria-hidden="true" />
                            <span>{post.readingTimeMinutes} min · {formatBlogDate(post.publishedAt || post.createdAt)}</span>
                        </span>
                    </div>

                    <a href={href} onClick={handleOpen} className="block space-y-2 flex-1 rounded-vj-sm">
                        <h2 className="text-lg font-semibold text-vj-text group-hover:text-vj-yellow transition-colors line-clamp-2 leading-snug text-balance">
                            {post.title}
                        </h2>
                        {post.excerpt && (
                            <p className="text-sm text-vj-text-soft line-clamp-3 leading-relaxed text-pretty">
                                {post.excerpt}
                            </p>
                        )}
                    </a>

                    {post.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                            {post.tags.slice(0, 4).map((tag) => (
                                <span
                                    key={tag}
                                    className="text-xs font-semibold px-2.5 py-0.5 rounded-vj-sm bg-vj-surface-2 border border-vj-border text-vj-text-soft"
                                >
                                    #{tag}
                                </span>
                            ))}
                        </div>
                    )}

                    <div className="flex items-center justify-between gap-2 pt-3.5 mt-auto border-t border-vj-border/70 text-xs text-vj-muted">
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => onToggleLike(post.idBigInt)}
                                aria-pressed={Boolean(myActivity?.hasLiked)}
                                aria-label={`Me gusta (${stats?.totalLikes ?? 0}) en ${post.title}`}
                                className={`vj-hit-44 inline-flex items-center gap-1.5 min-h-[36px] px-2.5 rounded-vj-sm border transition-colors cursor-pointer ${
                                    myActivity?.hasLiked
                                        ? 'border-vj-red/60 bg-vj-red/15 text-vj-red'
                                        : 'border-vj-border bg-vj-surface-2 text-vj-text-soft hover:text-vj-text hover:border-vj-cyan'
                                }`}
                            >
                                <FontAwesomeIcon icon={faHeart} className="text-xs" aria-hidden="true" />
                                <span className="font-bold">{stats?.totalLikes ?? 0}</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => onToggleSave(post.idBigInt)}
                                aria-pressed={Boolean(myActivity?.isSaved)}
                                aria-label={`Guardar (${stats?.totalSaves ?? 0}) ${post.title}`}
                                className={`vj-hit-44 inline-flex items-center gap-1.5 min-h-[36px] px-2.5 rounded-vj-sm border transition-colors cursor-pointer ${
                                    myActivity?.isSaved
                                        ? 'border-vj-yellow/60 bg-vj-yellow/15 text-vj-yellow'
                                        : 'border-vj-border bg-vj-surface-2 text-vj-text-soft hover:text-vj-text hover:border-vj-cyan'
                                }`}
                            >
                                <FontAwesomeIcon icon={faBookmark} className="text-xs" aria-hidden="true" />
                                <span className="font-bold">{stats?.totalSaves ?? 0}</span>
                            </button>
                        </div>

                        <div className="flex items-center gap-3">
                            <span className="inline-flex items-center gap-1 text-vj-muted" title="Comentarios">
                                <FontAwesomeIcon icon={faComment} className="text-xs" aria-hidden="true" />
                                <span>{stats?.totalComments ?? 0}</span>
                            </span>
                            <span className="inline-flex items-center gap-1 text-vj-muted" title="Vistas">
                                <FontAwesomeIcon icon={faEye} className="text-xs" aria-hidden="true" />
                                <span>{stats?.totalViews ?? 0}</span>
                            </span>
                            <a
                                href={href}
                                onClick={handleOpen}
                                className="vj-hit-44 inline-flex items-center gap-1 font-bold tracking-[0.01em] text-xs transition-colors group-hover:gap-2 rounded-vj-sm px-1"
                                style={{ color: accent }}
                            >
                                <span>Leer</span>
                                <FontAwesomeIcon icon={faArrowRight} className="text-xs" aria-hidden="true" />
                            </a>
                        </div>
                    </div>
                </div>
            </article>
        );
    }
);

export default BlogCard;
