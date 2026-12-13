import { memo } from 'preact/compat';
import { useCallback, useEffect, useMemo, useState } from 'preact/hooks';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import {
    faArrowRight,
    faBullhorn,
    faChevronLeft,
    faChevronRight,
    faGamepad,
    faGlobe,
    faHeart,
    faPause,
    faPlay,
    faStar,
    faTrophy,
    faUsers,
} from '@fortawesome/free-solid-svg-icons';
import {
    faBluesky,
    faDiscord,
    faFacebook,
    faGithub,
    faInstagram,
    faItchIo,
    faKickstarter,
    faLinkedin,
    faPatreon,
    faReddit,
    faSteam,
    faTelegram,
    faThreads,
    faTiktok,
    faTwitch,
    faWhatsapp,
    faXTwitter,
    faYoutube,
} from '@fortawesome/free-brands-svg-icons';
import {
    getContrastTextColor,
    type HomePromoBannerIcon,
    type HomePromoBannerItem,
    type HomePromoBannersConfig,
} from '../promoBannersConfig';
import { useCommunityBanners } from '../hooks/useCommunityBanners';
import { useSwipeGesture } from '@/common/hooks/useSwipeGesture';

interface HomeCommunityBannerProps {
    onNavigate: (path: string) => void;
    /** Optional override (useful for tests or custom previews) */
    configOverride?: HomePromoBannersConfig;
}

const ICON_MAP: Record<HomePromoBannerIcon, IconDefinition> = {
    discord: faDiscord,
    instagram: faInstagram,
    youtube: faYoutube,
    twitch: faTwitch,
    tiktok: faTiktok,
    x: faXTwitter,
    telegram: faTelegram,
    whatsapp: faWhatsapp,
    github: faGithub,
    facebook: faFacebook,
    linkedin: faLinkedin,
    reddit: faReddit,
    bluesky: faBluesky,
    threads: faThreads,
    steam: faSteam,
    itch: faItchIo,
    patreon: faPatreon,
    kickstarter: faKickstarter,
    globe: faGlobe,
    star: faStar,
    users: faUsers,
    bullhorn: faBullhorn,
    trophy: faTrophy,
    gamepad: faGamepad,
    heart: faHeart,
};

interface BannerCardContentProps {
    banner: HomePromoBannerItem;
    onNavigate: (path: string) => void;
    compact?: boolean;
    controls?: preact.JSX.Element | null;
    dragOffset?: number;
    isDragging?: boolean;
}

const BannerCardContent = ({
    banner,
    onNavigate,
    compact = false,
    controls = null,
    dragOffset = 0,
    isDragging = false,
}: BannerCardContentProps) => {
    const icon = ICON_MAP[banner.icon] || faGlobe;
    const accent = banner.accentColor || '#FFD02B';
    const accentSecondary = banner.accentSecondary || accent;
    const ctaTextColor = getContrastTextColor(accent);
    const isExternal = banner.external ?? /^https?:\/\//i.test(banner.ctaUrl);

    return (
        <>
            {banner.backgroundImage && (
                <img
                    key={banner.id}
                    src={banner.backgroundImage}
                    alt=""
                    aria-hidden="true"
                    loading="lazy"
                    decoding="async"
                    className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-25 transition-opacity duration-500"
                />
            )}

            {/* Dynamic radial glow tinted with the active banner's accent */}
            <div
                className="pointer-events-none absolute inset-0 transition-all duration-500"
                style={{
                    background: `radial-gradient(ellipse 65% 130% at 8% 50%, ${accent}2E 0%, rgba(13,10,25,0.88) 58%, rgba(13,10,25,0.96) 100%)`,
                }}
                aria-hidden="true"
            />

            {/* Top 2px dynamic accent stripe */}
            <div
                className="pointer-events-none absolute top-0 left-0 right-0 h-[2px] transition-all duration-500"
                style={{
                    background: `linear-gradient(to right, ${accent}, ${accentSecondary}, transparent)`,
                }}
                aria-hidden="true"
            />

            {/* Main content row */}
            <div
                key={banner.id}
                className={`relative z-10 w-full flex flex-col ${
                    compact ? 'justify-between gap-4 flex-1' : 'md:flex-row md:items-center justify-between gap-5'
                } ${isDragging ? 'transition-none' : 'animate-fade-in transition-transform duration-200'}`}
                style={isDragging ? { transform: `translateX(${dragOffset}px)` } : undefined}
            >
                <div className="flex items-start gap-4 max-w-2xl min-w-0">
                    <span
                        className="hidden sm:flex w-11 h-11 rounded-vj-sm items-center justify-center border shrink-0 mt-0.5"
                        style={{
                            backgroundColor: `${accent}1F`,
                            borderColor: `${accent}55`,
                            color: accent,
                        }}
                        aria-hidden="true"
                    >
                        <FontAwesomeIcon icon={icon} className="text-lg" />
                    </span>

                    <div className="space-y-1 min-w-0">
                        {banner.eyebrow && (
                            <p
                                className="text-xs font-black uppercase tracking-[0.14em]"
                                style={{ color: accent }}
                            >
                                {banner.eyebrow}
                            </p>
                        )}
                        <h2
                            className={`${
                                compact ? 'text-lg sm:text-xl' : 'text-xl sm:text-2xl'
                            } font-black text-vj-text tracking-tight leading-snug`}
                        >
                            {banner.title}
                        </h2>
                        <p className="text-xs sm:text-sm text-vj-text-soft leading-relaxed">
                            {banner.description}
                        </p>
                        {banner.secondaryText && (
                            <p className="text-xs font-semibold text-vj-text/80 pt-0.5">
                                {banner.secondaryText}
                            </p>
                        )}
                    </div>
                </div>

                {/* Right CTA + Optional Carousel Controls */}
                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    {isExternal ? (
                        <a
                            href={banner.ctaUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="group inline-flex items-center justify-center gap-2.5 min-h-[44px] px-4 rounded-vj-sm font-black text-xs uppercase tracking-[0.06em] transition-all duration-200 hover:-translate-y-0.5"
                            style={{
                                backgroundColor: accent,
                                color: ctaTextColor,
                                boxShadow: `0 10px 24px -8px ${accent}80`,
                            }}
                        >
                            <FontAwesomeIcon icon={icon} className="text-sm" aria-hidden="true" />
                            <span>{banner.ctaLabel}</span>
                            <FontAwesomeIcon
                                icon={faArrowRight}
                                className="text-xs group-hover:translate-x-0.5 transition-transform"
                                aria-hidden="true"
                            />
                        </a>
                    ) : (
                        <button
                            type="button"
                            onClick={() => onNavigate(banner.ctaUrl)}
                            className="group inline-flex items-center justify-center gap-2.5 min-h-[44px] px-4 rounded-vj-sm font-black text-xs uppercase tracking-[0.06em] transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
                            style={{
                                backgroundColor: accent,
                                color: ctaTextColor,
                                boxShadow: `0 10px 24px -8px ${accent}80`,
                            }}
                        >
                            <FontAwesomeIcon icon={icon} className="text-sm" aria-hidden="true" />
                            <span>{banner.ctaLabel}</span>
                            <FontAwesomeIcon
                                icon={faArrowRight}
                                className="text-xs group-hover:translate-x-0.5 transition-transform"
                                aria-hidden="true"
                            />
                        </button>
                    )}

                    {controls}
                </div>
            </div>
        </>
    );
};

export const HomeCommunityBanner = memo(({
    onNavigate,
    configOverride,
}: HomeCommunityBannerProps) => {
    const liveConfig = useCommunityBanners();
    const config = configOverride ?? liveConfig;

    const activeBanners = useMemo(
        () =>
            config.banners
                .filter((b) => b.enabled !== false)
                .sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
        [config.banners]
    );

    const layoutMode = config.layoutMode === 'grid' ? 'grid' : 'carousel';
    const [activeIndex, setActiveIndex] = useState(0);
    const [isHoverOrFocusPaused, setIsHoverOrFocusPaused] = useState(false);
    const [isUserPaused, setIsUserPaused] = useState(false);

    useEffect(() => {
        if (activeBanners.length > 0 && activeIndex >= activeBanners.length) {
            setActiveIndex(0);
        }
    }, [activeBanners.length, activeIndex]);

    const goPrev = useCallback(() => {
        if (activeBanners.length <= 1) return;
        setActiveIndex((prev) => (prev - 1 + activeBanners.length) % activeBanners.length);
    }, [activeBanners.length]);

    const goNext = useCallback(() => {
        if (activeBanners.length <= 1) return;
        setActiveIndex((prev) => (prev + 1) % activeBanners.length);
    }, [activeBanners.length]);

    const { swipeHandlers, dragOffset, isDragging, isTouching } = useSwipeGesture({
        onSwipeLeft: goNext,
        onSwipeRight: goPrev,
        disabled: layoutMode !== 'carousel' || activeBanners.length <= 1,
        threshold: 40,
        maxDragOffset: 100,
        resistance: 0.5,
    });

    const isPaused = isHoverOrFocusPaused || isUserPaused || isTouching;

    useEffect(() => {
        if (layoutMode !== 'carousel' || !config.enabled || activeBanners.length <= 1 || isPaused) {
            return;
        }
        const reducedMotion =
            typeof window !== 'undefined' &&
            window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        if (reducedMotion) return;

        const timer = window.setInterval(() => {
            setActiveIndex((prev) => (prev + 1) % activeBanners.length);
        }, config.autoRotateMs);

        return () => window.clearInterval(timer);
    }, [layoutMode, config.enabled, config.autoRotateMs, activeBanners.length, isPaused]);

    if (!config.enabled || activeBanners.length === 0) return null;

    if (layoutMode === 'grid') {
        return (
            <section
                aria-label="Anuncios de comunidad"
                data-testid="home-community-banner"
                className={
                    activeBanners.length === 1
                        ? 'grid grid-cols-1 gap-4'
                        : 'grid grid-cols-1 lg:grid-cols-2 gap-4'
                }
            >
                {activeBanners.map((banner) => (
                    <article
                        key={banner.id}
                        className="relative overflow-hidden rounded-vj border border-vj-border-soft bg-vj-bg-deep min-h-[96px] px-5 py-4 sm:px-6 sm:py-4 flex flex-col justify-between gap-3 shadow-lg transition-colors duration-500"
                    >
                        <BannerCardContent banner={banner} onNavigate={onNavigate} compact />
                    </article>
                ))}
            </section>
        );
    }

    const current = activeBanners[activeIndex] || activeBanners[0];
    const accent = current.accentColor || '#FFD02B';

    const carouselControls =
        activeBanners.length > 1 ? (
            <div className="flex items-center gap-1.5 ml-1">
                <button
                    type="button"
                    onClick={goPrev}
                    aria-label="Banner anterior"
                    className="vj-hit-44 w-10 h-10 rounded-vj-sm bg-vj-surface/80 hover:bg-vj-surface-2 border border-vj-border hover:border-vj-yellow text-vj-text flex items-center justify-center transition-colors cursor-pointer"
                >
                    <FontAwesomeIcon icon={faChevronLeft} className="text-xs" aria-hidden="true" />
                </button>
                <button
                    type="button"
                    onClick={goNext}
                    aria-label="Siguiente banner"
                    className="vj-hit-44 w-10 h-10 rounded-vj-sm bg-vj-surface/80 hover:bg-vj-surface-2 border border-vj-border hover:border-vj-yellow text-vj-text flex items-center justify-center transition-colors cursor-pointer"
                >
                    <FontAwesomeIcon icon={faChevronRight} className="text-xs" aria-hidden="true" />
                </button>
                <button
                    type="button"
                    onClick={() => setIsUserPaused((prev) => !prev)}
                    aria-pressed={isUserPaused}
                    aria-label={isUserPaused ? 'Reanudar banners de comunidad' : 'Pausar banners de comunidad'}
                    className="vj-hit-44 w-10 h-10 rounded-vj-sm bg-vj-surface/80 hover:bg-vj-surface-2 border border-vj-border hover:border-vj-yellow text-vj-text flex items-center justify-center transition-colors cursor-pointer"
                >
                    <FontAwesomeIcon
                        icon={isUserPaused ? faPlay : faPause}
                        className="text-xs"
                        aria-hidden="true"
                    />
                </button>
            </div>
        ) : null;

    return (
        <section
            aria-label="Anuncios de comunidad"
            aria-roledescription={activeBanners.length > 1 ? 'carousel' : undefined}
            data-testid="home-community-banner"
            onMouseEnter={() => setIsHoverOrFocusPaused(true)}
            onMouseLeave={() => setIsHoverOrFocusPaused(false)}
            onFocusIn={() => setIsHoverOrFocusPaused(true)}
            onFocusOut={(event: FocusEvent) => {
                const next = event.relatedTarget as Node | null;
                if (!next || !(event.currentTarget as HTMLElement).contains(next)) {
                    setIsHoverOrFocusPaused(false);
                }
            }}
            onKeyDown={(e) => {
                if (activeBanners.length <= 1) return;
                if (e.key === 'ArrowLeft') {
                    e.preventDefault();
                    goPrev();
                } else if (e.key === 'ArrowRight') {
                    e.preventDefault();
                    goNext();
                }
            }}
            {...swipeHandlers}
            className="relative overflow-hidden rounded-vj border border-vj-border-soft bg-vj-bg-deep min-h-[96px] px-5 py-4 sm:px-6 sm:py-4 flex flex-col justify-between gap-3 shadow-lg transition-colors duration-500 touch-pan-y"
        >
            <BannerCardContent
                banner={current}
                onNavigate={onNavigate}
                controls={carouselControls}
                dragOffset={dragOffset}
                isDragging={isDragging}
            />

            {/* Subtle bottom pagination dashes */}
            {activeBanners.length > 1 && (
                <div
                    className="relative z-10 flex items-center gap-1"
                    role="tablist"
                    aria-label="Cambiar banner de comunidad"
                >
                    {activeBanners.map((banner, idx) => {
                        const isCurrent = idx === activeIndex;
                        return (
                            <button
                                key={banner.id}
                                type="button"
                                role="tab"
                                aria-selected={isCurrent}
                                aria-label={banner.title}
                                onClick={() => setActiveIndex(idx)}
                                className="vj-hit-44 min-w-[28px] min-h-[28px] inline-flex items-center justify-center rounded-vj-sm cursor-pointer"
                            >
                                <span
                                    aria-hidden="true"
                                    className="block h-1 rounded-vj-sm transition-all duration-300"
                                    style={{
                                        width: isCurrent ? '24px' : '14px',
                                        backgroundColor: isCurrent ? accent : '#42375E',
                                    }}
                                />
                            </button>
                        );
                    })}
                </div>
            )}
        </section>
    );
});

export default HomeCommunityBanner;
