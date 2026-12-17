import { memo } from 'preact/compat';
import { useState } from 'preact/hooks';
import { route } from 'preact-router';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faGithub, faTwitter, faYoutube, faInstagram, faTiktok } from '@fortawesome/free-brands-svg-icons';
import { useSpacetimeDB } from '@/spacetimedb/connection';
import { useToast, formatFormErrorMessage } from '@/common/components/ui/Toast';
import { trackNav } from '@/utils/analytics';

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

const EXPLORE_LINKS = [
    { label: 'Catálogo', path: '/games' },
    { label: 'Lanzamientos', path: '/calendar' },
    { label: 'Game Jams', path: '/jams' },
    { label: 'Métricas', path: '/charts' },
] as const;

const COMMUNITY_LINKS = [
    { label: 'Blog', path: '/blog' },
    { label: 'Streams', path: '/streams' },
    { label: 'Recursos', path: '/docs' },
    { label: 'Añadir juego', path: '/add-game' },
] as const;

const ABOUT_LINKS = [
    { label: 'La iniciativa', path: '/about' },
    { label: 'Créditos', path: '/about' },
    { label: 'Calendario', path: '/calendar' },
    { label: 'GitHub', href: 'https://github.com/aesthezel/venezuela-juega' },
] as const;

const Footer = () => {
    const { connection, isConnected } = useSpacetimeDB();
    const toast = useToast();
    const [email, setEmail] = useState('');
    const [submitState, setSubmitState] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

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
            toast.success('¡Gracias! Guardamos tu correo para avisarte de los próximos lanzamientos.', {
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
                    <div className="lg:col-span-5 grid grid-cols-3 gap-6">
                        <div className="space-y-3">
                            <h2 className="text-xs font-black uppercase tracking-[0.12em] text-vj-text">
                                Explorar
                            </h2>
                            <ul className="space-y-1 text-sm">
                                {EXPLORE_LINKS.map((link) => (
                                    <li key={link.label}>
                                        <a
                                            href={link.path}
                                            onClick={(e) => handleInternalLinkClick(e, link.path)}
                                            className="vj-hit-44 inline-flex items-center py-1 min-h-[32px] text-vj-muted hover:text-vj-yellow transition-colors"
                                        >
                                            {link.label}
                                        </a>
                                    </li>
                                ))}
                            </ul>
                        </div>

                        <div className="space-y-3">
                            <h2 className="text-xs font-black uppercase tracking-[0.12em] text-vj-text">
                                Comunidad
                            </h2>
                            <ul className="space-y-1 text-sm">
                                {COMMUNITY_LINKS.map((link) => (
                                    <li key={link.label}>
                                        <a
                                            href={link.path}
                                            onClick={(e) => handleInternalLinkClick(e, link.path)}
                                            className="vj-hit-44 inline-flex items-center py-1 min-h-[32px] text-vj-muted hover:text-vj-yellow transition-colors"
                                        >
                                            {link.label}
                                        </a>
                                    </li>
                                ))}
                            </ul>
                        </div>

                        <div className="space-y-3">
                            <h2 className="text-xs font-black uppercase tracking-[0.12em] text-vj-text">
                                Acerca de
                            </h2>
                            <ul className="space-y-1 text-sm">
                                {ABOUT_LINKS.map((link) => (
                                    <li key={link.label}>
                                        {'href' in link ? (
                                            <a
                                                href={link.href}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="vj-hit-44 inline-flex items-center py-1 min-h-[32px] text-vj-muted hover:text-vj-yellow transition-colors"
                                            >
                                                {link.label}
                                            </a>
                                        ) : (
                                            <a
                                                href={link.path}
                                                onClick={(e) => handleInternalLinkClick(e, link.path)}
                                                className="vj-hit-44 inline-flex items-center py-1 min-h-[32px] text-vj-muted hover:text-vj-yellow transition-colors"
                                            >
                                                {link.label}
                                            </a>
                                        )}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </div>

                    {/* Newsletter Box */}
                    <div className="lg:col-span-3 space-y-3">
                        <h2 className="text-[15px] font-bold text-vj-text leading-snug">
                            Recibe los nuevos lanzamientos en tu correo
                        </h2>
                        <p className="text-xs text-vj-muted">
                            Un correo al mes. Solo juegos venezolanos.
                        </p>

                        {submitState === 'success' ? (
                            <p
                                role="status"
                                className="px-3 py-2.5 rounded-vj-sm border border-vj-lime/40 bg-vj-lime/10 text-xs font-bold text-vj-lime"
                            >
                                ¡Gracias! Guardamos tu correo para avisarte de los próximos lanzamientos.
                            </p>
                        ) : (
                            <form onSubmit={handleSubscribe} noValidate className="flex flex-col gap-2">
                                <label
                                    htmlFor="footer-newsletter-email"
                                    className="block text-xs font-bold text-vj-text-soft"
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
                                        className="h-11 px-4 rounded-vj-sm bg-vj-yellow hover:brightness-105 text-vj-ink text-xs font-black uppercase tracking-[0.06em] transition-all cursor-pointer shrink-0 disabled:opacity-60 disabled:cursor-not-allowed"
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
                    <a
                        href="/about"
                        onClick={(e) => handleInternalLinkClick(e, '/about')}
                        className="vj-hit-44 inline-flex items-center py-1 min-h-[32px] hover:text-vj-text transition-colors"
                    >
                        Créditos
                    </a>
                    <a
                        href="/charts"
                        onClick={(e) => handleInternalLinkClick(e, '/charts')}
                        className="vj-hit-44 inline-flex items-center py-1 min-h-[32px] hover:text-vj-text transition-colors"
                    >
                        Estado del archivo
                    </a>
                    <a
                        href="https://github.com/aesthezel/venezuela-juega"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="vj-hit-44 inline-flex items-center py-1 min-h-[32px] hover:text-vj-text transition-colors"
                    >
                        Código abierto
                    </a>
                </div>
            </div>
        </footer>
    );
};

export default memo(Footer);
