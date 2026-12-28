import { h } from 'preact';
import { useMemo } from 'preact/hooks';
import { parseDate } from '@/common/markdown';
import type { Game } from '@/types';
import type { JamEvent, JamSectionBlock } from '../types';
import { resolveJamGames, type JamGameData } from '../resolveJamGames';
import JamHero from './JamHero';
import JamStatBar from './JamStatBar';
import JamAbout from './JamAbout';
import JamSponsors from './JamSponsors';
import JamPrizes from './JamPrizes';
import JamDonation from './JamDonation';
import JamSchedule from './JamSchedule';
import JamGames from './JamGames';
import JamFAQ from './JamFAQ';
import JamCTA from './JamCTA';
import JamCountdown from './JamCountdown';
import JamMarkdownSection from './JamMarkdownSection';
import JamVenueSection from './JamVenueSection';

interface JamSectionRendererProps {
    jam: JamEvent;
    /** Juegos de jam (con Jam_Org_UID / Jam_Edition) para la sección de juegos. */
    games?: JamGameData[];
    onGameClick?: (game: Game) => void;
}

const JamSectionRenderer = ({ jam, games, onGameClick }: JamSectionRendererProps) => {
    const jamGames = useMemo(() => resolveJamGames(jam, games ?? []), [jam, games]);
    const hasGames = jamGames.length > 0;

    // ─── Modern structured renderer (`sections_json` v1) ─────────────────────
    if (jam.sections && jam.sections.length > 0) {
        const activeSections: JamSectionBlock[] = jam.sections.filter(
            (section) => section.enabled !== false
        );

        // Si la jam declara su UID de sede y tiene juegos resueltos pero no incluye
        // segmento `games`, insertarlo automáticamente antes del primer `faq` (o al final).
        if (
            jam.jamUid &&
            hasGames &&
            !activeSections.some((section) => section.type === 'games')
        ) {
            const autoGames: JamSectionBlock = { id: 'auto-games', type: 'games', enabled: true };
            const faqIdx = activeSections.findIndex((section) => section.type === 'faq');
            if (faqIdx === -1) {
                activeSections.push(autoGames);
            } else {
                activeSections.splice(faqIdx, 0, autoGames);
            }
        }

        return (
            <div className="relative min-h-screen bg-vj-bg text-vj-text">
                {activeSections.map((section, index) => {
                    const key = `section-${section.type}-${section.id}-${index}`;
                    switch (section.type) {
                        case 'hero':
                            return <JamHero key={key} jam={jam} hasGames={hasGames} />;

                        case 'stats':
                            return <JamStatBar key={key} jam={jam} section={section} />;

                        case 'countdown': {
                            const targetDate = parseDate(section.targetDate) ?? jam.startDate;
                            return targetDate ? (
                                <section
                                    key={key}
                                    className="py-12 bg-vj-bg-deep flex justify-center border-y border-vj-border"
                                >
                                    <JamCountdown
                                        targetDate={targetDate}
                                        label={section.label || 'para el inicio'}
                                    />
                                </section>
                            ) : null;
                        }

                        case 'about':
                            return <JamAbout key={key} jam={jam} section={section} />;

                        case 'sponsors':
                            return <JamSponsors key={key} jam={jam} section={section} />;

                        case 'donation':
                            return <JamDonation key={key} jam={jam} section={section} />;

                        case 'prizes':
                            return <JamPrizes key={key} jam={jam} section={section} />;

                        case 'schedule':
                            return <JamSchedule key={key} jam={jam} section={section} />;

                        case 'games':
                            return hasGames ? (
                                <JamGames
                                    key={key}
                                    jam={jam}
                                    section={section}
                                    games={jamGames}
                                    onGameClick={onGameClick}
                                />
                            ) : null;

                        case 'venue':
                            return <JamVenueSection key={key} jam={jam} section={section} />;

                        case 'markdown':
                            return (
                                <JamMarkdownSection
                                    key={key}
                                    section={{
                                        id: section.id,
                                        type: 'markdown',
                                        title: section.title,
                                        subtitle: section.subtitle,
                                        badge: section.badge,
                                        theme: section.theme,
                                        content: section.contentMd,
                                    }}
                                    accentColor={jam.accentColor}
                                />
                            );

                        case 'embed':
                            return (
                                <JamMarkdownSection
                                    key={key}
                                    section={{
                                        id: section.id,
                                        type: 'embed',
                                        title: section.title,
                                        subtitle: section.subtitle,
                                        badge: section.badge,
                                        theme: section.theme,
                                        embedUrl: section.embedUrl,
                                    }}
                                    accentColor={jam.accentColor}
                                />
                            );

                        case 'faq':
                            return <JamFAQ key={key} jam={jam} section={section} />;

                        case 'cta':
                            return <JamCTA key={key} jam={jam} section={section} hasGames={hasGames} />;

                        default:
                            return null;
                    }
                })}
            </div>
        );
    }

    // ─── Legacy layout fallback (Markdown / tests sin `sections[]`) ─────────
    const layout =
        jam.layout && jam.layout.length > 0
            ? jam.layout
            : [
                  'hero',
                  'stats',
                  'about',
                  'sponsors',
                  jam.isCharity ? 'donation' : 'prizes',
                  'schedule',
                  ...Object.keys(jam.customSections || {}),
                  'faq',
                  'cta',
              ];

    return (
        <div className="relative min-h-screen bg-vj-bg text-vj-text">
            {layout.map((sectionName, index) => {
                switch (sectionName) {
                    case 'hero':
                        return <JamHero key={`section-hero-${index}`} jam={jam} hasGames={hasGames} />;

                    case 'stats':
                    case 'statbar':
                        return <JamStatBar key={`section-stats-${index}`} jam={jam} />;

                    case 'countdown':
                        return jam.startDate ? (
                            <section
                                key={`section-countdown-${index}`}
                                className="py-12 bg-vj-bg-deep flex justify-center border-y border-vj-border"
                            >
                                <JamCountdown targetDate={jam.startDate} label="para el inicio" />
                            </section>
                        ) : null;

                    case 'about':
                    case 'objectives':
                        return <JamAbout key={`section-about-${index}`} jam={jam} />;

                    case 'sponsors':
                        return jam.sponsors.length > 0 ? (
                            <JamSponsors key={`section-sponsors-${index}`} jam={jam} />
                        ) : null;

                    case 'donation':
                        return jam.isCharity || jam.donationUrl ? (
                            <JamDonation key={`section-donation-${index}`} jam={jam} />
                        ) : null;

                    case 'prizes':
                    case 'premios':
                        return jam.prizes && jam.prizes.length > 0 ? (
                            <JamPrizes key={`section-prizes-${index}`} jam={jam} />
                        ) : null;

                    case 'schedule':
                    case 'phases':
                    case 'timeline':
                        return <JamSchedule key={`section-schedule-${index}`} jam={jam} />;

                    case 'games':
                    case 'juegos':
                        return hasGames ? (
                            <JamGames
                                key={`section-games-${index}`}
                                jam={jam}
                                games={jamGames}
                                onGameClick={onGameClick}
                            />
                        ) : null;

                    case 'faq':
                    case 'faqs':
                        return <JamFAQ key={`section-faq-${index}`} jam={jam} />;

                    case 'cta':
                        return <JamCTA key={`section-cta-${index}`} jam={jam} hasGames={hasGames} />;

                    default: {
                        const customSection = jam.customSections?.[sectionName];
                        if (customSection) {
                            return (
                                <JamMarkdownSection
                                    key={`section-custom-${sectionName}-${index}`}
                                    section={customSection}
                                    accentColor={jam.accentColor}
                                />
                            );
                        }
                        return null;
                    }
                }
            })}
        </div>
    );
};

export default JamSectionRenderer;
