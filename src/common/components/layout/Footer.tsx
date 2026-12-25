import { memo } from 'preact/compat';
import { useMemo, useState } from 'preact/hooks';
import { route } from 'preact-router';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faGithub, faTwitter, faYoutube, faInstagram, faTiktok } from '@fortawesome/free-brands-svg-icons';
import { useSpacetimeDB } from '@/spacetimedb/connection';
import { useSiteConfig, type SectionState } from '@/spacetimedb/useSiteConfig';
import { SITE_SECTIONS, type SiteSectionKey } from '@/spacetimedb/siteSections';
import { useToast, formatFormErrorMessage } from '@/common/components/ui/Toast';
import { trackNav } from '@/utils/analytics';
import { prefetchRoute } from '@/utils/routePrefetch';

export function isValidNewsletterEmail(raw: string): boolean {
    const email = raw.trim().toLowerCase();
    return (
        email.length > 0 &&
        email.length <= 254 &&
        !email.includes('..') &&
        /^[^\s@]+@[^\s@]+\.[a-z]{2,24}$/i.test(email)
    );
}

const LOGO_URL = '/brand/venezuela-juega-white.png';

const SOCIAL_LINKS = [
    { href: 'https://github.com/aesthezel/venezuela-juega', label: 'Repositorio en GitHub', icon: faGithub },
    { href: 'https://x.com/venezuelajuega', label: 'Perfil de Twitter/X', icon: faTwitter },
    { href: 'https://www.youtube.com/@venezuelajuega', label: 'Canal de YouTube', icon: faYoutube },
    { href: 'https://www.instagram.com/venezuelajuega', label: 'Perfil de Instagram', icon: faInstagram },
    { href: 'https://www.tiktok.com/@venezuelajuega', label: 'Perfil de TikTok', icon: faTiktok },
] as const;

type FooterInternalLink = {
    label: string;
    path: string;
    sectionKey: SiteSectionKey;
};

type FooterExternalLink = {
    label: string;
    href: string;
};

type FooterLink = FooterInternalLink | FooterExternalLink;

type ResolvedFooterLink =
    | FooterExternalLink
    | (FooterInternalLink & { state: SectionState });

const EXPLORE_LINKS: readonly FooterInternalLink[] = [
    { label: 'Catálogo', path: '/games', sectionKey: SITE_SECTIONS.CATALOG },
    { label: 'Lanzamientos', path: '/calendar', sectionKey: SITE_SECTIONS.CALENDAR },
    { label: 'Game Jams', path: '/jams', sectionKey: SITE_SECTIONS.JAMS },
    { label: 'Métricas', path: '/charts', sectionKey: SITE_SECTIONS.CHARTS },
];

const COMMUNITY_LINKS: readonly FooterInternalLink[] = [
    { label: 'Blog', path: '/blog', sectionKey: SITE_SECTIONS.BLOG },
    { label: 'Streams', path: '/streams', sectionKey: SITE_SECTIONS.STREAMS },
    { label: 'Recursos', path: '/docs', sectionKey: SITE_SECTIONS.DOCS },
    { label: 'Añadir juego', path: '/add-game', sectionKey: SITE_SECTIONS.ADD_GAME },
];

const ABOUT_LINKS: readonly FooterLink[] = [
    { label: 'La iniciativa', path: '/about', sectionKey: SITE_SECTIONS.ABOUT },
    { label: 'Créditos', path: '/about', sectionKey: SITE_SECTIONS.ABOUT },
    { label: 'Calendario', path: '/calendar', sectionKey: SITE_SECTIONS.CALENDAR },
    { label: 'GitHub', href: 'https://github.com/aesthezel/venezuela-juega' },
];

const BOTTOM_LINKS: readonly FooterLink[] = [
    { label: 'Créditos', path: '/about', sectionKey: SITE_SECTIONS.ABOUT },
    { label: 'Estado del archivo', path: '/charts', sectionKey: SITE_SECTIONS.CHARTS },
    { label: 'Código abierto', href: 'https://github.com/aesthezel/venezuela-juega' },
];

const FOOTER_COLUMNS = [
    { title: 'Explorar', links: EXPLORE_LINKS },
    { title: 'Comunidad', links: COMMUNITY_LINKS },
    { title: 'Acerca de', links: ABOUT_LINKS },
] as const;

const Footer = () => {
    const { connection, isConnected } = useSpacetimeDB();
    const { getSectionState, isSiteConfigLoaded } = useSiteConfig();
    const toast = useToast();
    const [email, setEmail] = useState('');
    const [submitState, setSubmitState] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    const resolveLinks = (links: readonly FooterLink[]): ResolvedFooterLink[] =>
        links.flatMap((link): ResolvedFooterLink[] => {
            if ('href' in link) {
                return [link];
            }
            const state = isSiteConfigLoaded
                ? getSectionState(link.sectionKey)
                : { status: 'disabled' as const, message: '' };
            if (state.status === 'disabled') {
                return [];
            }
            return [{ ...link, state }];
        });

    const visibleColumns = useMemo(
        () =>
            FOOTER_COLUMNS.map((col) => ({
                title: col.title,
                links: resolveLinks(col.links),
            })).filter((col) => col.links.length > 0),
        [getSectionState, isSiteConfigLoaded]
    );

    const visibleBottomLinks = useMemo(
        () => resolveLinks(BOTTOM_LINKS),
        [getSectionState, isSiteConfigLoaded]
    );

    const columnsGridClass =
        visibleColumns.length === 1
            ? 'grid-cols-1'
            : visibleColumns.length === 2
              ? 'grid-cols-2'
              : 'grid-cols-3';

    const handleInternalNav = (path: string) => {
        trackNav(path, 'footer');
        route(path);
    };

    const handleInternalLinkClick = (event: MouseEvent, path: string) => {
        if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && event.button === 0) {
            event.preventDefault();
            handleInternalNav(path);
        }
    };

    const handleSubscribe = async (event: Event) => {
        event.preventDefault();
        if (submitState === 'submitting') return;

        const trimmed = email.trim().toLowerCase();
        if (!isValidNewsletterEmail(trimmed)) {
            const msg = 'Ingresa un correo electrónico válido.';
            setSubmitState('error');
            setErrorMsg(msg);
            toast.warning(msg, { title: 'Correo inválido' });
            return;
        }

        const reducers = (connection as unknown as {
            reducers?: {
                subscribeNewsletter?: (args: {
                    email: string;
                    source: string;
                    locale: string;
                }) => Promise<unknown>;
            };
        } | null)?.reducers;

        if (!connection || !isConnected || typeof reducers?.subscribeNewsletter !== 'function') {
            const msg = 'Conectando con el servidor, intenta nuevamente en un momento.';
            setSubmitState('error');
            setErrorMsg(msg);
            toast.warning(msg, { title: 'Sin conexión' });
            return;
        }

        setSubmitState('submitting');
        setErrorMsg(null);
        try {
            const locale =
                typeof navigator !== 'undefined' && navigator.language
                    ? navigator.language.slice(0, 12)
                    : 'es';
            await reducers.subscribeNewsletter({
                email: trimmed,
                source: 'footer',
                locale,
            });
            setSubmitState('success');
            setEmail('');
            toast.success('Gracias. Guardamos tu correo para avisarte de los próximos lanzamientos.', {
                title: 'Suscripción confirmada',
            });
        } catch (err) {
            const cleaned = formatFormErrorMessage(
                err,
                'No se pudo guardar tu correo. Intenta nuevamente.'
            );
            setSubmitState('error');
            setErrorMsg(cleaned);
            toast.error(cleaned, { title: 'Error al suscribirte' });
        }
    };

    return (
        <footer className="relative w-full bg-vj-bg-deep text-vj-muted mt-auto z-20">
            {/* Top 3px Venezuela tricolor stripe */}
            <div className="w-full h-[3px] flex" aria-hidden="true">
                <div className="flex-1 bg-vj-yellow" />
                <div className="flex-1 bg-vj-blue" />
                <div className="flex-1 bg-vj-red" />
            </div>

            {/* Footer Body */}
            <div className="container mx-auto px-4 sm:px-6 py-12">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10">
                    {/* Brand & Socials */}
                    <div className="lg:col-span-4 space-y-4">
                        <button
                            type="button"
                            onClick={() => handleInternalNav('/')}
                            className="inline-flex items-center min-h-[44px] px-1 rounded-vj-sm hover:opacity-90 transition-opacity cursor-pointer"
                            aria-label="Ir al inicio de Venezuela Juega"
                        >
                            <img
                                src={LOGO_URL}
                                alt="Venezuela Juega"
                                width="1480"
                                height="984"
                                loading="lazy"
                                decoding="async"
                                className="h-8 w-auto object-contain"
                            />
                        </button>

                        <p className="text-sm leading-relaxed text-vj-text-soft max-w-xs">
                            El archivo vivo del desarrollo de videojuegos en Venezuela. Hecho por y para la comunidad.
                        </p>

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                            {SOCIAL_LINKS.map((social) => (
                                <a
                                    key={social.label}
                                    href={social.href}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    aria-label={social.label}
                                    className="inline-flex items-center justify-center w-11 h-11 rounded-vj-sm border border-vj-hairline bg-vj-surface/50 hover:bg-vj-surface-2 hover:border-vj-yellow text-vj-muted hover:text-vj-text transition-colors"
                                >
                                    <FontAwesomeIcon icon={social.icon} className="h-4 w-4" aria-hidden="true" />
                                </a>
                            ))}
                        </div>
                    </div>

                    {/* Navigation Columns */}
                    {!isSiteConfigLoaded ? (
                        <div
                            className="lg:col-span-5 grid grid-cols-3 gap-6"
                            aria-busy="true"
                            aria-label="Cargando enlaces del pie de página"
                        >
                            {FOOTER_COLUMNS.map((col) => (
                                <div key={col.title} className="space-y-3">
                                    <div className="skeleton h-3 w-20 rounded-vj-sm opacity-35" />
                                    <div className="space-y-2.5 pt-1">
                                        <div className="skeleton h-4 w-24 rounded-vj-sm opacity-25" />
                                        <div className="skeleton h-4 w-20 rounded-vj-sm opacity-25" />
                                        <div className="skeleton h-4 w-24 rounded-vj-sm opacity-25" />
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className={`lg:col-span-5 grid ${columnsGridClass} gap-6`}>
                            {visibleColumns.map((col) => (
                                <div key={col.title} className="space-y-3">
                                    <h2 className="text-xs font-medium text-vj-text">
                                        {col.title}
                                    </h2>
                                    <ul className="space-y-1 text-sm">
                                        {col.links.map((link) => {
                                            if ('href' in link) {
                                                return (
                                                    <li key={link.label}>
                                                        <a
                                                            href={link.href}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="vj-hit-44 inline-flex items-center py-1 min-h-[32px] text-vj-muted hover:text-vj-yellow transition-colors"
                                                        >
                                                            {link.label}
                                                        </a>
                                                    </li>
                                                );
                                            }
                                            const isMaintenance = link.state.status === 'maintenance';
                                            return (
                                                <li key={link.label}>
                                                    <a
                                                        href={link.path}
                                                        onClick={(e) => handleInternalLinkClick(e, link.path)}
                                                        onMouseEnter={() => prefetchRoute(link.path)}
                                                        onFocus={() => prefetchRoute(link.path)}
                                                        title={isMaintenance ? 'En mantenimiento' : undefined}
                                                        className={`vj-hit-44 inline-flex items-center gap-1.5 py-1 min-h-[32px] text-vj-muted hover:text-vj-yellow transition-colors ${
                                                            isMaintenance ? 'opacity-80' : ''
                                                        }`}
                                                    >
                                                        <span>{link.label}</span>
                                                        {isMaintenance && (
                                                            <>
                                                                <span className="sr-only">(en mantenimiento)</span>
                                                                <span
                                                                    aria-hidden="true"
                                                                    className="rounded-md bg-vj-yellow px-1.5 py-0.5 text-[11px] font-semibold leading-none text-vj-ink"
                                                                >
                                                                    WIP
                                                                </span>
                                                            </>
                                                        )}
                                                    </a>
                                                </li>
                                            );
                                        })}
                                    </ul>
                                </div>
                            ))}
                        </div>
                    )}

                    {/* Newsletter Box */}
                    <div className="lg:col-span-3 space-y-3">
                        <h2 className="text-[15px] font-medium text-vj-text leading-snug">
                            Recibe los nuevos lanzamientos en tu correo
                        </h2>
                        <p className="text-xs text-vj-muted">
                            Un correo al mes. Solo juegos venezolanos.
                        </p>

                        {submitState === 'success' ? (
                            <p
                                role="status"
                                className="px-3 py-2.5 rounded-vj-sm border border-vj-lime/40 bg-vj-lime/10 text-xs font-medium text-vj-lime"
                            >
                                Gracias. Guardamos tu correo para avisarte de los próximos lanzamientos.
                            </p>
                        ) : (
                            <form onSubmit={handleSubscribe} noValidate className="flex flex-col gap-2">
                                <label
                                    htmlFor="footer-newsletter-email"
                                    className="block text-xs font-medium text-vj-text-soft"
                                >
                                    Correo electrónico para novedades
                                </label>
                                <div className="flex flex-col sm:flex-row lg:flex-col gap-2">
                                    <input
                                        id="footer-newsletter-email"
                                        type="email"
                                        required
                                        disabled={submitState === 'submitting'}
                                        value={email}
                                        onInput={(e) => {
                                            setEmail((e.currentTarget as HTMLInputElement).value);
                                            if (submitState === 'error') {
                                                setSubmitState('idle');
                                                setErrorMsg(null);
                                            }
                                        }}
                                        placeholder="tu@correo.com"
                                        aria-invalid={submitState === 'error' ? 'true' : undefined}
                                        aria-describedby={errorMsg ? 'footer-newsletter-error' : undefined}
                                        className="h-11 px-3 rounded-vj-sm bg-vj-surface border border-vj-border focus:border-vj-yellow text-sm text-vj-text placeholder:text-vj-muted w-full disabled:opacity-60"
                                    />
                                    <button
                                        type="submit"
                                        disabled={submitState === 'submitting'}
                                        className="h-11 px-4 rounded-vj-sm bg-vj-yellow hover:bg-[#f5c61d] active:scale-[0.98] text-vj-ink text-sm font-semibold transition-[background-color,transform] cursor-pointer shrink-0 disabled:opacity-60 disabled:cursor-not-allowed"
                                    >
                                        {submitState === 'submitting' ? 'Guardando…' : 'Suscribirme'}
                                    </button>
                                </div>
                                {errorMsg && (
                                    <p
                                        id="footer-newsletter-error"
                                        role="alert"
                                        className="text-xs font-semibold text-vj-red"
                                    >
                                        {errorMsg}
                                    </p>
                                )}
                            </form>
                        )}
                    </div>
                </div>
            </div>

            {/* Hairline Divider */}
            <div className="w-full h-px bg-vj-hairline" aria-hidden="true" />

            {/* Footer Bottom */}
            <div className="container mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-vj-muted">
                <p>
                    © 2020–{new Date().getFullYear()} Venezuela Juega · Archivo comunitario sin fines de lucro · Desarrollado por{' '}
                    <a
                        href="https://github.com/aesthezel"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-bold text-vj-yellow hover:underline"
                    >
                        David Pino
                    </a>
                </p>
                <div className="flex flex-wrap items-center gap-4">
                    {visibleBottomLinks.map((link) => {
                        if ('href' in link) {
                            return (
                                <a
                                    key={link.label}
                                    href={link.href}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="vj-hit-44 inline-flex items-center py-1 min-h-[32px] hover:text-vj-text transition-colors"
                                >
                                    {link.label}
                                </a>
                            );
                        }
                        const isMaintenance = link.state.status === 'maintenance';
                        return (
                            <a
                                key={link.label}
                                href={link.path}
                                onClick={(e) => handleInternalLinkClick(e, link.path)}
                                onMouseEnter={() => prefetchRoute(link.path)}
                                onFocus={() => prefetchRoute(link.path)}
                                title={isMaintenance ? 'En mantenimiento' : undefined}
                                className={`vj-hit-44 inline-flex items-center gap-1.5 py-1 min-h-[32px] hover:text-vj-text transition-colors ${
                                    isMaintenance ? 'opacity-80' : ''
                                }`}
                            >
                                <span>{link.label}</span>
                                {isMaintenance && (
                                    <>
                                        <span className="sr-only">(en mantenimiento)</span>
                                        <span
                                            aria-hidden="true"
                                            className="rounded-md bg-vj-yellow px-1.5 py-0.5 text-[11px] font-semibold leading-none text-vj-ink"
                                        >
                                            WIP
                                        </span>
                                    </>
                                )}
                            </a>
                        );
                    })}
                </div>
            </div>
        </footer>
    );
};

export default memo(Footer);
