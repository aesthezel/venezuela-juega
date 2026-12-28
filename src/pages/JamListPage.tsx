import { h } from 'preact';
import { useMemo, useState, useEffect } from 'preact/hooks';
import { RoutableProps, route } from 'preact-router';
import { Game } from '@/types';
import { SearchBar, AlphaFilter, PageLayout } from '@/components';
import { buildGameSearchIndex, normalizeFirstAlphaChar, searchIndexedGames } from '@/utils';
import { useJamSummaries } from '@/features/jam/hooks/useJamSummaries';
import { JAM_PERMISSIONS, type JamEvent } from '@/features/jam/types';
import { useSpacetimeDB } from '@/spacetimedb/connection';
import { prefetchRoute } from '@/utils/routePrefetch';
import GameCard from '@/features/jam/components/JamGameCard';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faTrophy, faMapMarkerAlt, faCalendarAlt,
    faChevronDown, faChevronUp, faGamepad, faGlobe,
    faFire, faLocationDot, faLayerGroup, faArrowRight,
    faClock, faRocket, faPlus, faPen
} from '@fortawesome/free-solid-svg-icons';
import {
    faDiscord, faInstagram, faTwitter, faYoutube,
    faTiktok, faFacebook, faTwitch, faLinkedin
} from '@fortawesome/free-brands-svg-icons';
import { IconDefinition } from '@fortawesome/fontawesome-svg-core';

// ─── Interfaces ───────────────────────────────────────────────────────────────

export interface VenueSocialLink {
    red: string;
    link: string;
}

export interface JamSettingRow {
    Organization: string;
    Venue: string;
    Venue_City: string;
    Venue_Logo_URL?: string;
    Venue_Logo?: string;
    Venue_Socials?: string;
    Order_Priority: string;
    UID: string;
}

export interface JamGame extends Game {
    Jam_Org_UID?: string;
    Jam_Edition?: string;
}

interface JamListPageProps extends RoutableProps {
    games?: JamGame[];
    settings?: JamSettingRow[];
    onGameClick?: (game: Game) => void;
}

interface ProcessedEdition {
    id: string;
    year: string;
    orgName: string;
    venues: ProcessedVenue[];
}

interface ProcessedVenue {
    id: string;
    uid: string;
    name: string;
    city: string;
    accentColor: string;
    accentColorSolid: string;
    logo?: string;
    logoTheme: 'day' | 'night';
    socials: VenueSocialLink[];
    games: JamGame[];
    orderPriority: number;
}

// ─── Social & Palette Utilities ───────────────────────────────────────────────

const getSocialIcon = (redName: string): IconDefinition => {
    const iconMap: Record<string, IconDefinition> = {
        discord: faDiscord, instagram: faInstagram, twitter: faTwitter,
        x: faTwitter, youtube: faYoutube, tiktok: faTiktok,
        facebook: faFacebook, twitch: faTwitch, linkedin: faLinkedin,
    };
    return iconMap[redName.toLowerCase()] || faGlobe;
};

const getSocialHoverColor = (redName: string): string => {
    const colorMap: Record<string, string> = {
        discord: 'hover:text-vj-cyan hover:border-vj-cyan/60',
        instagram: 'hover:text-vj-magenta hover:border-vj-magenta/60',
        twitter: 'hover:text-vj-cyan hover:border-vj-cyan/60',
        x: 'hover:text-vj-text hover:border-vj-border',
        youtube: 'hover:text-vj-red hover:border-vj-red/60',
        tiktok: 'hover:text-vj-magenta hover:border-vj-magenta/60',
        facebook: 'hover:text-vj-cyan hover:border-vj-cyan/60',
        twitch: 'hover:text-vj-magenta hover:border-vj-magenta/60',
        linkedin: 'hover:text-vj-cyan hover:border-vj-cyan/60',
    };
    return colorMap[redName.toLowerCase()] || 'hover:text-vj-cyan hover:border-vj-cyan/60';
};

const parseSocials = (socialsString?: string): VenueSocialLink[] => {
    if (!socialsString?.trim()) return [];
    try {
        if (socialsString.trim().startsWith('[')) {
            const parsed = JSON.parse(socialsString);
            if (Array.isArray(parsed)) {
                return parsed.filter(
                    (item): item is VenueSocialLink =>
                        typeof item === 'object' &&
                        item !== null &&
                        'red' in item && typeof item.red === 'string' &&
                        'link' in item && typeof item.link === 'string'
                );
            }
        }

        const links = socialsString.split(',').map((s) => s.trim()).filter(Boolean);
        const parsedLinks: VenueSocialLink[] = [];
        for (const link of links) {
            if (/^https?:\/\//i.test(link)) {
                let red = 'web';
                const lower = link.toLowerCase();
                if (lower.includes('discord.')) red = 'discord';
                else if (lower.includes('instagram.')) red = 'instagram';
                else if (lower.includes('twitter.') || lower.includes('x.com')) red = 'twitter';
                else if (lower.includes('youtube.') || lower.includes('youtu.be')) red = 'youtube';
                else if (lower.includes('tiktok.')) red = 'tiktok';
                else if (lower.includes('facebook.')) red = 'facebook';
                else if (lower.includes('twitch.')) red = 'twitch';
                else if (lower.includes('linkedin.')) red = 'linkedin';
                parsedLinks.push({ red, link });
                continue;
            }
            const idx = link.indexOf(':');
            if (idx > -1) {
                const redTrim = link.substring(0, idx).trim().toLowerCase();
                const urlTrim = link.substring(idx + 1).trim();
                if (redTrim && urlTrim) {
                    parsedLinks.push({ red: redTrim, link: urlTrim });
                }
            }
        }
        if (parsedLinks.length > 0) return parsedLinks;
    } catch (e) {
        console.warn('Error parsing venue socials:', e);
    }
    return [];
};

const processImageUrl = (rawUrl?: string): { url?: string; theme: 'day' | 'night' } => {
    if (!rawUrl) return { url: undefined, theme: 'day' };

    let url = rawUrl.trim();
    let theme: 'day' | 'night' = 'day';

    if (url.toLowerCase().startsWith('night:')) {
        theme = 'night';
        url = url.substring(6).trim();
    } else if (url.toLowerCase().startsWith('day:')) {
        theme = 'day';
        url = url.substring(4).trim();
    }

    const driveMatch = url.match(/drive\.google\.com\/file\/d\/([^/]+)/);
    if (driveMatch && driveMatch[1]) {
        return { url: `https://drive.google.com/uc?id=${driveMatch[1]}`, theme };
    }

    return { url, theme };
};

const VENUE_PALETTES = [
    { grad: 'from-vj-yellow to-vj-red', solid: 'var(--vj-yellow)' },
    { grad: 'from-vj-cyan to-vj-blue', solid: 'var(--vj-cyan)' },
    { grad: 'from-vj-magenta to-vj-cyan', solid: 'var(--vj-magenta)' },
    { grad: 'from-vj-lime to-vj-cyan', solid: 'var(--vj-lime)' },
    { grad: 'from-vj-red to-vj-magenta', solid: 'var(--vj-red)' },
    { grad: 'from-vj-cyan to-vj-yellow', solid: 'var(--vj-cyan)' },
    { grad: 'from-vj-yellow to-vj-lime', solid: 'var(--vj-yellow)' },
    { grad: 'from-vj-lime to-vj-yellow', solid: 'var(--vj-lime)' },
];

const getVenuePalette = (seed: string) => {
    let hash = 0;
    for (let i = 0; i < seed.length; i++) {
        hash = seed.charCodeAt(i) + ((hash << 5) - hash);
    }
    return VENUE_PALETTES[Math.abs(hash) % VENUE_PALETTES.length];
};

// ─── Sub-Components ───────────────────────────────────────────────────────────

const VenueSocialLinks = ({ socials, limitInHeader }: { socials: VenueSocialLink[]; limitInHeader?: boolean }) => {
    if (socials.length === 0) return null;

    if (!limitInHeader) {
        return (
            <div className="flex items-center gap-1.5 flex-wrap">
                {socials.map((social, index) => {
                    const label = social.red.charAt(0).toUpperCase() + social.red.slice(1);
                    return (
                        <a
                            key={`${social.red}-${index}`}
                            href={social.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className={`w-10 h-10 vj-hit-44 flex items-center justify-center rounded-vj-sm bg-vj-surface-2 border border-vj-border text-vj-text-soft transition-colors hover:bg-vj-surface ${getSocialHoverColor(social.red)}`}
                            title={label}
                            aria-label={`${label} (abre en nueva pestaña)`}
                        >
                            <FontAwesomeIcon icon={getSocialIcon(social.red)} className="text-xs" aria-hidden="true" />
                        </a>
                    );
                })}
            </div>
        );
    }

    return (
        <div className="flex items-center gap-1.5 flex-nowrap">
            {socials.map((social, index) => {
                let displayClass = 'flex';
                if (index > 2) displayClass = 'hidden';
                else if (index > 0) displayClass = 'hidden sm:flex';
                const label = social.red.charAt(0).toUpperCase() + social.red.slice(1);

                return (
                    <a
                        key={`${social.red}-${index}`}
                        href={social.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className={`w-9 h-9 vj-hit-44 items-center justify-center rounded-vj-sm bg-vj-surface-2 border border-vj-border text-vj-text-soft transition-colors hover:bg-vj-surface flex-shrink-0 ${getSocialHoverColor(social.red)} ${displayClass}`}
                        title={label}
                        aria-label={`${label} (abre en nueva pestaña)`}
                    >
                        <FontAwesomeIcon icon={getSocialIcon(social.red)} className="text-xs" aria-hidden="true" />
                    </a>
                );
            })}

            {socials.length > 1 && (
                <div className="w-9 h-9 flex sm:hidden items-center justify-center rounded-vj-sm bg-vj-surface-2 border border-vj-border text-vj-text-soft text-xs font-bold flex-shrink-0 cursor-default" title="Más redes">
                    +{socials.length - 1}
                </div>
            )}

            {socials.length > 3 && (
                <div className="w-9 h-9 hidden sm:flex items-center justify-center rounded-vj-sm bg-vj-surface-2 border border-vj-border text-vj-text-soft text-xs font-bold flex-shrink-0 cursor-default" title="Más redes">
                    +{socials.length - 3}
                </div>
            )}
        </div>
    );
};

const VenueSection = ({
    venue,
    onGameClick,
    isExpanded,
    onToggle,
}: {
    venue: ProcessedVenue;
    onGameClick?: (game: Game) => void;
    isExpanded: boolean;
    onToggle: () => void;
}) => {
    const [btnHovered, setBtnHovered] = useState(false);
    const c = venue.accentColorSolid;

    return (
        <div
            className="rounded-vj overflow-hidden border border-vj-border/70 bg-vj-surface transition-colors duration-300"
            style={isExpanded ? { borderColor: `${c}66` } : {}}
        >
            <button
                type="button"
                onClick={onToggle}
                aria-expanded={isExpanded}
                onMouseEnter={() => setBtnHovered(true)}
                onMouseLeave={() => setBtnHovered(false)}
                className="w-full min-h-[44px] flex items-center gap-4 p-5 text-left transition-colors duration-200 cursor-pointer"
                style={{ backgroundColor: btnHovered ? 'rgba(255,255,255,0.04)' : 'transparent' }}
            >
                <div
                    className="w-1 self-stretch rounded-full flex-shrink-0"
                    style={{ background: `linear-gradient(to bottom, ${c}, ${c}55)` }}
                    aria-hidden="true"
                />

                {venue.logo ? (
                    <div
                        className={`w-12 h-12 rounded-vj-sm flex-shrink-0 flex items-center justify-center p-1.5 overflow-hidden ${venue.logoTheme === 'night'
                            ? 'bg-vj-surface-2 border border-vj-hairline'
                            : 'bg-white border border-vj-border'
                            }`}
                    >
                        <img src={venue.logo} alt={`Logo ${venue.name}`} className="w-full h-full object-contain" />
                    </div>
                ) : (
                    <div
                        className="w-12 h-12 rounded-vj-sm flex-shrink-0 flex items-center justify-center"
                        style={{ background: `${c}22`, border: `1px solid ${c}44` }}
                        aria-hidden="true"
                    >
                        <FontAwesomeIcon icon={faLocationDot} style={{ color: c }} className="text-lg" aria-hidden="true" />
                    </div>
                )}

                <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-0.5">
                        <h3 className="text-base font-medium transition-colors truncate" style={{ color: btnHovered ? c : '#EDEDEF' }}>
                            {venue.name}
                        </h3>
                    </div>
                    <div className="flex items-center gap-3 flex-wrap">
                        <span className="flex items-center gap-1 text-xs text-vj-muted">
                            <FontAwesomeIcon icon={faMapMarkerAlt} className="text-vj-muted text-xs" aria-hidden="true" />
                            <span>{venue.city}</span>
                        </span>
                        <span
                            className="text-xs font-semibold px-2 py-0.5 rounded-vj-sm"
                            style={{ color: c, background: `${c}1a`, border: `1px solid ${c}35` }}
                        >
                            {venue.games.length} {venue.games.length === 1 ? 'juego' : 'juegos'}
                        </span>
                    </div>
                </div>

                <div className="flex items-center gap-3 flex-shrink-0">
                    <VenueSocialLinks socials={venue.socials} limitInHeader />
                    <div className="w-8 h-8 flex items-center justify-center rounded-vj-sm transition-colors duration-200" style={{ background: `${c}1a`, color: c }} aria-hidden="true">
                        <FontAwesomeIcon icon={isExpanded ? faChevronUp : faChevronDown} className="text-xs" aria-hidden="true" />
                    </div>
                </div>
            </button>

            {isExpanded && (
                <div className="px-5 pb-6 pt-1 animate-[jam-fade-in_0.3s_ease-out]">
                    <div className="mb-6 flex flex-col md:flex-row gap-6 items-center md:items-start bg-vj-surface-2/50 p-5 rounded-vj border border-vj-border shadow-inner">
                        {venue.logo ? (
                            <div
                                className={`w-32 h-32 rounded-vj flex-shrink-0 flex items-center justify-center p-3 overflow-hidden ${venue.logoTheme === 'night'
                                    ? 'bg-vj-surface border border-vj-hairline'
                                    : 'bg-white border border-vj-border'
                                    }`}
                            >
                                <img src={venue.logo} alt={`Logo ${venue.name}`} className="w-full h-full object-contain" />
                            </div>
                        ) : (
                            <div className="w-32 h-32 rounded-vj flex-shrink-0 flex items-center justify-center" style={{ background: `${c}22`, border: `1px solid ${c}44` }} aria-hidden="true">
                                <FontAwesomeIcon icon={faLocationDot} style={{ color: c }} className="text-4xl" aria-hidden="true" />
                            </div>
                        )}

                        <div className="flex-1 text-center md:text-left flex flex-col justify-center h-full">
                            <p className="text-2xl font-semibold text-vj-text mb-2">{venue.name}</p>
                            <div className="flex flex-wrap items-center justify-center md:justify-start gap-3 mb-3">
                                <span className="flex items-center gap-1.5 text-sm font-medium px-3 py-1 rounded-vj-sm text-vj-text-soft bg-vj-surface border border-vj-border">
                                    <FontAwesomeIcon icon={faMapMarkerAlt} className="text-vj-muted" aria-hidden="true" />
                                    <span>{venue.city}</span>
                                </span>
                            </div>
                            <p className="text-vj-text-soft text-sm leading-relaxed max-w-2xl mb-4">
                                Esta sede oficial fue el punto de encuentro en {venue.city} para organizar equipos y darle vida a {venue.games.length} {venue.games.length === 1 ? 'juego asombroso' : 'juegos asombrosos'}.
                            </p>

                            {venue.socials.length > 0 && (
                                <div className="flex items-center justify-center md:justify-start gap-3 pt-3 border-t border-vj-border">
                                    <span className="text-xs text-vj-muted font-semibold tracking-[0.01em]">Redes:</span>
                                    <VenueSocialLinks socials={venue.socials} />
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="flex items-center gap-2 mb-4">
                        <FontAwesomeIcon icon={faGamepad} className="text-lg" style={{ color: c }} aria-hidden="true" />
                        <h4 className="text-vj-text font-bold text-lg">Juegos desarrollados</h4>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
                        {venue.games.map((game) => (
                            <GameCard
                                key={game.id || game.title}
                                game={game}
                                onGameClick={onGameClick}
                                accentColor={c}
                            />
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};

const EditionSection = ({
    edition,
    onGameClick,
}: {
    edition: ProcessedEdition;
    onGameClick?: (game: Game) => void;
}) => {
    const [expandedVenues, setExpandedVenues] = useState<Set<string>>(new Set());

    const toggleVenue = (venueId: string) => {
        setExpandedVenues((prev) => {
            const newSet = new Set(prev);
            newSet.has(venueId) ? newSet.delete(venueId) : newSet.add(venueId);
            return newSet;
        });
    };

    const expandAll = () => setExpandedVenues(new Set(edition.venues.map((v) => v.id)));
    const collapseAll = () => setExpandedVenues(new Set());

    const totalGamesInEdition = edition.venues.reduce((acc, v) => acc + v.games.length, 0);
    const allExpanded = expandedVenues.size === edition.venues.length;

    return (
        <section className="mb-16">
            <div className="flex items-start gap-5 mb-6">
                <div className="hidden md:flex flex-col items-center justify-center bg-vj-surface border border-vj-border rounded-vj px-4 py-3 shadow-lg flex-shrink-0">
                    <FontAwesomeIcon icon={faCalendarAlt} className="text-vj-yellow text-xl mb-1" aria-hidden="true" />
                    <span className="text-vj-yellow font-semibold text-lg leading-none">{edition.year}</span>
                </div>

                <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 flex-wrap">
                        <h2 className="text-[length:var(--vj-text-h2)] font-semibold text-vj-text tracking-tight">
                            Edición {edition.year}
                        </h2>
                        <div className="flex items-center gap-2">
                            <span className="inline-flex items-center gap-1.5 bg-vj-yellow/15 border border-vj-yellow/35 text-vj-yellow text-xs font-bold px-3 py-1 rounded-vj-sm">
                                <FontAwesomeIcon icon={faGamepad} className="text-xs" aria-hidden="true" />
                                <span>{totalGamesInEdition} juegos</span>
                            </span>
                            <span className="inline-flex items-center gap-1.5 bg-vj-surface-2 border border-vj-border text-vj-text-soft text-xs font-medium px-3 py-1 rounded-vj-sm">
                                <FontAwesomeIcon icon={faLayerGroup} className="text-xs" aria-hidden="true" />
                                <span>{edition.venues.length} {edition.venues.length === 1 ? 'sede' : 'sedes'}</span>
                            </span>
                        </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5 mt-3">
                        {edition.venues.map((v) => (
                            <span
                                key={v.id}
                                className="text-xs font-medium px-2.5 py-1 rounded-vj-sm flex items-center gap-1"
                                style={{
                                    color: v.accentColorSolid,
                                    background: `${v.accentColorSolid}20`,
                                    border: `1px solid ${v.accentColorSolid}35`,
                                }}
                            >
                                <FontAwesomeIcon icon={faLocationDot} className="text-xs" aria-hidden="true" />
                                <span>{v.city}</span>
                            </span>
                        ))}
                    </div>
                </div>

                {edition.venues.length > 1 && (
                    <button
                        type="button"
                        onClick={allExpanded ? collapseAll : expandAll}
                        className="hidden sm:flex items-center gap-2 min-h-[44px] text-xs font-bold text-vj-text-soft hover:text-vj-text hover:border-vj-cyan transition-colors bg-vj-surface-2 border border-vj-border px-3.5 py-2 rounded-vj-sm flex-shrink-0 mt-1 cursor-pointer"
                    >
                        <FontAwesomeIcon icon={allExpanded ? faChevronUp : faChevronDown} className="text-xs" aria-hidden="true" />
                        <span>{allExpanded ? 'Colapsar todo' : 'Expandir todo'}</span>
                    </button>
                )}
            </div>

            <div className="h-px bg-vj-border/60 mb-6" />

            <div className="flex flex-col gap-3">
                {edition.venues.map((venue) => (
                    <VenueSection
                        key={venue.id}
                        venue={venue}
                        onGameClick={onGameClick}
                        isExpanded={expandedVenues.has(venue.id)}
                        onToggle={() => toggleVenue(venue.id)}
                    />
                ))}
            </div>
        </section>
    );
};

// ─── Live In-Progress / Upcoming Jam Card ──────────────────────────────────────

const statusBadgeText: Record<string, string> = {
    active: 'EN CURSO',
    open: 'INSCRIPCIONES ABIERTAS',
    upcoming: 'PRÓXIMAMENTE',
    voting: 'VOTACIÓN',
    ended: 'FINALIZADA',
    draft: 'BORRADOR',
};

const statusBadgeStyle: Record<string, { bg: string; border: string; text: string; dot: string; live?: boolean }> = {
    active: { bg: 'bg-vj-lime/15', border: 'border-vj-lime/45', text: 'text-vj-lime', dot: 'bg-vj-lime', live: true },
    open: { bg: 'bg-vj-lime/15', border: 'border-vj-lime/45', text: 'text-vj-lime', dot: 'bg-vj-lime', live: true },
    upcoming: { bg: 'bg-vj-yellow/15', border: 'border-vj-yellow/45', text: 'text-vj-yellow', dot: 'bg-vj-yellow' },
    voting: { bg: 'bg-vj-cyan/15', border: 'border-vj-cyan/45', text: 'text-vj-cyan', dot: 'bg-vj-cyan' },
    ended: { bg: 'bg-vj-surface-2', border: 'border-vj-border', text: 'text-vj-text-soft', dot: 'bg-vj-muted' },
    draft: { bg: 'bg-vj-surface-2', border: 'border-vj-border', text: 'text-vj-muted', dot: 'bg-vj-muted' },
};

const getDurationLabel = (start: Date | null, end: Date | null): string | null => {
    if (!start || !end) return null;
    const days = (end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24);
    if (days <= 0) return null;
    if (days <= 3.5) return `${Math.max(24, Math.round(days) * 24)} horas`;
    if (days < 60) return `${Math.round(days)} días`;
    return `${Math.round(days / 30)} meses`;
};

const LiveJamCard = ({ jam }: { jam: JamEvent }) => {
    const isLive = jam.status === 'active' || jam.status === 'open';
    const accent = jam.accentColor || '#e34262';
    const accentText = jam.accentTextColor || '#ffffff';
    const badge = statusBadgeStyle[jam.status] ?? statusBadgeStyle.draft;

    const chips: string[] = [];
    const duration = getDurationLabel(jam.startDate, jam.endDate);
    if (duration) chips.push(duration);
    if (jam.stats?.participants) chips.push(`${jam.stats.participants} participantes`);
    if (jam.isCharity) chips.push('Benéfico');

    const dateLabel = jam.startDate
        ? new Date(jam.startDate).toLocaleDateString('es-VE', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
        })
        : null;

    return (
        <div className="group relative rounded-vj overflow-hidden border border-vj-hairline bg-vj-surface hover:border-vj-border transition-colors duration-150 flex flex-col gap-4 p-6">
            {/* Header: chip + status badge */}
            <div className="relative z-10 flex items-center justify-between gap-3">
                <div
                    className="w-12 h-12 rounded-vj-sm flex items-center justify-center flex-shrink-0 overflow-hidden bg-vj-bg-deep border border-vj-hairline"
                >
                    {jam.logo ? (
                        <img
                            src={jam.logo}
                            alt={`Logo ${jam.name}`}
                            className="w-8 h-9 object-contain"
                        />
                    ) : (
                        <FontAwesomeIcon
                            icon={isLive ? faRocket : jam.status === 'ended' ? faTrophy : faClock}
                            className="text-base text-vj-muted"
                            aria-hidden="true"
                        />
                    )}
                </div>

                <span
                    className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-md text-xs font-medium border ${badge.bg} ${badge.border} ${badge.text}`}
                >
                    {badge.live ? (
                        <span className="relative flex h-1.5 w-1.5" aria-hidden="true">
                            <span className="animate-ping motion-reduce:animate-none absolute inline-flex h-full w-full rounded-full bg-vj-lime opacity-75" />
                            <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-vj-lime" />
                        </span>
                    ) : (
                        <span className={`h-1.5 w-1.5 rounded-full ${badge.dot}`} aria-hidden="true" />
                    )}
                    {statusBadgeText[jam.status] || jam.status}
                </span>
            </div>

            {/* Body */}
            <div className="relative z-10 flex flex-col gap-2">
                <h3>
                    <button
                        type="button"
                        onClick={() => route(`/jam/${jam.slug}`)}
                        className="text-left text-xl font-semibold text-vj-text hover:text-vj-yellow leading-snug tracking-tight transition-colors cursor-pointer"
                    >
                        {jam.name}
                    </button>
                </h3>
                {jam.tagline && (
                    <p className="text-sm text-vj-text-soft leading-relaxed font-normal">
                        {jam.tagline}
                    </p>
                )}

                {chips.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                        {chips.slice(0, 3).map((chip) => (
                            <span
                                key={chip}
                                className="inline-flex items-center px-2 py-0.5 rounded-md bg-vj-bg-deep border border-vj-hairline text-xs font-medium text-vj-text-soft"
                            >
                                {chip}
                            </span>
                        ))}
                    </div>
                )}

                <span className="font-mono text-xs text-vj-muted pt-0.5">
                    Ed. {jam.edition} · {jam.platform ?? 'Itch.io'}
                </span>
            </div>

            <div className="flex-1" />

            {/* Date */}
            {dateLabel && (
                <div className="relative z-10 flex items-center gap-2 px-3 py-2 rounded-vj-sm bg-vj-bg-deep border border-vj-hairline">
                    <FontAwesomeIcon icon={faCalendarAlt} className="text-xs text-vj-muted" aria-hidden="true" />
                    <span className="text-xs font-mono font-medium text-vj-text-soft">
                        {dateLabel}
                    </span>
                </div>
            )}

            {/* Button */}
            <button
                type="button"
                onClick={() => route(`/jam/${jam.slug}`)}
                className="relative z-10 flex items-center justify-center gap-2 w-full min-h-[40px] rounded-vj-sm font-semibold text-sm hover:opacity-90 transition-opacity cursor-pointer"
                style={{ backgroundColor: accent, color: accentText }}
            >
                <span>Explorar Jam</span>
                <FontAwesomeIcon icon={faArrowRight} className="text-xs" aria-hidden="true" />
            </button>
        </div>
    );
};

// ─── Main Page ────────────────────────────────────────────────────────────────

type HubTab = 'all' | 'live' | 'ended' | 'history';

const JamListPage = ({ games = [], settings = [], onGameClick }: JamListPageProps) => {
    const [searchTerm, setSearchTerm] = useState('');
    const [activeAlpha, setActiveAlpha] = useState<string | null>(null);
    const [activeTab, setActiveTab] = useState<HubTab>('all');

    const { isAuthenticated, myPermissions, myRoles } = useSpacetimeDB();
    const canOpenStudio = Boolean(
        isAuthenticated &&
            (myPermissions?.has(JAM_PERMISSIONS.JAM_CREATE_PAGE) ||
                myPermissions?.has(JAM_PERMISSIONS.JAM_EDIT_ANY_PAGE) ||
                myPermissions?.has(JAM_PERMISSIONS.JAM_MODERATE_PAGES) ||
                myRoles?.has('superadmin'))
    );

    const { activeJams: cmsJams } = useJamSummaries();
    const inProgressOrUpcomingJams = useMemo(
        () => cmsJams.filter((j) => ['active', 'open', 'upcoming', 'voting'].includes(j.status)),
        [cmsJams]
    );
    const endedJams = useMemo(
        () => cmsJams.filter((j) => j.status === 'ended'),
        [cmsJams]
    );

    useEffect(() => {
        document.title = 'Game Jams realizadas en Venezuela';
        let meta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
        if (!meta) {
            meta = document.createElement('meta');
            meta.name = 'description';
            document.head.appendChild(meta);
        }
        meta.content =
            'Game Jams realizadas en Venezuela. Participa en jams en curso, hackathons activos y explora el catálogo histórico de videojuegos realizados en jams.';
    }, []);

    const jamSearchIndex = useMemo(() => buildGameSearchIndex(games), [games]);

    // Filter historical games
    const filteredGames = useMemo(() => {
        const trimmed = searchTerm.trim();
        let result = trimmed.length >= 2
            ? searchIndexedGames(jamSearchIndex, trimmed, {
                  includeDescription: true,
                  allowFuzzy: true,
              }).map((m) => m.game)
            : games;

        if (activeAlpha) {
            result = result.filter((g) => {
                const character = normalizeFirstAlphaChar(g.title);
                const isLetter = /^[A-Z]$/.test(character);
                if (activeAlpha === '#') return !isLetter;
                return character === activeAlpha;
            });
        }

        return result;
    }, [games, jamSearchIndex, activeAlpha, searchTerm]);

    // Group historical games into editions & venues
    const processedEditions = useMemo(() => {
        if (!filteredGames?.length || !settings?.length) return [];

        const settingsByUID = new Map<string, JamSettingRow>();
        settings.forEach((s) => {
            if (s.UID) settingsByUID.set(s.UID, s);
        });

        const editionVenueGames = new Map<string, Map<string, JamGame[]>>();

        filteredGames.forEach((game) => {
            if (!game.Jam_Org_UID || !game.Jam_Edition) return;
            const setting = settingsByUID.get(game.Jam_Org_UID);
            if (!setting) return;

            const editionKey = game.Jam_Edition;
            if (!editionVenueGames.has(editionKey)) editionVenueGames.set(editionKey, new Map());
            const venueMap = editionVenueGames.get(editionKey)!;
            if (!venueMap.has(game.Jam_Org_UID)) venueMap.set(game.Jam_Org_UID, []);
            venueMap.get(game.Jam_Org_UID)!.push(game);
        });

        const editions: ProcessedEdition[] = [];

        editionVenueGames.forEach((venueMap, editionYear) => {
            const venues: ProcessedVenue[] = [];
            let orgName = '';

            venueMap.forEach((venueGames, venueUID) => {
                const setting = settingsByUID.get(venueUID);
                if (!setting) return;
                if (!orgName) orgName = setting.Organization;

                const palette = getVenuePalette(setting.Venue_City || setting.Venue);
                const logoData = processImageUrl(setting.Venue_Logo_URL || setting.Venue_Logo);

                venues.push({
                    id: `${editionYear}-${venueUID}`,
                    uid: venueUID,
                    name: setting.Venue,
                    city: setting.Venue_City || setting.Venue,
                    accentColor: palette.grad,
                    accentColorSolid: palette.solid,
                    logo: logoData.url,
                    logoTheme: logoData.theme,
                    socials: parseSocials(setting.Venue_Socials),
                    games: venueGames,
                    orderPriority: (() => {
                        const parsed = parseInt(setting.Order_Priority || '0', 10);
                        return Number.isFinite(parsed) ? parsed : 0;
                    })(),
                });
            });

            venues.sort((a, b) => a.orderPriority - b.orderPriority);

            if (venues.length > 0) {
                editions.push({ id: `${orgName}-${editionYear}`, year: editionYear, orgName, venues });
            }
        });

        editions.sort((a, b) => {
            const yA = parseInt(a.year.replace(/\D/g, ''), 10) || 0;
            const yB = parseInt(b.year.replace(/\D/g, ''), 10) || 0;
            return yA !== yB ? yB - yA : b.year.localeCompare(a.year);
        });

        return editions;
    }, [filteredGames, settings]);

    // Statistics
    const totalStats = useMemo(() => {
        const totalGames = processedEditions.reduce(
            (acc, ed) => acc + ed.venues.reduce((vAcc, v) => vAcc + v.games.length, 0),
            0
        );
        const totalVenues = processedEditions.reduce((acc, ed) => acc + ed.venues.length, 0);
        const totalCities = new Set(processedEditions.flatMap((ed) => ed.venues.map((v) => v.city))).size;

        return {
            games: totalGames || games.length,
            editions: processedEditions.length,
            venues: totalVenues,
            cities: totalCities,
            liveJams: inProgressOrUpcomingJams.length,
            endedJams: endedJams.length,
        };
    }, [processedEditions, games.length, inProgressOrUpcomingJams.length, endedJams.length]);

    return (
        <PageLayout backButton>

            {/* ─── Hero Header & Stats ────────────────────────────────────────── */}
            <section className="mb-12" aria-labelledby="jams-title">
                <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 mb-10">
                    <div className="max-w-3xl">
                        <h1
                            id="jams-title"
                            className="text-[length:var(--vj-text-display)] font-semibold text-vj-text leading-[1.08] tracking-tight mb-4 text-balance"
                        >
                            Game jams Venezuela
                        </h1>
                        <p className="text-vj-text-soft text-base md:text-lg leading-relaxed">
                            Videojuegos desarrollados por la comunidad en maratones de 48 horas.
                            Participa en eventos en vivo, apoya causas benéficas y descubre todo el catálogo de juegos creados en Venezuela.
                        </p>
                        {canOpenStudio && (
                            <div className="flex flex-wrap items-center gap-3 mt-5">
                                <a
                                    href="/jams/studio"
                                    onMouseEnter={() => prefetchRoute('/jams/studio')}
                                    onFocus={() => prefetchRoute('/jams/studio')}
                                    onClick={(e) => {
                                        e.preventDefault();
                                        route('/jams/studio');
                                    }}
                                    className="min-h-[40px] px-4 rounded-vj-sm border border-vj-border bg-vj-surface-2 hover:border-vj-cyan text-vj-text text-xs font-semibold inline-flex items-center gap-2 transition-colors"
                                >
                                    <FontAwesomeIcon icon={faPen} className="text-xs" aria-hidden="true" />
                                    <span>Mis Jams (Studio)</span>
                                </a>
                                <a
                                    href="/jams/new"
                                    onMouseEnter={() => prefetchRoute('/jams/new')}
                                    onFocus={() => prefetchRoute('/jams/new')}
                                    onClick={(e) => {
                                        e.preventDefault();
                                        route('/jams/new');
                                    }}
                                    className="min-h-[40px] px-4 rounded-vj-sm bg-vj-yellow text-vj-ink text-xs font-semibold inline-flex items-center gap-2 hover:opacity-90 transition-opacity"
                                >
                                    <FontAwesomeIcon icon={faPlus} className="text-xs" aria-hidden="true" />
                                    <span>Crear Game Jam</span>
                                </a>
                            </div>
                        )}
                    </div>

                    {/* Dashboard Stats */}
                    <div className="flex flex-wrap gap-3">
                        {[
                            { value: inProgressOrUpcomingJams.length, label: 'En vivo o próximas' },
                            { value: totalStats.games, label: 'Juegos' },
                            { value: totalStats.editions, label: 'Ediciones' },
                            { value: totalStats.cities || 1, label: 'Ciudades' },
                        ].map(({ value, label }) => (
                            <div
                                key={label}
                                className="flex flex-col gap-1 bg-vj-surface border border-vj-hairline rounded-vj px-4 py-3 min-w-[112px]"
                            >
                                <p className="text-vj-muted text-xs font-medium">{label}</p>
                                <p className="text-vj-text font-mono font-medium text-xl leading-none tabular-nums">{value}</p>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Navigation Tabs */}
                <div
                    className="flex items-center gap-2 mb-8 border-b border-vj-border pb-4 overflow-x-auto scrollbar-hide"
                    role="group"
                    aria-label="Filtrar eventos de game jams"
                >
                    <button
                        type="button"
                        onClick={() => setActiveTab('all')}
                        aria-pressed={activeTab === 'all'}
                        className={`min-h-[44px] px-4 rounded-vj-sm border text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap transition-colors cursor-pointer ${
                            activeTab === 'all'
                                ? 'bg-vj-yellow text-vj-ink border-vj-yellow'
                                : 'bg-vj-surface-2 text-vj-text-soft border-vj-border hover:border-vj-cyan hover:text-vj-text'
                        }`}
                    >
                        <FontAwesomeIcon icon={faLayerGroup} className="text-xs" aria-hidden="true" />
                        <span>Todos los eventos</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab('live')}
                        aria-pressed={activeTab === 'live'}
                        className={`min-h-[44px] px-4 rounded-vj-sm border text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap transition-colors cursor-pointer ${
                            activeTab === 'live'
                                ? 'bg-vj-yellow text-vj-ink border-vj-yellow'
                                : 'bg-vj-surface-2 text-vj-text-soft border-vj-border hover:border-vj-cyan hover:text-vj-text'
                        }`}
                    >
                        <FontAwesomeIcon icon={faFire} className="text-xs" aria-hidden="true" />
                        <span>Próximamente ({inProgressOrUpcomingJams.length})</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab('ended')}
                        aria-pressed={activeTab === 'ended'}
                        className={`min-h-[44px] px-4 rounded-vj-sm border text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap transition-colors cursor-pointer ${
                            activeTab === 'ended'
                                ? 'bg-vj-yellow text-vj-ink border-vj-yellow'
                                : 'bg-vj-surface-2 text-vj-text-soft border-vj-border hover:border-vj-cyan hover:text-vj-text'
                        }`}
                    >
                        <FontAwesomeIcon icon={faTrophy} className="text-xs" aria-hidden="true" />
                        <span>Finalizadas ({endedJams.length})</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab('history')}
                        aria-pressed={activeTab === 'history'}
                        className={`min-h-[44px] px-4 rounded-vj-sm border text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap transition-colors cursor-pointer ${
                            activeTab === 'history'
                                ? 'bg-vj-yellow text-vj-ink border-vj-yellow'
                                : 'bg-vj-surface-2 text-vj-text-soft border-vj-border hover:border-vj-cyan hover:text-vj-text'
                        }`}
                    >
                        <FontAwesomeIcon icon={faGamepad} className="text-xs" aria-hidden="true" />
                        <span>Juegos realizados ({totalStats.games})</span>
                    </button>
                </div>
            </section>

            {/* ─── Section: Jams en Progreso & Próximas (CMS) ────────────────── */}
            {(activeTab === 'all' || activeTab === 'live') && inProgressOrUpcomingJams.length > 0 && (
                <section className="mb-20">
                    <div className="flex items-center justify-between gap-4 mb-8">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-vj-sm bg-vj-magenta/15 border border-vj-magenta/35 flex items-center justify-center text-vj-magenta" aria-hidden="true">
                                <FontAwesomeIcon icon={faRocket} className="text-lg" aria-hidden="true" />
                            </div>
                            <div>
                                <h2 className="text-2xl sm:text-3xl font-semibold text-vj-text tracking-tight">
                                    Jams para participar
                                </h2>
                                <p className="text-vj-text-soft text-sm">
                                    Convocatorias abiertas listas para que participes
                                </p>
                            </div>
                        </div>
                    </div>

                    <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
                        {inProgressOrUpcomingJams.map((jam) => (
                            <LiveJamCard key={`${jam.slug}-${jam.edition}`} jam={jam} />
                        ))}
                    </div>
                </section>
            )}

            {/* ─── Section: Jams Finalizadas (CMS) ───────────────────────────── */}
            {activeTab === 'ended' && endedJams.length > 0 && (
                <section className="mb-20">
                    <div className="flex items-center justify-between gap-4 mb-8">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-vj-sm bg-vj-surface-2 border border-vj-border flex items-center justify-center text-vj-yellow" aria-hidden="true">
                                <FontAwesomeIcon icon={faTrophy} className="text-lg" aria-hidden="true" />
                            </div>
                            <div>
                                <h2 className="text-[length:var(--vj-text-h2)] font-semibold text-vj-text tracking-tight">
                                    Jams y eventos finalizados
                                </h2>
                                <p className="text-vj-text-soft text-sm">
                                    Revive las ediciones concluidas, juegos entregados y causas apoyadas
                                </p>
                            </div>
                        </div>
                    </div>

                    <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
                        {endedJams.map((jam) => (
                            <LiveJamCard key={`${jam.slug}-${jam.edition}`} jam={jam} />
                        ))}
                    </div>
                </section>
            )}

            {/* ─── Section: Historial de Ediciones y Sedes (Games) ───────────── */}
            {(activeTab === 'all' || activeTab === 'history') && (

                <section>

                    <div className="relative z-50 mb-12">
                        <div className="relative bg-vj-surface border border-vj-border rounded-vj p-4 md:p-6 shadow-2xl">
                            <div className="flex flex-col lg:flex-row gap-6 items-stretch lg:items-center">
                                <div className="flex-1 lg:flex-[1.2]">
                                    <SearchBar
                                        searchTerm={searchTerm}
                                        onSearchChange={setSearchTerm}
                                        games={games}
                                        onSelectGame={onGameClick || (() => { })}
                                        recentStorageKey="vj:jams:recent-searches"
                                        renderSuggestionSubtitle={(game: JamGame) => {
                                            const setting = settings?.find((s) => s.UID === game.Jam_Org_UID);
                                            const venue = setting?.Venue || 'Sede';
                                            const org = setting?.Organization || 'Jam';
                                            return (
                                                <span className="flex items-center gap-1.5 text-xs mt-0.5">
                                                    <span className="text-vj-yellow font-semibold">{venue}</span>
                                                    <span className="text-vj-muted">•</span>
                                                    <span className="text-vj-text-soft">
                                                        {org} {game.Jam_Edition}
                                                    </span>
                                                </span>
                                            );
                                        }}
                                    />
                                </div>

                                <div className="hidden lg:block w-px h-10 bg-vj-border/60" />

                                <div className="flex-1 overflow-x-auto scrollbar-hide">
                                    <AlphaFilter
                                        activeAlpha={activeAlpha}
                                        onAlphaChange={setActiveAlpha}
                                        className="bg-transparent border-none"
                                    />
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="flex items-center justify-between gap-4 mb-8">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-vj-sm bg-vj-yellow/15 border border-vj-yellow/35 flex items-center justify-center text-vj-yellow" aria-hidden="true">
                                <FontAwesomeIcon icon={faGamepad} className="text-lg" aria-hidden="true" />
                            </div>
                            <div>
                                <h2 className="text-[length:var(--vj-text-h2)] font-semibold text-vj-text tracking-tight">
                                    Catálogo histórico por edición y sedes
                                </h2>
                                <p className="text-vj-text-soft text-sm">
                                    Todos los prototipos y videojuegos desarrollados en eventos anteriores
                                </p>
                            </div>
                        </div>
                    </div>

                    {processedEditions.length > 0 ? (
                        processedEditions.map((edition) => (
                            <EditionSection
                                key={edition.id}
                                edition={edition}
                                onGameClick={onGameClick}
                            />
                        ))
                    ) : games.length > 0 ? (
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
                            {filteredGames.map((game) => (
                                <GameCard
                                    key={game.id || game.title}
                                    game={game}
                                    onGameClick={onGameClick}
                                    accentColor="#FFD02B"
                                />
                            ))}
                        </div>
                    ) : (
                        <div className="flex flex-col items-center justify-center py-24 bg-vj-surface border border-vj-hairline rounded-vj text-center gap-3">
                            <FontAwesomeIcon icon={faGamepad} className="text-4xl text-vj-muted" aria-hidden="true" />
                            <h3 className="text-xl font-semibold text-vj-text">No se encontraron juegos</h3>
                            <p className="text-vj-text-soft max-w-sm text-sm">
                                Prueba ajustando los filtros de búsqueda o la selección alfabética.
                            </p>
                        </div>
                    )}
                </section>
            )}
        </PageLayout>
    );
};

export default JamListPage;
