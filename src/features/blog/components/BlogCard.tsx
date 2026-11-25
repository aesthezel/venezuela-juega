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
        const href = `/blog/${post.slug}`;
        const authorName = authorProfile?.displayName || shortIdentity(post.authorId);

        const handleOpen = (e: MouseEvent) => {
            if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                e.preventDefault();
                route(href);
            }
        };

        return (
            <article className="group flex flex-col rounded-3xl border border-surface-700 bg-base-200/50 backdrop-blur-sm overflow-hidden shadow-xl hover:border-accent-teal/50 transition-all duration-300">
                <a href={href} onClick={handleOpen} className="block relative aspect-[16/9] bg-base-300/60 overflow-hidden">
                    {post.coverImage ? (
                        <img
                            src={post.coverImage}
                            alt={post.title}
                            loading="lazy"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                    ) : (
                        <div
                            className="w-full h-full flex items-center justify-center text-5xl"
                            style={{ background: `linear-gradient(135deg, ${cat.color}25, #0f172a)` }}
                            aria-hidden="true"
                        >
                            {cat.icon}
                        </div>
                    )}

                    <div className="absolute top-3 left-3 flex items-center gap-2">
                        <span
                            className="text-[11px] font-black px-3 py-1 rounded-full border backdrop-blur-md"
                            style={{
                                color: cat.color,
                                background: `${cat.color}22`,
                                borderColor: `${cat.color}55`,
                            }}
                        >
                            <span aria-hidden="true" className="mr-1">{cat.icon}</span>
                            {cat.label}
                        </span>
                        {post.status !== 'published' && (
                            <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-500/50 text-amber-300 backdrop-blur-md">
                                {post.status}
                            </span>
                        )}
                    </div>
                </a>

                <div className="flex flex-col flex-1 p-5 gap-3">
                    <div className="flex items-center justify-between text-xs text-base-content/50">
                        <span className="font-semibold text-base-content/75 truncate max-w-[60%]">
                            {authorName}
                        </span>
                        <span className="flex items-center gap-1.5 flex-shrink-0">
                            <FontAwesomeIcon icon={faClock} className="text-[10px]" />
                            {post.readingTimeMinutes} min · {formatBlogDate(post.publishedAt || post.createdAt)}
                        </span>
                    </div>

                    <a href={href} onClick={handleOpen} className="block space-y-2 flex-1">
                        <h2 className="text-lg font-black text-white group-hover:text-accent-teal transition-colors line-clamp-2 leading-snug">
                            {post.title}
                        </h2>
                        {post.excerpt && (
                            <p className="text-sm text-base-content/65 line-clamp-3 leading-relaxed">
                                {post.excerpt}
                            </p>
                        )}
                    </a>

                    {post.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                            {post.tags.slice(0, 4).map((tag) => (
                                <span
                                    key={tag}
                                    className="text-[10px] font-bold px-2 py-0.5 rounded-full border border-surface-700 text-base-content/55"
                                >
                                    #{tag}
                                </span>
                            ))}
                        </div>
                    )}

                    <div className="flex items-center justify-between pt-3 mt-1 border-t border-surface-700/60 text-xs text-base-content/60">
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => onToggleLike(post.idBigInt)}
                                aria-pressed={Boolean(myActivity?.hasLiked)}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border transition-colors cursor-pointer ${
                                    myActivity?.hasLiked
                                        ? 'border-rose-500/50 bg-rose-500/15 text-rose-400'
                                        : 'border-surface-700 hover:text-white'
                                }`}
                                title="Me gusta"
                            >
                                <FontAwesomeIcon icon={faHeart} className="text-[11px]" />
                                <span className="font-bold">{stats?.totalLikes ?? 0}</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => onToggleSave(post.idBigInt)}
                                aria-pressed={Boolean(myActivity?.isSaved)}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border transition-colors cursor-pointer ${
                                    myActivity?.isSaved
                                        ? 'border-amber-500/50 bg-amber-500/15 text-amber-400'
                                        : 'border-surface-700 hover:text-white'
                                }`}
                                title="Guardar artículo"
                            >
                                <FontAwesomeIcon icon={faBookmark} className="text-[11px]" />
                                <span className="font-bold">{stats?.totalSaves ?? 0}</span>
                            </button>
                        </div>

                        <div className="flex items-center gap-3 text-base-content/50">
                            <span className="inline-flex items-center gap-1" title="Comentarios">
                                <FontAwesomeIcon icon={faComment} className="text-[11px]" />
                                {stats?.totalComments ?? 0}
                            </span>
                            <span className="inline-flex items-center gap-1" title="Vistas">
                                <FontAwesomeIcon icon={faEye} className="text-[11px]" />
                                {stats?.totalViews ?? 0}
                            </span>
                        </div>
                    </div>
                </div>
            </article>
        );
    }
);

export default BlogCard;
