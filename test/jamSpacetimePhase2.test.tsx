// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, cleanup, act } from '@testing-library/preact';
import { GameStatus, type JamGame } from '@/types';

vi.mock('gsap', () => {
    const timeline = { from: () => timeline };
    return {
        gsap: {
            registerPlugin: vi.fn(),
            context: (fn: () => void) => {
                fn();
                return { revert: vi.fn() };
            },
            timeline: () => timeline,
            from: vi.fn(),
            fromTo: vi.fn(),
            to: vi.fn(),
            killTweensOf: vi.fn(),
        },
    };
});

vi.mock('gsap/ScrollTrigger', () => ({ ScrollTrigger: {} }));

const mockUseSpacetimeDB = vi.fn();
vi.mock('@/spacetimedb/connection', () => ({
    useSpacetimeDB: () => mockUseSpacetimeDB(),
}));

import {
    areJamListsEqual,
    mapSpacetimeJamRow,
    parseJamSectionsJson,
    resolveJamBySlugAndEdition,
    sortJamEvents,
} from '@/features/jam/jamMapper';
import {
    JAM_SUMMARIES_CACHE_KEY,
    JAM_SUMMARIES_CACHE_TTL_MS,
    getLatestLiveJamSummaries,
    readCachedJamSummaries,
    setLatestLiveJamSummaries,
    writeCachedJamSummaries,
} from '@/features/jam/jamSummariesCache';
import { useJamSummaries } from '@/features/jam/hooks/useJamSummaries';
import JamSectionRenderer from '@/features/jam/components/JamSectionRenderer';
import type { JamEvent } from '@/features/jam/types';

function makeTableMock(initialRows: Record<string, unknown>[]) {
    let rows = initialRows;
    const listeners = {
        insert: new Set<() => void>(),
        update: new Set<() => void>(),
        delete: new Set<() => void>(),
    };
    return {
        setRows(next: Record<string, unknown>[]) {
            rows = next;
            listeners.update.forEach((fn) => fn());
        },
        iter: () => rows[Symbol.iterator](),
        onInsert: (fn: () => void) => listeners.insert.add(fn),
        onUpdate: (fn: () => void) => listeners.update.add(fn),
        onDelete: (fn: () => void) => listeners.delete.add(fn),
        removeOnInsert: (fn: () => void) => listeners.insert.delete(fn),
        removeOnUpdate: (fn: () => void) => listeners.update.delete(fn),
        removeOnDelete: (fn: () => void) => listeners.delete.delete(fn),
    };
}

describe('Phase 2: Jam SpacetimeDB mapper, cache, renderer, and hook', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        window.localStorage.clear();
        setLatestLiveJamSummaries([]);
        mockUseSpacetimeDB.mockReturnValue({
            connection: null,
            isConnected: false,
        });
    });

    afterEach(() => {
        cleanup();
    });

    it('maps SpacetimeDB rows (camelCase and snake_case), parses all 14 section types, and sorts deterministically', () => {
        const all14Sections = [
            { id: 'hero', type: 'hero', enabled: true },
            { id: 'cd', type: 'countdown', enabled: true, label: 'Arranca en' },
            { id: 'st', type: 'stats', enabled: true, items: [{ label: 'Sedes', value: 6, suffix: '' }] },
            { id: 'ab', type: 'about', enabled: true, title: 'Sobre GGJ', items: [{ title: 'Tema', description: 'Crear' }] },
            { id: 'sp', type: 'sponsors', enabled: true, items: [{ name: 'Aliado', logo: 'https://example.com/a.png' }] },
            { id: 'pr', type: 'prizes', enabled: true, items: [{ category: 'Mención', emoji: '⭐' }] },
            { id: 'dn', type: 'donation', enabled: true, title: 'Apoyo Solidario', description: 'Ayuda local' },
            { id: 'sc', type: 'schedule', enabled: true, title: 'Agenda', items: [{ label: 'Apertura', startDate: '2027-01-29T18:00:00-04:00' }] },
            { id: 'gm', type: 'games', enabled: true, title: 'Entregas' },
            { id: 'vn', type: 'venue', enabled: true, venueName: 'UCAB' },
            { id: 'md', type: 'markdown', enabled: true, contentMd: 'Hola **mundo**' },
            { id: 'em', type: 'embed', enabled: true, embedUrl: 'https://www.google.com/maps?q=Caracas&output=embed' },
            { id: 'fq', type: 'faq', enabled: true, title: 'Dudas', items: [{ question: '¿Gratis?', answer: 'Sí' }] },
            { id: 'ct', type: 'cta', enabled: true, title: '¡Súmate!' },
            { id: 'bad', type: 'unknown_type', enabled: true },
        ];

        const parsedSections = parseJamSectionsJson(
            JSON.stringify({ version: 1, sections: all14Sections })
        );
        expect(parsedSections).toHaveLength(14);
        expect(parsedSections.some((s) => (s as { type: string }).type === 'unknown_type')).toBe(false);

        const mapped = mapSpacetimeJamRow({
            jam_id: 42n,
            slug_edition_key: 'ggj-caracas::2027',
            slug: 'ggj-caracas',
            edition: '2027',
            event_status: 'upcoming',
            is_featured: true,
            sort_priority: 5,
            name: 'GGJ Caracas 2027',
            short_name: 'GGJ Caracas',
            tagline: '48h presenciales',
            start_date_iso: '2027-01-29T18:00:00-04:00',
            end_date_iso: '2027-01-31T20:00:00-04:00',
            attendance_mode: 'hybrid',
            location_venue: 'UCAB Montalbán',
            location_city: 'Caracas',
            jam_org_uid: '5',
            stats_json: JSON.stringify({ participants: 120 }),
            sections_json: JSON.stringify({ version: 1, sections: all14Sections }),
            updated_at: 1_765_000_000_000_000n,
        });

        expect(mapped.id).toBe('42');
        expect(mapped.idBigInt).toBe(42n);
        expect(mapped.hasFullContent).toBe(true);
        expect(mapped.isFeatured).toBe(true);
        expect(mapped.sortPriority).toBe(5);
        expect(mapped.jamUid).toBe('5');
        expect(mapped.stats).toEqual({ participants: 120 });
        expect(mapped.objectives).toHaveLength(1);
        expect(mapped.sponsors).toHaveLength(1);
        expect(mapped.prizes).toHaveLength(1);
        expect(mapped.phases).toHaveLength(1);
        expect(mapped.faqs).toHaveLength(1);

        const sorted = sortJamEvents([
            { ...mapped, slug: 'ended-jam', edition: '2026', status: 'ended', sortPriority: 1 },
            { ...mapped, slug: 'open-jam', edition: '2027', status: 'open', isFeatured: false, sortPriority: 20 },
            { ...mapped, slug: 'open-featured', edition: '2027', status: 'open', isFeatured: true, sortPriority: 50 },
            { ...mapped, slug: 'active-jam', edition: '2027', status: 'active', isFeatured: false, sortPriority: 10 },
        ]);
        expect(sorted.map((j) => j.slug)).toEqual([
            'active-jam',
            'open-featured',
            'open-jam',
            'ended-jam',
        ]);

        const found = resolveJamBySlugAndEdition(sorted, 'OPEN-JAM', '2027');
        expect(found?.slug).toBe('open-jam');
    });

    it('persists and validates SWR jam summary cache by module version and TTL', () => {
        const sample: JamEvent = {
            slug: 'ggj-valencia',
            edition: '2027',
            name: 'GGJ Valencia 2027',
            status: 'upcoming',
            publicationStatus: 'published',
            startDate: new Date('2027-01-29T18:00:00Z'),
            endDate: new Date('2027-01-31T20:00:00Z'),
            submissionUrl: null,
            objectives: [],
            phases: [],
            faqs: [],
            sponsors: [],
        };

        const now = 1_765_000_000_000;
        writeCachedJamSummaries('venezuela-juega', [sample, { ...sample, slug: 'hidden-draft', status: 'draft' }], now);

        const hydrated = readCachedJamSummaries('venezuela-juega', now + 5_000);
        expect(hydrated).toHaveLength(1);
        expect(hydrated?.[0].slug).toBe('ggj-valencia');
        expect(hydrated?.[0].startDate).toBeInstanceOf(Date);
        expect(areJamListsEqual(hydrated!, [sample])).toBe(true);

        expect(readCachedJamSummaries('other-module', now + 5_000)).toBeNull();
        expect(readCachedJamSummaries('venezuela-juega', now + JAM_SUMMARIES_CACHE_TTL_MS + 1)).toBeNull();
        expect(window.localStorage.getItem(JAM_SUMMARIES_CACHE_KEY)).toBeTruthy();
    });

    it('renders structured sections[], neutral donation/CTA copy, JamVenueSection, auto-inserted games, and skips disabled blocks', () => {
        const jam: JamEvent = {
            slug: 'ggj-caracas',
            edition: '2027',
            name: 'Global Game Jam Caracas 2027',
            shortName: 'GGJ Caracas',
            status: 'upcoming',
            startDate: new Date('2027-01-29T18:00:00-04:00'),
            endDate: new Date('2027-01-31T20:00:00-04:00'),
            submissionUrl: 'https://itch.io/jam/ggj-ccs',
            jamUid: '5',
            attendanceMode: 'hybrid',
            locationVenue: 'Impact Hub Caracas',
            locationAddress: 'Los Palos Grandes',
            locationCity: 'Caracas',
            locationState: 'Miranda',
            locationCountry: 'VE',
            onlineUrl: 'https://discord.gg/ggjccs',
            objectives: [],
            phases: [],
            faqs: [],
            sponsors: [],
            sections: [
                { id: 'hidden-about', type: 'about', enabled: false, title: 'NO VISIBLE', items: [{ title: 'Oculto', description: 'Nope' }] },
                { id: 'about-1', type: 'about', enabled: true, title: 'Sobre la sede Caracas', subtitle: 'Edición 2027', items: [{ title: 'Innovación', description: 'Crea en 48h' }] },
                { id: 'schedule-1', type: 'schedule', enabled: true, title: 'Agenda Caracas', items: [{ label: 'Keynote', startDate: '2027-01-29T18:00:00-04:00' }] },
                { id: 'donation-1', type: 'donation', enabled: true, title: 'Fondo de becas', description: 'Apoya a estudiantes de la sede.' },
                { id: 'venue-1', type: 'venue', enabled: true, title: 'Dónde nos encontramos', mapUrl: 'https://maps.google.com/?q=Caracas', embedUrl: 'https://www.google.com/maps?q=Caracas&output=embed' },
                { id: 'faq-1', type: 'faq', enabled: true, title: 'Preguntas clave', items: [{ question: '¿Hay estacionamiento?', answer: 'Sí.' }] },
                { id: 'cta-1', type: 'cta', enabled: true },
            ],
        };

        const games: JamGame[] = [
            {
                id: 1,
                title: 'Prototipo Caracas',
                slug: 'prototipo-caracas',
                platform: ['PC'],
                genre: ['Action'],
                developers: ['Team CCS'],
                publishers: [],
                releaseDate: '2027-01-31',
                status: GameStatus.RELEASED,
                stores: [],
                links: [],
                engine: 'Godot',
                languages: ['Español'],
                imageUrl: '',
                imageHero: '',
                imageCover: '',
                description: '',
                Jam_Org_UID: '5',
                Jam_Edition: '2027',
            },
        ];

        const { container, queryByText, getByText, getByTitle } = render(
            <JamSectionRenderer jam={jam} games={games} />
        );

        // Disabled block is excluded
        expect(queryByText('NO VISIBLE')).toBeNull();

        // Custom section titles honored
        expect(getByText('Sobre la sede Caracas')).toBeTruthy();
        expect(getByText('Agenda Caracas')).toBeTruthy();
        expect(getByText('Preguntas clave')).toBeTruthy();

        // Neutralized donation & CTA (no hardcoded Juntos earthquake copy or image)
        expect(getByText('Fondo de becas')).toBeTruthy();
        expect(getByText('Apoya a estudiantes de la sede.')).toBeTruthy();
        expect(container.querySelector('img[src*="donation-image.jpg"]')).toBeNull();
        expect(queryByText(/terremoto/i)).toBeNull();
        expect(queryByText(/Tu donación puede cambiar una vida real/i)).toBeNull();
        expect(getByText('¿Listo para crear tu próximo videojuego?')).toBeTruthy();

        // JamVenueSection rendered with physical info, map link, Discord link, and HTTPS iframe
        expect(getByText('Dónde nos encontramos')).toBeTruthy();
        expect(getByText('Impact Hub Caracas')).toBeTruthy();
        expect(getByText('Abrir en Google Maps')).toBeTruthy();
        expect(getByText('Unirse al espacio virtual')).toBeTruthy();
        expect(getByTitle('Impact Hub Caracas').getAttribute('src')).toBe(
            'https://www.google.com/maps?q=Caracas&output=embed'
        );

        // Games auto-inserted before FAQ
        const html = container.innerHTML;
        expect(html.indexOf('Prototipo Caracas')).toBeGreaterThan(-1);
        expect(html.indexOf('Prototipo Caracas')).toBeLessThan(html.indexOf('Preguntas clave'));
    });

    it('reads live rows in useJamSummaries and preserves state across transient disconnects', async () => {
        const summariesMock = makeTableMock([
            {
                jamId: 1n,
                slugEditionKey: 'live-jam::2027',
                slug: 'live-jam',
                edition: '2027',
                eventStatus: 'open',
                name: 'Live Jam 2027',
                shortName: 'Live Jam',
                tagline: 'Desde SpacetimeDB',
                isFeatured: true,
                sortPriority: 1,
                updatedAt: 1_765_000_000_000_000n,
            },
        ]);

        const Probe = () => {
            const { activeJams, liveJams, isLive } = useJamSummaries();
            return (
                <div>
                    <span data-testid="is-live">{String(isLive)}</span>
                    <span data-testid="active-count">{String(activeJams.length)}</span>
                    <span data-testid="live-name">{liveJams[0]?.name ?? ''}</span>
                </div>
            );
        };

        mockUseSpacetimeDB.mockReturnValue({
            connection: { db: { publicJamEventSummaries: summariesMock } },
            isConnected: true,
        });

        const { getByTestId, rerender } = render(<Probe />);
        expect(getByTestId('is-live').textContent).toBe('true');
        expect(getByTestId('active-count').textContent).toBe('1');
        expect(getByTestId('live-name').textContent).toBe('Live Jam 2027');
        expect(getLatestLiveJamSummaries()[0]?.slug).toBe('live-jam');

        // Transient disconnect must keep last known rows (stale-while-reconnecting)
        await act(async () => {
            mockUseSpacetimeDB.mockReturnValue({
                connection: null,
                isConnected: false,
            });
            rerender(<Probe />);
        });
        expect(getByTestId('active-count').textContent).toBe('1');
        expect(getByTestId('live-name').textContent).toBe('Live Jam 2027');
    });
});
