import { useEffect, useMemo } from 'preact/hooks';
import { RoutableProps, route } from 'preact-router';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faEye, faGamepad, faPen, faLayerGroup } from '@fortawesome/free-solid-svg-icons';
import type { Game } from '@/types';
import type { JamGameData } from '@/features/jam/resolveJamGames';
import { useJamDetail } from '@/features/jam/hooks/useJamDetail';
import { JamHero, JamSectionRenderer } from '@/features/jam/components';
import { prefetchRoute } from '@/utils/routePrefetch';

interface JamDetailPageProps extends RoutableProps {
    jamName?: string;
    edition?: string;
    /** Juegos de jam (con Jam_Org_UID / Jam_Edition) para la sección de juegos. */
    games?: JamGameData[];
    onGameClick?: (game: Game) => void;
}

const SITE_ORIGIN = 'https://venezuelajuega.com';
const FALLBACK_IMAGE = 'https://venezuela-juega.s3.us-east-005.dream.io/brand/VenezuelaJuega_LogoColor.png';

const PUB_STATUS_LABELS: Record<string, string> = {
    draft: 'Borrador',
    pending_review: 'En revisión',
    published: 'Publicada',
    rejected: 'Rechazada',
    archived: 'Archivada',
};

function setMeta(selector: string, attr: string, value: string, createTag?: () => HTMLElement) {
    let el = document.querySelector(selector);
    if (!el && createTag) {
        el = createTag();
        document.head.appendChild(el);
    }
    if (el) {
        el.setAttribute(attr, value);
    }
}

const JamDetailSkeleton = () => (
    <div
        className="min-h-screen bg-vj-bg text-vj-text animate-pulse motion-reduce:animate-none"
        aria-label="Cargando Game Jam"
    >
        <div className="min-h-[70svh] flex flex-col items-center justify-center gap-6 px-6 py-20 bg-vj-bg-deep border-b border-vj-hairline">
            <div className="h-6 w-28 rounded-vj-sm bg-vj-surface-2" />
            <div className="h-28 w-28 rounded-vj bg-vj-surface-2" />
            <div className="h-12 w-full max-w-xl rounded-vj bg-vj-surface-2" />
            <div className="h-5 w-full max-w-md rounded-vj-sm bg-vj-surface" />
            <div className="h-11 w-44 rounded-vj-sm bg-vj-surface-2" />
        </div>
        <div className="max-w-5xl mx-auto px-6 py-16 space-y-6">
            <div className="h-8 w-64 mx-auto rounded-vj-sm bg-vj-surface" />
            <div className="grid gap-6 md:grid-cols-2">
                <div className="h-44 rounded-vj bg-vj-surface" />
                <div className="h-44 rounded-vj bg-vj-surface" />
            </div>
        </div>
    </div>
);

const JamDetailPage = ({ jamName, edition, games, onGameClick }: JamDetailPageProps) => {
    const previewDraft = useMemo(() => {
        if (typeof window === 'undefined') return false;
        const params = new URLSearchParams(window.location.search);
        const raw = params.get('preview');
        return raw === 'draft' || raw === '1';
    }, [jamName, edition]);

    const { jam, isLoading, isPreviewingDraft, canEditThisJam } = useJamDetail(jamName, edition, {
        previewDraft,
    });

    useEffect(() => {
        if (!jam) return;
        const editionStr = jam.edition ? ` (Edición ${jam.edition.toUpperCase()})` : '';
        const pageTitle = `${jam.name}${editionStr} | Venezuela Juega`;
        document.title = pageTitle;

        const rawDescription = jam.tagline
            ? `${jam.tagline} — ${jam.name} en Venezuela Juega.`
            : `${jam.name}: participa en nuestras jams de desarrollo de videojuegos en Venezuela Juega.`;
        const description =
            rawDescription.length > 155 ? rawDescription.slice(0, 152) + '...' : rawDescription;
        const imageUrl = jam.heroImage || jam.logo || FALLBACK_IMAGE;
        const canonicalUrl = edition
            ? `${SITE_ORIGIN}/jam/${jam.slug}/${jam.edition}`
            : `${SITE_ORIGIN}/jam/${jam.slug}`;

        setMeta('meta[name="description"]', 'content', description, () => {
            const m = document.createElement('meta');
            m.name = 'description';
            return m;
        });

        setMeta('link[rel="canonical"]', 'href', canonicalUrl, () => {
            const l = document.createElement('link');
            l.rel = 'canonical';
            return l;
        });

        setMeta('meta[property="og:title"]', 'content', pageTitle, () => {
            const m = document.createElement('meta');
            m.setAttribute('property', 'og:title');
            return m;
        });
        setMeta('meta[property="og:description"]', 'content', description, () => {
            const m = document.createElement('meta');
            m.setAttribute('property', 'og:description');
            return m;
        });
        setMeta('meta[property="og:image"]', 'content', imageUrl, () => {
            const m = document.createElement('meta');
            m.setAttribute('property', 'og:image');
            return m;
        });
        setMeta('meta[property="og:url"]', 'content', canonicalUrl, () => {
            const m = document.createElement('meta');
            m.setAttribute('property', 'og:url');
            return m;
        });
        setMeta('meta[property="og:type"]', 'content', 'website', () => {
            const m = document.createElement('meta');
            m.setAttribute('property', 'og:type');
            return m;
        });

        setMeta('meta[name="twitter:card"]', 'content', 'summary_large_image', () => {
            const m = document.createElement('meta');
            m.name = 'twitter:card';
            return m;
        });
        setMeta('meta[name="twitter:title"]', 'content', pageTitle, () => {
            const m = document.createElement('meta');
            m.name = 'twitter:title';
            return m;
        });
        setMeta('meta[name="twitter:description"]', 'content', description, () => {
            const m = document.createElement('meta');
            m.name = 'twitter:description';
            return m;
        });
        setMeta('meta[name="twitter:image"]', 'content', imageUrl, () => {
            const m = document.createElement('meta');
            m.name = 'twitter:image';
            return m;
        });

        const mode = (jam.attendanceMode || '').toLowerCase();
        let attendanceMode = 'https://schema.org/OnlineEventAttendanceMode';
        if (mode === 'hybrid') {
            attendanceMode = 'https://schema.org/MixedEventAttendanceMode';
        } else if (mode === 'offline') {
            attendanceMode = 'https://schema.org/OfflineEventAttendanceMode';
        }

        const locations: Array<Record<string, unknown>> = [];
        if (mode === 'online' || mode === 'hybrid' || !mode) {
            locations.push({
                '@type': 'VirtualLocation',
                url: jam.onlineUrl || jam.submissionUrl || jam.registrationUrl || canonicalUrl,
            });
        }
        if (mode === 'offline' || mode === 'hybrid') {
            locations.push({
                '@type': 'Place',
                name: jam.locationVenue || 'Sede Presencial',
                address: {
                    '@type': 'PostalAddress',
                    streetAddress: jam.locationAddress || undefined,
                    addressLocality: jam.locationCity || 'Valencia',
                    addressRegion: jam.locationState || undefined,
                    addressCountry: jam.locationCountry || 'VE',
                },
            });
        }

        const schema: Record<string, unknown> = {
            '@context': 'https://schema.org',
            '@type': ['Event', 'Hackathon'],
            name: jam.name,
            description,
            image: [imageUrl],
            url: canonicalUrl,
            eventStatus: 'https://schema.org/EventScheduled',
            eventAttendanceMode: attendanceMode,
            location: locations.length === 1 ? locations[0] : locations,
            organizer: {
                '@type': 'Organization',
                name: jam.organizerName || 'Venezuela Juega',
                url: SITE_ORIGIN,
            },
        };

        if (jam.startDate) {
            schema.startDate = new Date(jam.startDate).toISOString();
        }
        if (jam.endDate) {
            schema.endDate = new Date(jam.endDate).toISOString();
        }
        if (jam.registrationUrl || jam.submissionUrl) {
            const offer: Record<string, unknown> = {
                '@type': 'Offer',
                url: jam.registrationUrl || jam.submissionUrl,
                price: '0',
                priceCurrency: 'USD',
                availability: 'https://schema.org/InStock',
            };
            if (jam.registrationOpenDate) {
                offer.validFrom = new Date(jam.registrationOpenDate).toISOString();
            }
            schema.offers = offer;
        }

        let scriptEl = document.getElementById('jam-event-ld') as HTMLScriptElement | null;
        if (!scriptEl) {
            scriptEl = document.createElement('script');
            scriptEl.id = 'jam-event-ld';
            scriptEl.type = 'application/ld+json';
            document.head.appendChild(scriptEl);
        }
        scriptEl.textContent = JSON.stringify(schema, null, 2);

        return () => {
            const existing = document.getElementById('jam-event-ld');
            if (existing) {
                existing.remove();
            }
        };
    }, [jam, edition]);

    if (!jam && isLoading) {
        return <JamDetailSkeleton />;
    }

    if (!jam) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center bg-vj-bg text-center px-6 gap-4 pt-24">
                <FontAwesomeIcon icon={faGamepad} className="text-4xl text-vj-muted" aria-hidden="true" />
                <h1 className="text-[length:var(--vj-text-h2)] font-semibold text-vj-text">Jam no encontrada</h1>
                <p className="text-vj-text-soft">
                    La jam <code className="font-mono text-vj-text">{jamName}</code> no existe o aún no está publicada.
                </p>
                <a
                    href="/jams"
                    className="min-h-[40px] px-5 py-2 rounded-vj-sm bg-vj-yellow hover:opacity-90 text-vj-ink font-semibold text-sm inline-flex items-center transition-opacity"
                >
                    Ver todas las jams
                </a>
            </div>
        );
    }

    const pubLabel = jam.publicationStatus
        ? PUB_STATUS_LABELS[jam.publicationStatus] ?? jam.publicationStatus
        : 'Borrador';

    const editPath = `/jam/${jam.slug}/${jam.edition}/edit`;

    return (
        <div className="relative">
            {(isPreviewingDraft || canEditThisJam) && (
                <div
                    role="status"
                    className={`border-b px-4 py-2.5 ${
                        isPreviewingDraft
                            ? 'bg-vj-yellow/15 border-vj-yellow/40'
                            : 'bg-vj-surface border-vj-hairline'
                    }`}
                >
                    <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
                        <div className="inline-flex flex-wrap items-center gap-2 text-xs font-semibold">
                            {isPreviewingDraft ? (
                                <>
                                    <span className="inline-flex items-center gap-1.5 text-vj-yellow">
                                        <FontAwesomeIcon icon={faEye} aria-hidden="true" />
                                        <span>Vista previa editorial</span>
                                    </span>
                                    <span className="px-2 py-0.5 rounded-vj-sm bg-vj-surface border border-vj-yellow/40 text-vj-text">
                                        {pubLabel}
                                    </span>
                                    <span className="text-vj-text-soft font-normal">
                                        Los visitantes ven la última versión aprobada.
                                    </span>
                                </>
                            ) : (
                                <span className="inline-flex items-center gap-1.5 text-vj-text-soft">
                                    <FontAwesomeIcon icon={faLayerGroup} className="text-vj-cyan" aria-hidden="true" />
                                    <span>Tienes permisos editoriales en esta Game Jam.</span>
                                </span>
                            )}
                        </div>

                        {canEditThisJam && (
                            <div className="flex flex-wrap items-center gap-2">
                                <a
                                    href={editPath}
                                    onMouseEnter={() => prefetchRoute(editPath)}
                                    onFocus={() => prefetchRoute(editPath)}
                                    onClick={(e) => {
                                        e.preventDefault();
                                        route(editPath);
                                    }}
                                    className="min-h-[36px] px-3 rounded-vj-sm bg-vj-yellow text-vj-ink text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90"
                                >
                                    <FontAwesomeIcon icon={faPen} className="text-xs" aria-hidden="true" />
                                    <span>Editar esta jam</span>
                                </a>
                                <a
                                    href="/jams/studio"
                                    onMouseEnter={() => prefetchRoute('/jams/studio')}
                                    onFocus={() => prefetchRoute('/jams/studio')}
                                    onClick={(e) => {
                                        e.preventDefault();
                                        route('/jams/studio');
                                    }}
                                    className="min-h-[36px] px-3 rounded-vj-sm border border-vj-border bg-vj-surface-2 hover:border-vj-cyan text-vj-text text-xs font-semibold inline-flex items-center gap-1.5"
                                >
                                    <span>Mis Jams</span>
                                </a>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {jam.hasFullContent === false && isLoading ? (
                <div className="min-h-screen bg-vj-bg text-vj-text">
                    <JamHero jam={jam} />
                    <div className="max-w-5xl mx-auto px-6 py-16 space-y-6 animate-pulse motion-reduce:animate-none">
                        <div className="h-8 w-64 mx-auto rounded-vj-sm bg-vj-surface" />
                        <div className="grid gap-6 md:grid-cols-2">
                            <div className="h-44 rounded-vj bg-vj-surface" />
                            <div className="h-44 rounded-vj bg-vj-surface" />
                        </div>
                    </div>
                </div>
            ) : (
                <JamSectionRenderer jam={jam} games={games} onGameClick={onGameClick} />
            )}
        </div>
    );
};

export default JamDetailPage;
