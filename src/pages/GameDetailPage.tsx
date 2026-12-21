import { useEffect, useState, useMemo } from 'preact/hooks';
import { ComponentChildren } from 'preact';
import { route } from 'preact-router';
import { Game, GameDetailPageProps, GameOrigin } from "@/types";
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faArrowLeft, faGamepad, faGlobe, faCog,
    faShoppingCart, faHeart as faHeartSolid, faStar as faStarSolid, faEye
} from '@fortawesome/free-solid-svg-icons';
import { faHeart as faHeartReg, faStar as faStarReg } from '@fortawesome/free-regular-svg-icons';
import { faSteam, faItchIo, faPlaystation, faXbox, faGooglePlay, faApple, faMeta } from '@fortawesome/free-brands-svg-icons';
import { LinkIcon, CoverImage, StoreButton, StatusBadge, PageLayout, ScreenshotLightbox } from "@/components";
import { useSpacetimeDB } from '@/spacetimedb/connection';
import { useGameStats } from '@/hooks';
import { GameLootClaimBanner } from '@/features/loot';
import { DeveloperGameBar } from '@/features/developer';
import { getTrailerInfo, generateSlug } from "@/utils";

interface DetailSectionProps {
    title: string;
    children: ComponentChildren;
    icon?: any;
}

const DetailSection = ({ title, children, icon }: DetailSectionProps) => (
    <section className="bg-vj-surface shadow-xl border border-vj-border/60 rounded-vj overflow-hidden">
        <div className="p-6 lg:p-8">
            <h2 className="text-sm font-black uppercase tracking-widest text-vj-text mb-6 flex items-center gap-3">
                {icon && <FontAwesomeIcon icon={icon} className="text-vj-cyan text-lg" aria-hidden="true" />}
                <span>{title}</span>
            </h2>
            <div className="text-vj-text-soft">
                {children}
            </div>
        </div>
    </section>
);

const GameDetailPage = ({ gameSlug, games }: GameDetailPageProps) => {
    const normalizedSlug = useMemo(() => {
        if (!gameSlug) return '';
        try {
            return decodeURIComponent(gameSlug).trim().toLowerCase();
        } catch {
            return gameSlug.trim().toLowerCase();
        }
    }, [gameSlug]);
    const { connection, isConnected } = useSpacetimeDB();

    const {
        totalHearts,
        totalVisits,
        hasLiked,
        isFavorite,
        toggleLike,
        toggleFavorite,
        isReady
    } = useGameStats(normalizedSlug);

    const game = useMemo(
        () => (normalizedSlug ? games.find((g) => g.slug.toLowerCase() === normalizedSlug) || null : null),
        [normalizedSlug, games]
    );

    useEffect(() => {
        if (isConnected && normalizedSlug && connection) {
            connection.reducers.visitGame({ gameSlug: normalizedSlug });
        }
    }, [isConnected, normalizedSlug, connection]);

    const handleToggleLike = () => {
        if (!isReady) return;
        toggleLike();
    };

    const handleToggleFavorite = () => {
        if (!isReady) return;
        toggleFavorite();
    };



    const trailerInfo = useMemo(() => game ? getTrailerInfo(game.trailerUrl) : null, [game?.trailerUrl]);

    const primaryStore = useMemo(() => {
        if (!game?.stores || game.stores.length === 0) return null;
        const priority = ['steam', 'epic', 'gog', 'playstation', 'xbox', 'nintendo', 'google play', 'app store', 'itch.io', 'itch'];
        for (const p of priority) {
            const found = game.stores.find(s => s.name.toLowerCase().includes(p));
            if (found) return found;
        }
        return game.stores[0];
    }, [game?.stores]);

    const primaryStoreIcon = useMemo(() => {
        if (!primaryStore) return faShoppingCart;
        const name = primaryStore.name.toLowerCase();
        if (name.includes('steam')) return faSteam;
        if (name.includes('itch')) return faItchIo;
        if (name.includes('playstation')) return faPlaystation;
        if (name.includes('xbox') || name.includes('microsoft')) return faXbox;
        if (name.includes('play store') || name.includes('google')) return faGooglePlay;
        if (name.includes('app store') || name.includes('apple')) return faApple;
        if (name.includes('meta')) return faMeta;
        if (name.includes('nintendo') || name.includes('gog')) return faGamepad;
        return faShoppingCart;
    }, [primaryStore]);

    // Lightbox state
    const [isLightboxOpen, setIsLightboxOpen] = useState(false);
    const [currentShotIndex, setCurrentShotIndex] = useState(0);

    // ─── Sync SEO metadata dynamically for SPA navigation ────────────────────
    useEffect(() => {
        if (!game) return;

        const SITE_ORIGIN = 'https://venezuelajuega.com';
        const FALLBACK_IMAGE = 'https://venezuela-juega.s3.us-east-005.dream.io/brand/VenezuelaJuega_LogoColor.png';

        const canonicalUrl = `${SITE_ORIGIN}/game/${game.slug}`;
        const imageUrl = game.imageCover || game.imageHero || game.imageUrl || FALLBACK_IMAGE;
        const rawDescription = (game.description || '').trim();
        const description = rawDescription.length > 155
            ? rawDescription.substring(0, 152) + '...'
            : rawDescription || `${game.title} — Videojuego venezolano en Venezuela Juega.`;
        const pageTitle = `${game.title} — Venezuela Juega`;

        document.title = pageTitle;

        const setMetaTag = (selector: string, attr: string, value: string, create?: () => HTMLElement) => {
            let el = document.querySelector(selector);
            if (!el && create) { el = create(); document.head.appendChild(el); }
            if (el) el.setAttribute(attr, value);
        };

        setMetaTag('meta[name="description"]', 'content', description, () => {
            const m = document.createElement('meta'); m.name = 'description'; return m;
        });
        setMetaTag('link[rel="canonical"]', 'href', canonicalUrl, () => {
            const l = document.createElement('link'); l.rel = 'canonical'; return l;
        });
        setMetaTag('meta[property="og:title"]', 'content', pageTitle, () => {
            const m = document.createElement('meta'); m.setAttribute('property', 'og:title'); return m;
        });
        setMetaTag('meta[property="og:description"]', 'content', description, () => {
            const m = document.createElement('meta'); m.setAttribute('property', 'og:description'); return m;
        });
        setMetaTag('meta[property="og:image"]', 'content', imageUrl, () => {
            const m = document.createElement('meta'); m.setAttribute('property', 'og:image'); return m;
        });
        setMetaTag('meta[property="og:url"]', 'content', canonicalUrl, () => {
            const m = document.createElement('meta'); m.setAttribute('property', 'og:url'); return m;
        });
        setMetaTag('meta[property="og:type"]', 'content', 'website', () => {
            const m = document.createElement('meta'); m.setAttribute('property', 'og:type'); return m;
        });
        setMetaTag('meta[name="twitter:card"]', 'content', 'summary_large_image', () => {
            const m = document.createElement('meta'); m.name = 'twitter:card'; return m;
        });
        setMetaTag('meta[name="twitter:title"]', 'content', pageTitle, () => {
            const m = document.createElement('meta'); m.name = 'twitter:title'; return m;
        });
        setMetaTag('meta[name="twitter:description"]', 'content', description, () => {
            const m = document.createElement('meta'); m.name = 'twitter:description'; return m;
        });
        setMetaTag('meta[name="twitter:image"]', 'content', imageUrl, () => {
            const m = document.createElement('meta'); m.name = 'twitter:image'; return m;
        });

        // Schema.org VideoGame JSON-LD
        const schema: Record<string, any> = {
            '@context': 'https://schema.org',
            '@type': 'VideoGame',
            name: game.title,
            description,
            image: [imageUrl],
            url: canonicalUrl,
            applicationCategory: 'Game',
            inLanguage: 'es',
        };

        if (game.genre && game.genre.length > 0) schema.genre = game.genre;
        if (game.platform && game.platform.length > 0) {
            schema.gamePlatform = game.platform;
            const osList: string[] = [];
            for (const p of game.platform) {
                const pl = p.toLowerCase();
                if (pl.includes('pc') || pl.includes('windows')) osList.push('Windows');
                if (pl.includes('mac') || pl.includes('osx')) osList.push('macOS');
                if (pl.includes('linux')) osList.push('Linux');
                if (pl.includes('android')) osList.push('Android');
                if (pl.includes('ios')) osList.push('iOS');
                if (pl.includes('switch')) osList.push('Nintendo Switch');
                if (pl.includes('playstation') || pl.includes('ps4') || pl.includes('ps5')) osList.push('PlayStation');
                if (pl.includes('xbox')) osList.push('Xbox');
            }
            const uniqueOS = Array.from(new Set(osList));
            if (uniqueOS.length > 0) schema.operatingSystem = uniqueOS.join(', ');
        }
        if (game.developers && game.developers.length > 0) {
            schema.author = { '@type': 'Organization', name: game.developers.join(', ') };
        }
        if (game.publishers && game.publishers.length > 0) {
            schema.publisher = { '@type': 'Organization', name: game.publishers.join(', ') };
        }
        if (game.releaseDate && game.releaseDate !== 'No especificada') {
            schema.datePublished = game.releaseDate;
        }
        const primaryStoreUrl = game.stores?.[0]?.url;
        if (primaryStoreUrl) {
            schema.offers = {
                '@type': 'Offer',
                url: primaryStoreUrl,
                availability: 'https://schema.org/InStock',
                price: '0',
                priceCurrency: 'USD',
            };
        }

        let scriptEl = document.getElementById('game-schema-ld') as HTMLScriptElement | null;
        if (!scriptEl) {
            scriptEl = document.createElement('script');
            scriptEl.id = 'game-schema-ld';
            scriptEl.type = 'application/ld+json';
            document.head.appendChild(scriptEl);
        }
        scriptEl.textContent = JSON.stringify(schema, null, 2);

        return () => {
            const existing = document.getElementById('game-schema-ld');
            if (existing) existing.remove();
        };
    }, [game]);

    const isJamGame = useMemo(() => {
        const target = game || games.find(g => g.slug.toLowerCase() === normalizedSlug);
        if (!target) return false;
        return Boolean(
            target.Jam_Org_UID ||
            target.Jam_Edition ||
            target.origin === GameOrigin.GAME_JAM ||
            target.origin === GameOrigin.GAME_JAM_PLUS_25_26
        );
    }, [game, games, normalizedSlug]);

    const handleGoBack = () => {
        if (typeof window !== 'undefined') {
            const storedReturnTo = sessionStorage.getItem('game_return_to');
            if (storedReturnTo) {
                sessionStorage.removeItem('game_return_to');
                route(storedReturnTo);
                return;
            }
        }

        if (isJamGame) {
            route('/jams');
            return;
        }

        route('/games');
    };

    // Lightbox helpers
    const openLightbox = (index: number) => {
        setCurrentShotIndex(index);
        setIsLightboxOpen(true);
    };

    if (!gameSlug) {
        return (
        <PageLayout>
                <div className="text-center py-8">
                    <h1 className="text-[length:var(--vj-text-h2)] font-black text-vj-text mb-4">Slug de juego inválido</h1>
                    <p className="text-vj-text-soft mb-6">No se proporcionó un slug de juego válido.</p>
                    <button
                        type="button"
                        onClick={handleGoBack}
                        className="min-h-[44px] px-5 rounded-vj-sm bg-vj-yellow hover:bg-vj-yellow/90 text-vj-ink font-black text-xs uppercase tracking-wider transition-colors inline-flex items-center gap-2 mx-auto cursor-pointer"
                    >
                        <FontAwesomeIcon icon={faArrowLeft} aria-hidden="true" />
                        <span>{isJamGame ? 'Volver a Game Jams' : 'Volver al catálogo'}</span>
                    </button>
                </div>
        </PageLayout>
    );
    }

    if (!game) {
        return (
        <PageLayout>
                <div className="text-center py-8">
                    <h1 className="text-[length:var(--vj-text-h2)] font-black text-vj-text mb-4">Juego no encontrado</h1>
                    <p className="text-vj-text-soft mb-6">El juego que buscas no existe o ha sido eliminado.</p>
                    <button
                        type="button"
                        onClick={handleGoBack}
                        className="min-h-[44px] px-5 rounded-vj-sm bg-vj-yellow hover:bg-vj-yellow/90 text-vj-ink font-black text-xs uppercase tracking-wider transition-colors inline-flex items-center gap-2 mx-auto cursor-pointer"
                    >
                        <FontAwesomeIcon icon={faArrowLeft} aria-hidden="true" />
                        <span>{isJamGame ? 'Volver a Game Jams' : 'Volver al catálogo'}</span>
                    </button>
                </div>
        </PageLayout>
    );
    }

    const prefersReducedMotion =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    return (
        <>
            <PageLayout backButton={{ onClick: handleGoBack, className: 'mb-10 hover:translate-x-[-4px] transition-transform' }} className="relative z-10">

                    <DeveloperGameBar game={game} />

                    <div className="flex flex-col lg:flex-row bg-vj-surface shadow-2xl border border-vj-border/60 rounded-vj overflow-hidden mb-12 animate-in zoom-in-95 duration-700">
                        <figure className="lg:w-[60%] relative aspect-video bg-vj-surface-2 m-0">
                            {trailerInfo ? (
                                trailerInfo.type === 'youtube' ? (
                                    <iframe
                                        src={`https://www.youtube.com/embed/${trailerInfo.id}?autoplay=${prefersReducedMotion ? '0' : '1'}&mute=1&controls=1&modestbranding=1&rel=0`}
                                        className="w-full h-full"
                                        allow="autoplay; encrypted-media; fullscreen"
                                        allowFullScreen
                                        title={`${game.title} trailer`}
                                    />
                                ) : (
                                    <video
                                        src={trailerInfo.url}
                                        controls
                                        autoPlay={!prefersReducedMotion}
                                        muted
                                        playsInline
                                        className="w-full h-full object-cover"
                                    />
                                )
                            ) : (
                                <CoverImage
                                    src={game.imageHero || game.imageUrl}
                                    alt={game.title}
                                    className="absolute inset-0 w-full h-full object-cover scale-105"
                                    imgClassName="absolute inset-0 w-full h-full object-cover"
                                />
                            )}
                        </figure>

                        <div className="lg:w-[40%] p-6 lg:p-10 flex flex-col justify-start">
                            {/* Title & Developer */}
                            <div className="mb-6 animate-in fade-in slide-in-from-top-4 duration-500">
                                <h1 className="text-[length:var(--vj-text-display)] font-black text-vj-text leading-[1.08] mb-2 tracking-tight text-balance">
                                    {game.title}
                                </h1>
                                <p className="text-vj-cyan font-bold tracking-wide uppercase text-xs">
                                    {game.developers.map((dev, i) => (
                                        <span key={dev}>
                                            <a
                                                href={`/developer/${generateSlug(dev)}`}
                                                className="hover:underline hover:text-vj-yellow transition-colors"
                                            >
                                                {dev}
                                            </a>
                                            {i < game.developers.length - 1 && ' • '}
                                        </span>
                                    ))}
                                </p>
                            </div>

                            {primaryStore && (
                                <div className="mb-8 animate-in fade-in slide-in-from-left-4 duration-700 delay-100">
                                    <a
                                        href={primaryStore.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="min-h-[44px] px-6 py-2.5 rounded-vj-sm bg-vj-yellow hover:bg-vj-yellow/90 text-vj-ink shadow-xl text-xs font-black uppercase tracking-wider transition-colors inline-flex items-center gap-2 w-fit"
                                    >
                                        <FontAwesomeIcon icon={primaryStoreIcon} className="text-base" aria-hidden="true" />
                                        <span>Jugar / Obtener en {primaryStore.name}</span>
                                    </a>
                                </div>
                            )}

                            <GameLootClaimBanner gameSlug={normalizedSlug} />

                            {/* Description with improved contrast */}
                            <div className="relative group animate-in fade-in slide-in-from-bottom-4 duration-700 delay-150">
                                <p className="text-vj-text-soft mb-8 leading-relaxed text-base lg:text-[17px] line-clamp-[10]">
                                    {game.description}
                                </p>
                            </div>

                            {/* Genres */}
                            <div className="flex flex-wrap gap-2 mb-8 animate-in fade-in duration-1000 delay-300">
                                {game.genre.map(g => (
                                    <span key={g} className="inline-flex items-center rounded-vj-sm border border-vj-border bg-vj-surface-2 text-vj-text-soft uppercase text-xs tracking-wider font-bold px-2.5 py-1">
                                        {g}
                                    </span>
                                ))}
                            </div>

                            {/* Status & Actions - The new interaction hub */}
                            <div className="mt-auto flex flex-col items-center sm:items-start gap-6 animate-in fade-in slide-in-from-bottom-6 duration-700 delay-500">
                                <StatusBadge status={game.status} size="md" variant="soft" />

                                <div className="inline-flex items-center rounded-vj-sm border border-vj-border bg-vj-surface-2 shadow-xl overflow-hidden self-start divide-x divide-vj-border/60">
                                    <button
                                        type="button"
                                        onClick={handleToggleLike}
                                        disabled={!isReady}
                                        aria-pressed={hasLiked}
                                        aria-label={`${hasLiked ? 'Quitar me gusta' : 'Me gusta'} · ${totalHearts}`}
                                        title={hasLiked ? 'Quitar me gusta' : 'Me gusta'}
                                        className="min-h-[44px] px-4 inline-flex items-center gap-2 text-vj-text hover:bg-vj-surface transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                                    >
                                        <FontAwesomeIcon
                                            icon={hasLiked ? faHeartSolid : faHeartReg}
                                            aria-hidden="true"
                                            className={`text-lg transition-transform ${hasLiked ? 'text-vj-red scale-110' : 'text-vj-text-soft'}`}
                                        />
                                        <span className="font-bold text-sm">{totalHearts}</span>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={handleToggleFavorite}
                                        disabled={!isReady}
                                        aria-pressed={isFavorite}
                                        aria-label={isFavorite ? 'Quitar de favoritos' : 'Añadir a favoritos'}
                                        title={isFavorite ? 'Quitar de favoritos' : 'Añadir a favoritos'}
                                        className="min-h-[44px] px-4 inline-flex items-center justify-center text-vj-text hover:bg-vj-surface transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                                    >
                                        <FontAwesomeIcon
                                            icon={isFavorite ? faStarSolid : faStarReg}
                                            aria-hidden="true"
                                            className={`text-lg transition-transform ${isFavorite ? 'text-vj-yellow scale-110' : 'text-vj-text-soft'}`}
                                        />
                                    </button>

                                    <div
                                        className="min-h-[44px] px-4 inline-flex items-center gap-2 text-vj-muted text-sm font-bold"
                                        aria-label={`${totalVisits} visitas`}
                                    >
                                        <FontAwesomeIcon icon={faEye} aria-hidden="true" />
                                        <span>{totalVisits}</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>


                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-10">
                        <div className="animate-in slide-in-from-left-8 duration-700 delay-200">
                            <DetailSection title="Información general" icon={faGamepad}>
                                <div className="space-y-2">
                                    <div className="flex items-center justify-between gap-4 py-3 border-b border-vj-border/60 px-2">
                                        <span className="text-vj-cyan text-xs font-bold uppercase tracking-wider">Lanzamiento</span>
                                        <span className="text-vj-text font-bold text-right">{game.releaseDate}</span>
                                    </div>
                                    {game.lastUpdateDate && (
                                        <div className="flex items-center justify-between gap-4 py-3 border-b border-vj-border/60 px-2">
                                            <span className="text-vj-cyan text-xs font-bold uppercase tracking-wider">Actualización</span>
                                            <span className="text-vj-text font-bold text-right">{game.lastUpdateDate}</span>
                                        </div>
                                    )}
                                    <div className="py-3 px-2 border-b border-vj-border/60">
                                        <span className="text-vj-cyan text-xs font-bold uppercase tracking-wider block mb-3">Plataformas Disponibles</span>
                                        <div className="flex flex-wrap gap-2">
                                            {game.platform.map(platform => (
                                                <span key={platform} className="inline-flex items-center rounded-vj-sm bg-vj-surface-2 border border-vj-border text-vj-text-soft text-xs font-bold uppercase tracking-tight px-2.5 py-1">
                                                    {platform}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                    <div className="flex items-center justify-between gap-4 py-3 px-2">
                                        <span className="text-vj-cyan text-xs font-bold uppercase tracking-wider">Distribuidores</span>
                                        <span className="text-vj-text font-bold text-right">
                                            {game.publishers.length > 0 ? game.publishers.join(', ') : 'Desarrollo Independiente'}
                                        </span>
                                    </div>
                                </div>
                            </DetailSection>
                        </div>

                        <div className="flex flex-col gap-8 lg:gap-10 animate-in slide-in-from-right-8 duration-700 delay-200">
                            {game.stores.length > 0 && (
                                <DetailSection title="Tiendas oficiales" icon={faShoppingCart}>
                                    <div className="flex flex-wrap gap-3">
                                        {game.stores.map(store => (
                                            <StoreButton
                                                key={store.name}
                                                store={store}
                                                gameSlug={game.slug}
                                                gameTitle={game.title}
                                            />
                                        ))}
                                    </div>
                                </DetailSection>
                            )}

                            <DetailSection title="Características" icon={faCog}>
                                <div className="space-y-2">
                                    <div className="flex items-center justify-between gap-4 py-3 border-b border-vj-border/60 px-2">
                                        <span className="text-vj-cyan text-xs font-bold uppercase tracking-wider">Motor</span>
                                        <span className="text-vj-text font-bold text-right">{game.engine}</span>
                                    </div>
                                    <div className="py-3 px-2 border-b border-vj-border/60">
                                        <span className="text-vj-cyan text-xs font-bold uppercase tracking-wider block mb-3">Idiomas</span>
                                        <div className="flex flex-wrap gap-2">
                                            {game.languages.map(language => (
                                                <span key={language} className="inline-flex items-center rounded-vj-sm bg-vj-surface-2 border border-vj-border text-vj-text-soft text-xs font-bold uppercase tracking-tight px-2.5 py-1">
                                                    {language}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                    {game.funding && (
                                        <div className="flex items-center justify-between gap-4 py-3 px-2">
                                            <span className="text-vj-cyan text-xs font-bold uppercase tracking-wider">Financiamiento</span>
                                            <span className="text-vj-text font-bold text-right">{game.funding}</span>
                                        </div>
                                    )}
                                </div>
                            </DetailSection>
                        </div>

                        {game.pitch && (
                            <div className="lg:col-span-2 animate-in fade-in slide-in-from-bottom-8 duration-1000 delay-400">
                                <DetailSection title="Pitch del proyecto">
                                    <p className="text-vj-text-soft leading-relaxed text-base lg:text-lg italic line-clamp-[12]">
                                        {game.pitch}
                                    </p>
                                </DetailSection>
                            </div>
                        )}

                        {game.links.length > 0 && (
                            <div className="lg:col-span-2 animate-in fade-in duration-1000 delay-500">
                                <DetailSection title="Enlaces y presencia" icon={faGlobe}>
                                    <div className="flex flex-wrap gap-3">
                                        {game.links.map(link => (
                                            <a
                                                key={link.name}
                                                href={link.url}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="min-h-[44px] px-4 rounded-vj-sm border border-vj-border bg-vj-surface-2 hover:border-vj-cyan text-vj-text text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 transition-colors"
                                            >
                                                <span>{link.name}</span>
                                                <LinkIcon />
                                            </a>
                                        ))}
                                    </div>
                                </DetailSection>
                            </div>
                        )}
                    </div>

                    {game.screenshots && game.screenshots.length > 0 && (
                        <section className="bg-vj-surface shadow-xl border border-vj-border/60 rounded-vj mt-12 p-6 sm:p-8 lg:p-12 animate-in fade-in slide-in-from-bottom-8 duration-1000 delay-600">
                            <h2 className="text-sm font-black uppercase tracking-widest text-vj-text mb-8">
                                Galería de capturas
                            </h2>

                            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 lg:gap-6">
                                {game.screenshots.map((shot, idx) => (
                                    <button
                                        key={`${shot}-${idx}`}
                                        type="button"
                                        onClick={() => openLightbox(idx)}
                                        className="relative group/shot overflow-hidden rounded-vj border border-vj-border/70 hover:border-vj-cyan shadow-lg hover:shadow-xl transition-all cursor-pointer"
                                        aria-label={`Abrir captura ${idx + 1}`}
                                    >
                                        <img
                                            src={shot}
                                            alt={`Screenshot ${idx + 1}`}
                                            className="w-full h-48 lg:h-60 object-cover transition-transform group-hover/shot:scale-105"
                                            loading="lazy"
                                        />
                                        <div className="absolute inset-0 bg-gradient-to-t from-vj-bg-deep/90 via-transparent to-transparent opacity-0 group-hover/shot:opacity-100 group-focus-visible/shot:opacity-100 transition-opacity flex flex-col justify-end p-4 pointer-events-none">
                                            <span className="rounded-vj-sm bg-vj-yellow text-vj-ink text-xs font-black uppercase tracking-wider px-3 py-1 mx-auto">
                                                Ampliar
                                            </span>
                                        </div>
                                    </button>
                                ))}
                            </div>
                        </section>
                    )}
                </PageLayout>

            <ScreenshotLightbox
                isOpen={isLightboxOpen}
                onClose={() => setIsLightboxOpen(false)}
                screenshots={game.screenshots || []}
                initialIndex={currentShotIndex}
            />
        </>
    );
};

export default GameDetailPage;