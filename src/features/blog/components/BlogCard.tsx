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
                className="group flex flex-col rounded-2xl border border-surface-700 bg-base-200/60 backdrop-blur-sm overflow-hidden transition-all duration-300 hover:-translate-y-0.5 hover:border-surface-400/50 hover:shadow-[0_18px_40px_-18px_rgba(0,0,0,0.9)]"
                style={{ boxShadow: `inset 0 1px 0 0 ${accent}18` }}
            >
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
                            style={{ background: `linear-gradient(135deg, ${accent}25, #0f172a)` }}
                            aria-hidden="true"
                        >
                            {cat.icon}
                        </div>
                    )}

                    <div className="absolute top-3 left-3 flex items-center gap-2">
                        <span
                            className="text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full border backdrop-blur-md"
                            style={{
                                color: accent,
                                background: `${accent}24`,
                                borderColor: `${accent}55`,
                            }}
                        >
                            <span aria-hidden="true" className="mr-1">{cat.icon}</span>
                            {cat.label}
                        </span>
                        {post.status !== 'published' && (
                            <span className="text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full bg-brand-gold/15 border border-brand-gold/45 text-brand-gold backdrop-blur-md">
                                {post.status === 'draft' ? 'Borrador' : 'Archivado'}
                            </span>
                        )}
                    </div>
                </a>

                <div className="flex flex-col flex-1 p-5 sm:p-6 gap-3.5">
                    <div className="flex items-center justify-between text-xs text-base-content/55">
                        <span className="font-semibold text-base-content/80 truncate max-w-[55%]">
                            {authorName}
                        </span>
                        <span className="flex items-center gap-1.5 flex-shrink-0">
                            <FontAwesomeIcon icon={faClock} className="text-[10px]" aria-hidden="true" />
                            {post.readingTimeMinutes} min · {formatBlogDate(post.publishedAt || post.createdAt)}
                        </span>
                    </div>

                    <a href={href} onClick={handleOpen} className="block space-y-2 flex-1">
                        <h2 className="text-lg font-black text-white group-hover:text-accent-teal transition-colors line-clamp-2 leading-snug text-balance">
                            {post.title}
                        </h2>
                        {post.excerpt && (
                            <p className="text-sm text-base-content/65 line-clamp-3 leading-relaxed text-pretty">
                                {post.excerpt}
                            </p>
                        )}
                    </a>

                    {post.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                            {post.tags.slice(0, 4).map((tag) => (
                                <span
                                    key={tag}
                                    className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-base-300/70 border border-surface-700 text-base-content/60"
                                >
                                    #{tag}
                                </span>
                            ))}
                        </div>
                    )}

                    <div className="flex items-center justify-between gap-2 pt-3.5 mt-auto border-t border-surface-700/70 text-xs text-base-content/60">
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => onToggleLike(post.idBigInt)}
                                aria-pressed={Boolean(myActivity?.hasLiked)}
                                aria-label={`Me gusta (${stats?.totalLikes ?? 0}) en ${post.title}`}
                                className={`inline-flex items-center gap-1.5 min-h-8 px-2.5 rounded-xl border transition-colors cursor-pointer ${
                                    myActivity?.hasLiked
                                        ? 'border-rose-500/50 bg-rose-500/15 text-rose-300'
                                        : 'border-surface-700 bg-base-300/40 hover:text-white hover:border-surface-500'
                                }`}
                            >
                                <FontAwesomeIcon icon={faHeart} className="text-[11px]" aria-hidden="true" />
                                <span className="font-bold">{stats?.totalLikes ?? 0}</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => onToggleSave(post.idBigInt)}
                                aria-pressed={Boolean(myActivity?.isSaved)}
                                aria-label={`Guardar (${stats?.totalSaves ?? 0}) ${post.title}`}
                                className={`inline-flex items-center gap-1.5 min-h-8 px-2.5 rounded-xl border transition-colors cursor-pointer ${
                                    myActivity?.isSaved
                                        ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                                        : 'border-surface-700 bg-base-300/40 hover:text-white hover:border-surface-500'
                                }`}
                            >
                                <FontAwesomeIcon icon={faBookmark} className="text-[11px]" aria-hidden="true" />
                                <span className="font-bold">{stats?.totalSaves ?? 0}</span>
                            </button>
                        </div>

                        <div className="flex items-center gap-3">
                            <span className="inline-flex items-center gap-1 text-base-content/50" title="Comentarios">
                                <FontAwesomeIcon icon={faComment} className="text-[11px]" aria-hidden="true" />
                                {stats?.totalComments ?? 0}
                            </span>
                            <span className="inline-flex items-center gap-1 text-base-content/50" title="Vistas">
                                <FontAwesomeIcon icon={faEye} className="text-[11px]" aria-hidden="true" />
                                {stats?.totalViews ?? 0}
                            </span>
                            <a
                                href={href}
                                onClick={handleOpen}
                                className="inline-flex items-center gap-1 font-bold uppercase tracking-wider text-[10px] transition-all group-hover:gap-2"
                                style={{ color: accent }}
                            >
                                <span>Leer</span>
                                <FontAwesomeIcon icon={faArrowRight} className="text-[9px]" aria-hidden="true" />
                            </a>
                        </div>
                    </div>
                </div>
            </article>
        );
    }
);

export default BlogCard;
