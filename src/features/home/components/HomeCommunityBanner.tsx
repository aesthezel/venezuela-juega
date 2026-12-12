import { memo } from 'preact/compat';
import { useCallback, useEffect, useMemo, useState } from 'preact/hooks';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import {
    faArrowRight,
    faChevronLeft,
    faChevronRight,
    faGlobe,
    faStar,
} from '@fortawesome/free-solid-svg-icons';
import {
    faDiscord,
    faInstagram,
    faTwitch,
    faYoutube,
} from '@fortawesome/free-brands-svg-icons';
import { useSpacetimeDB } from '@/spacetimedb/connection';
import {
    HOME_PROMO_BANNERS_CONFIG_KEY,
    resolveHomePromoBannersConfig,
    type HomePromoBannerIcon,
    type HomePromoBannersConfig,
} from '../promoBannersConfig';

interface HomeCommunityBannerProps {
    onNavigate: (path: string) => void;
    /** Optional override (useful for tests or future SpacetimeDB table injection) */
    configOverride?: HomePromoBannersConfig;
}

const ICON_MAP: Record<HomePromoBannerIcon, IconDefinition> = {
    discord: faDiscord,
    instagram: faInstagram,
    youtube: faYoutube,
    twitch: faTwitch,
    globe: faGlobe,
    star: faStar,
};

export const HomeCommunityBanner = memo(({
    onNavigate,
    configOverride,
}: HomeCommunityBannerProps) => {
    const { siteConfigMap } = useSpacetimeDB();

    const config = useMemo(() => {
        if (configOverride) return configOverride;
        return resolveHomePromoBannersConfig(siteConfigMap?.[HOME_PROMO_BANNERS_CONFIG_KEY]);
    }, [configOverride, siteConfigMap]);

    const activeBanners = useMemo(
        () =>
            config.banners
                .filter((b) => b.enabled !== false)
                .sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
        [config.banners]
    );

    const [activeIndex, setActiveIndex] = useState(0);
    const [isPaused, setIsPaused] = useState(false);

    useEffect(() => {
        if (activeBanners.length > 0 && activeIndex >= activeBanners.length) {
            setActiveIndex(0);
        }
    }, [activeBanners.length, activeIndex]);

    useEffect(() => {
        if (!config.enabled || activeBanners.length <= 1 || isPaused) return;
        const reducedMotion =
            typeof window !== 'undefined' &&
            window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        if (reducedMotion) return;

        const timer = window.setInterval(() => {
            setActiveIndex((prev) => (prev + 1) % activeBanners.length);
        }, config.autoRotateMs);

        return () => window.clearInterval(timer);
    }, [config.enabled, config.autoRotateMs, activeBanners.length, isPaused]);

    const goPrev = useCallback(() => {
        if (activeBanners.length <= 1) return;
        setActiveIndex((prev) => (prev - 1 + activeBanners.length) % activeBanners.length);
    }, [activeBanners.length]);

    const goNext = useCallback(() => {
        if (activeBanners.length <= 1) return;
        setActiveIndex((prev) => (prev + 1) % activeBanners.length);
    }, [activeBanners.length]);

    if (!config.enabled || activeBanners.length === 0) return null;

    const current = activeBanners[activeIndex] || activeBanners[0];
    const icon = ICON_MAP[current.icon] || faGlobe;
    const accent = current.accentColor || '#FFD02B';
    const accentSecondary = current.accentSecondary || accent;
    const isExternal = current.external ?? /^https?:\/\//i.test(current.ctaUrl);

    return (
        <section
            aria-label="Anuncios de comunidad"
            aria-roledescription={activeBanners.length > 1 ? 'carousel' : undefined}
            data-testid="home-community-banner"
            onMouseEnter={() => setIsPaused(true)}
            onMouseLeave={() => setIsPaused(false)}
            onFocusIn={() => setIsPaused(true)}
            onFocusOut={() => setIsPaused(false)}
            className="relative overflow-hidden rounded-vj border border-vj-border-soft bg-vj-bg-deep min-h-[144px] px-6 py-5 sm:px-8 sm:py-6 flex flex-col justify-between gap-4 shadow-lg transition-colors duration-500"
        >
            {/* Optional Backoffice background image */}
            {current.backgroundImage && (
                <img
                    key={current.id}
                    src={current.backgroundImage}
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

            {/* Main horizontal content row */}
            <div
                key={current.id}
                className="relative z-10 w-full flex flex-col md:flex-row md:items-center justify-between gap-5 animate-fade-in"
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
                        <p
                            className="text-[11px] font-black uppercase tracking-[0.14em]"
                            style={{ color: accent }}
                        >
                            {current.eyebrow}
                        </p>
                        <h2 className="text-xl sm:text-2xl font-black text-vj-text tracking-tight leading-snug">
                            {current.title}
                        </h2>
                        <p className="text-xs sm:text-sm text-vj-text-soft leading-relaxed">
                            {current.description}
                        </p>
                    </div>
                </div>

                {/* Right CTA + Controls */}
                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    {isExternal ? (
                        <a
                            href={current.ctaUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="group inline-flex items-center justify-center gap-2.5 h-10 px-4 rounded-vj-sm font-black text-xs uppercase tracking-[0.06em] text-vj-text transition-all duration-200 hover:-translate-y-0.5"
                            style={{
                                backgroundColor: accent,
                                boxShadow: `0 10px 24px -8px ${accent}80`,
                            }}
                        >
                            <FontAwesomeIcon icon={icon} className="text-sm" aria-hidden="true" />
                            <span>{current.ctaLabel}</span>
                            <FontAwesomeIcon
                                icon={faArrowRight}
                                className="text-[11px] group-hover:translate-x-0.5 transition-transform"
                                aria-hidden="true"
                            />
                        </a>
                    ) : (
                        <button
                            type="button"
                            onClick={() => onNavigate(current.ctaUrl)}
                            className="group inline-flex items-center justify-center gap-2.5 h-10 px-4 rounded-vj-sm font-black text-xs uppercase tracking-[0.06em] text-vj-text transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
                            style={{
                                backgroundColor: accent,
                                boxShadow: `0 10px 24px -8px ${accent}80`,
                            }}
                        >
                            <FontAwesomeIcon icon={icon} className="text-sm" aria-hidden="true" />
                            <span>{current.ctaLabel}</span>
                            <FontAwesomeIcon
                                icon={faArrowRight}
                                className="text-[11px] group-hover:translate-x-0.5 transition-transform"
                                aria-hidden="true"
                            />
                        </button>
                    )}

                    {activeBanners.length > 1 && (
                        <div className="flex items-center gap-1 ml-1">
                            <button
                                type="button"
                                onClick={goPrev}
                                aria-label="Banner anterior"
                                className="w-8 h-8 rounded-vj-sm bg-vj-surface/80 hover:bg-vj-surface-2 border border-vj-border hover:border-vj-yellow text-vj-text flex items-center justify-center transition-colors cursor-pointer"
                            >
                                <FontAwesomeIcon icon={faChevronLeft} className="text-[10px]" aria-hidden="true" />
                            </button>
                            <button
                                type="button"
                                onClick={goNext}
                                aria-label="Siguiente banner"
                                className="w-8 h-8 rounded-vj-sm bg-vj-surface/80 hover:bg-vj-surface-2 border border-vj-border hover:border-vj-yellow text-vj-text flex items-center justify-center transition-colors cursor-pointer"
                            >
                                <FontAwesomeIcon icon={faChevronRight} className="text-[10px]" aria-hidden="true" />
                            </button>
                        </div>
                    )}
                </div>
            </div>

            {/* Subtle bottom pagination dashes */}
            {activeBanners.length > 1 && (
                <div
                    className="relative z-10 flex items-center gap-1.5"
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
                                className="h-1 rounded-[2px] transition-all duration-300 cursor-pointer"
                                style={{
                                    width: isCurrent ? '24px' : '14px',
                                    backgroundColor: isCurrent ? accent : '#42375E',
                                }}
                            />
                        );
                    })}
                </div>
            )}
        </section>
    );
});

export default HomeCommunityBanner;
