import { h } from 'preact';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faArrowUpRightFromSquare,
    faClock,
    faGlobe,
    faLocationDot,
} from '@fortawesome/free-solid-svg-icons';
import { buildContentBlocks, renderRichText } from '@/common/markdown';
import type { JamEvent, JamVenueSectionBlock } from '../types';

interface JamVenueSectionProps {
    jam: JamEvent;
    section?: JamVenueSectionBlock;
}

const MODE_LABELS: Record<string, string> = {
    offline: 'Presencial',
    hybrid: 'Híbrido',
    online: 'Online',
};

const isHttpsUrl = (url?: string): url is string =>
    Boolean(url && /^https:\/\//i.test(url.trim()));

const JamVenueSection = ({ jam, section }: JamVenueSectionProps) => {
    const venueName = section?.venueName || jam.locationVenue || '';
    const address = section?.address || jam.locationAddress || '';
    const city = section?.city || jam.locationCity || '';
    const state = section?.state || jam.locationState || '';
    const country = section?.country || jam.locationCountry || '';
    const scheduleNote = section?.scheduleNote || '';
    const descriptionMd = section?.descriptionMd || '';
    const mapUrl = isHttpsUrl(section?.mapUrl) ? section!.mapUrl!.trim() : '';
    const embedUrl = isHttpsUrl(section?.embedUrl) ? section!.embedUrl!.trim() : '';
    const onlineUrlRaw = section?.onlineUrl || jam.onlineUrl || '';
    const onlineUrl = isHttpsUrl(onlineUrlRaw) ? onlineUrlRaw.trim() : '';

    const hasPhysicalInfo = Boolean(venueName || address || city || state || scheduleNote || mapUrl);
    if (!hasPhysicalInfo && !onlineUrl && !descriptionMd && !embedUrl) {
        return null;
    }

    const modeKey = (jam.attendanceMode || (hasPhysicalInfo && onlineUrl ? 'hybrid' : hasPhysicalInfo ? 'offline' : 'online')).toLowerCase();
    const badge = section?.badge || MODE_LABELS[modeKey] || 'Sede';
    const title = section?.title || 'Sede y ubicación';
    const subtitle = section?.subtitle || '';

    const bgClass =
        section?.theme === 'base-200'
            ? 'bg-vj-surface/40'
            : section?.theme === 'base-300'
              ? 'bg-vj-surface-2/40'
              : section?.theme === 'neutral'
                ? 'bg-vj-bg-deep text-vj-text'
                : 'bg-vj-bg';

    const locationLine = [city, state, country].filter(Boolean).join(', ');
    const descriptionBlocks = descriptionMd ? buildContentBlocks(descriptionMd) : [];

    return (
        <section className={`py-20 px-6 ${bgClass}`}>
            <div className="max-w-5xl mx-auto space-y-10">
                <div className="text-center space-y-3">
                    <span className="inline-flex items-center rounded-vj-sm border border-vj-cyan/50 bg-vj-cyan/15 text-vj-cyan text-xs font-semibold px-3 py-1">
                        {badge}
                    </span>
                    <h2 className="text-[length:var(--vj-text-h2)] font-semibold text-vj-text">
                        {title}
                    </h2>
                    {subtitle && (
                        <p className="text-vj-muted text-sm tracking-[0.01em]">{subtitle}</p>
                    )}
                </div>

                {(hasPhysicalInfo || onlineUrl) && (
                    <div
                        className={`grid gap-6 ${
                            hasPhysicalInfo && onlineUrl ? 'md:grid-cols-2' : 'md:grid-cols-1'
                        }`}
                    >
                        {hasPhysicalInfo && (
                            <div className="rounded-vj border border-vj-border bg-vj-surface p-6 space-y-4">
                                <div className="flex items-center gap-3">
                                    <div
                                        className="w-10 h-10 rounded-vj-sm bg-vj-yellow/15 border border-vj-yellow/40 text-vj-yellow flex items-center justify-center shrink-0"
                                        aria-hidden="true"
                                    >
                                        <FontAwesomeIcon icon={faLocationDot} />
                                    </div>
                                    <div>
                                        <h3 className="text-lg font-semibold text-vj-text">
                                            {venueName || 'Espacio presencial'}
                                        </h3>
                                        {locationLine && (
                                            <p className="text-xs text-vj-muted font-medium">
                                                {locationLine}
                                            </p>
                                        )}
                                    </div>
                                </div>

                                {address && (
                                    <p className="text-sm text-vj-text-soft leading-relaxed">
                                        {address}
                                    </p>
                                )}

                                {scheduleNote && (
                                    <p className="text-sm text-vj-text-soft flex items-start gap-2">
                                        <FontAwesomeIcon
                                            icon={faClock}
                                            className="text-vj-muted mt-1 text-xs shrink-0"
                                            aria-hidden="true"
                                        />
                                        <span>{scheduleNote}</span>
                                    </p>
                                )}

                                {mapUrl && (
                                    <div className="pt-1">
                                        <a
                                            href={mapUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-vj-sm border border-vj-border bg-vj-surface-2 hover:border-vj-yellow text-vj-text text-sm font-semibold transition-colors"
                                        >
                                            <span>Abrir en Google Maps</span>
                                            <FontAwesomeIcon
                                                icon={faArrowUpRightFromSquare}
                                                className="text-xs text-vj-yellow"
                                                aria-hidden="true"
                                            />
                                        </a>
                                    </div>
                                )}
                            </div>
                        )}

                        {onlineUrl && (
                            <div className="rounded-vj border border-vj-border bg-vj-surface p-6 space-y-4 flex flex-col justify-between">
                                <div className="space-y-3">
                                    <div className="flex items-center gap-3">
                                        <div
                                            className="w-10 h-10 rounded-vj-sm bg-vj-cyan/15 border border-vj-cyan/40 text-vj-cyan flex items-center justify-center shrink-0"
                                            aria-hidden="true"
                                        >
                                            <FontAwesomeIcon icon={faGlobe} />
                                        </div>
                                        <div>
                                            <h3 className="text-lg font-semibold text-vj-text">
                                                Espacio virtual
                                            </h3>
                                            <p className="text-xs text-vj-muted font-medium">
                                                Participación remota
                                            </p>
                                        </div>
                                    </div>
                                    <p className="text-sm text-vj-text-soft leading-relaxed">
                                        Conéctate con la comunidad, encuentra equipo y recibe mentorías desde cualquier lugar.
                                    </p>
                                </div>

                                <div className="pt-1">
                                    <a
                                        href={onlineUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-vj-sm bg-vj-cyan text-vj-ink text-sm font-semibold hover:opacity-90 transition-opacity"
                                    >
                                        <span>Unirse al espacio virtual</span>
                                        <FontAwesomeIcon
                                            icon={faArrowUpRightFromSquare}
                                            className="text-xs"
                                            aria-hidden="true"
                                        />
                                    </a>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {descriptionBlocks.length > 0 && (
                    <div className="space-y-4 text-vj-text-soft text-base leading-relaxed">
                        {descriptionBlocks.map((block, idx) => {
                            if (block.kind === 'header') {
                                return (
                                    <h3 key={idx} className="text-xl font-semibold text-vj-text pt-2">
                                        {renderRichText(block.text)}
                                    </h3>
                                );
                            }
                            if (block.kind === 'list') {
                                return (
                                    <ul
                                        key={idx}
                                        className="space-y-2 list-disc list-inside bg-vj-surface/70 p-5 rounded-vj border border-vj-border/60"
                                    >
                                        {block.items.map((item, i) => (
                                            <li key={i}>
                                                {renderRichText(typeof item === 'string' ? item : item.text)}
                                            </li>
                                        ))}
                                    </ul>
                                );
                            }
                            if (block.kind === 'paragraph') {
                                return <p key={idx}>{renderRichText(block.lines.join(' '))}</p>;
                            }
                            return null;
                        })}
                    </div>
                )}

                {embedUrl && (
                    <div className="aspect-video w-full rounded-vj overflow-hidden shadow-2xl border border-vj-border bg-vj-surface-2">
                        <iframe
                            src={embedUrl}
                            title={venueName || title}
                            loading="lazy"
                            referrerPolicy="no-referrer-when-downgrade"
                            className="w-full h-full border-0"
                            allowFullScreen
                        />
                    </div>
                )}
            </div>
        </section>
    );
};

export default JamVenueSection;
