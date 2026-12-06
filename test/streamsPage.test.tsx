// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, fireEvent, cleanup } from '@testing-library/preact';
import type { Game } from '@/types';
import { GameOrigin, GameStatus } from '@/types';

vi.mock('@/spacetimedb/connection', () => ({
    useSpacetimeDB: () => ({
        connection: null,
        identity: null,
        isConnected: false,
        isSiteConfigLoaded: true,
        siteConfigMap: {},
        myRoles: new Set<string>(),
        myPermissions: new Set<string>(),
        authUser: null,
        visitorPreviewMode: false,
        setVisitorPreviewMode: vi.fn(),
    }),
}));

vi.mock('@/common/hooks/FireflyContext', () => ({
    useFireflyOverlay: () => ({ otherFireflies: [{ playerId: 'a' }, { playerId: 'b' }] }),
    useFireflyPresence: () => 0,
}));

import StreamsPage from '@/pages/StreamsPage';

const MOCK_GAMES: Game[] = [
    {
        id: 1,
        slug: 'false-oath',
        title: 'False Oath',
        platform: ['Windows'],
        genre: ['Survivor'],
        developers: ['Daniel Almenara'],
        publishers: ['Good Goblin'],
        releaseDate: '3/31/2027',
        status: GameStatus.IN_DEVELOPMENT,
        stores: [],
        imageUrl: '',
        description: 'Juego venezolano de prueba.',
        origin: GameOrigin.FROM_HOME,
    },
];

describe('StreamsPage', () => {
    const originalMatchMedia = window.matchMedia;

    beforeEach(() => {
        vi.clearAllMocks();
        localStorage.clear();
        window.scrollTo = vi.fn();
        window.matchMedia = vi.fn().mockImplementation((query: string) => ({
            matches: query.includes('min-width: 1024px'),
            media: query,
            onchange: null,
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
            addListener: vi.fn(),
            removeListener: vi.fn(),
            dispatchEvent: vi.fn(),
        }));
        if ((window as any).happyDOM?.settings) {
            (window as any).happyDOM.settings.disableIframePageLoading = true;
        }
    });

    afterEach(() => {
        window.matchMedia = originalMatchMedia;
        cleanup();
    });

    it('renders the highlighted stage with Esports HUD, watch-party count, and highlighted switcher rail', () => {
        const { getByText, getAllByText } = render(<StreamsPage games={MOCK_GAMES} />);

        expect(getAllByText('Copa Venezuela Esports — Gran Final').length).toBeGreaterThan(0);
        expect(getByText('Ávila Five vs Zulianos GG')).toBeTruthy();
        expect(getByText('3')).toBeTruthy(); // 2 otherFireflies + current user
        expect(getByText('Highlighted Streams')).toBeTruthy();
    });

    it('switches the active stage stream when clicking another highlighted stream in the rail', () => {
        const { getByRole, getAllByText } = render(<StreamsPage games={MOCK_GAMES} />);

        const showcaseBtn = getByRole('button', {
            name: /Showcase en Vivo: Jugando demos venezolanos/i,
        });
        fireEvent.click(showcaseBtn);

        expect(getAllByText('False Oath').length).toBeGreaterThan(0);
        expect(getAllByText('¿Qué probamos después de False Oath?').length).toBeGreaterThan(0);
    });

    it('filters the directory by platform and category', () => {
        const { getByRole, queryByText, getAllByText } = render(<StreamsPage games={MOCK_GAMES} />);

        fireEvent.click(getByRole('button', { name: 'Kick' }));
        expect(getAllByText('Maratón Indie Venezolano + Charla con Devs').length).toBeGreaterThan(0);
        expect(queryByText('Devlog en vivo: Combate y pixel art en Godot 4')).toBeNull();

        fireEvent.click(getByRole('button', { name: 'Todas las plataformas' }));
        fireEvent.click(getByRole('button', { name: 'GameDev' }));
        expect(getAllByText('Devlog en vivo: Combate y pixel art en Godot 4').length).toBeGreaterThan(0);
    });

    it('validates and mounts a real Twitch iframe from StreamUrlTester', () => {
        const { getByRole, getByLabelText, getByText, container } = render(
            <StreamsPage games={MOCK_GAMES} />
        );

        fireEvent.click(getByRole('button', { name: /Probar URL de stream/i }));
        const input = getByLabelText('URL del stream o canal') as HTMLInputElement;
        fireEvent.input(input, { target: { value: 'https://www.twitch.tv/venezuelajuega' } });

        expect(getByText('Listo para embed iframe')).toBeTruthy();

        fireEvent.click(getByRole('button', { name: 'Reproducir ahora' }));

        const iframe = container.querySelector('iframe');
        expect(iframe).not.toBeNull();
        expect(iframe?.getAttribute('src')).toContain(
            'https://player.twitch.tv/?channel=venezuelajuega'
        );
    });

    it('renders emoji reactions strictly outside the player frame to comply with Twitch and YouTube rules', () => {
        const { getByRole, getByTestId, getByText } = render(<StreamsPage games={MOCK_GAMES} />);

        const hypeBtn = getByRole('button', { name: /Reaccionar con Hype \(142\)/i });
        fireEvent.click(hypeBtn);
        expect(getByRole('button', { name: /Reaccionar con Hype \(143\)/i })).toBeTruthy();

        const externalLane = getByTestId('external-reactions-stage');
        const playerFrame = getByTestId('stream-player-frame');
        expect(externalLane.querySelectorAll('.vj-reaction-bubble').length).toBeGreaterThan(0);
        expect(playerFrame.querySelectorAll('.vj-reaction-bubble')).toHaveLength(0);

        const pollOption = getByRole('button', { name: /Ávila Five \(2-1\)/i });
        fireEvent.click(pollOption);
        expect(getByText('154 votos')).toBeTruthy();
    });

    it('activates Co-Stream mode from a preset, swaps primary/secondary POVs, and exits cleanly', () => {
        const { getByRole, getByTestId, getAllByText, getByText, queryByTestId } = render(
            <StreamsPage games={MOCK_GAMES} />
        );

        fireEvent.click(
            getByRole('button', { name: /Co-Stream Indie VE: YouTube \+ Kick/i })
        );

        const coStage = getByTestId('costream-stage');
        expect(coStage).toBeTruthy();
        expect(getAllByText('POV 1 · Principal').length).toBeGreaterThan(0);
        expect(getAllByText('POV 2 · Secundario').length).toBeGreaterThan(0);
        expect(getByText('Silenciado')).toBeTruthy();

        // Swap primary & secondary POVs
        fireEvent.click(getByRole('button', { name: 'Intercambiar principal' }));
        const slotsAfterSwap = coStage.querySelectorAll('[data-testid="stream-player-frame"]');
        expect(slotsAfterSwap).toHaveLength(2);
        expect(coStage.textContent).toContain('Maratón Indie Venezolano + Charla con Devs');

        // Exit Co-Stream
        fireEvent.click(getByRole('button', { name: 'Salir de Co-Stream' }));
        expect(queryByTestId('costream-stage')).toBeNull();
    });

    it('adds a real Kick URL as secondary Co-Stream with muted=true from StreamUrlTester', () => {
        const { getByRole, getByLabelText, container } = render(
            <StreamsPage games={MOCK_GAMES} />
        );

        fireEvent.click(getByRole('button', { name: /Probar URL de stream/i }));
        const input = getByLabelText('URL del stream o canal') as HTMLInputElement;
        fireEvent.input(input, { target: { value: 'https://kick.com/caracasarcade' } });

        fireEvent.click(getByRole('button', { name: 'Añadir como Co-Stream' }));

        const iframes = container.querySelectorAll('iframe');
        expect(iframes).toHaveLength(1); // primary is demo stub facade, secondary real URL mounts muted
        expect(iframes[0].getAttribute('src')).toBe(
            'https://player.kick.com/caracasarcade?autoplay=true&muted=true'
        );
    });

    it('unmounts inactive iframe on mobile Co-Stream POV tab switches instead of hiding it', () => {
        window.matchMedia = vi.fn().mockImplementation((query: string) => ({
            matches: false,
            media: query,
            onchange: null,
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
            addListener: vi.fn(),
            removeListener: vi.fn(),
            dispatchEvent: vi.fn(),
        }));

        const { getByRole, container } = render(
            <StreamsPage
                games={MOCK_GAMES}
                url="/streams?url=https%3A%2F%2Fwww.twitch.tv%2Fvenezuelajuega&coUrl=https%3A%2F%2Fkick.com%2Fcaracasarcade"
            />
        );

        // Mobile starts on POV 1: only Twitch iframe mounted
        let iframes = container.querySelectorAll('iframe');
        expect(iframes).toHaveLength(1);
        expect(iframes[0].getAttribute('src')).toContain('https://player.twitch.tv/?channel=venezuelajuega');

        // Switch to POV 2: Twitch iframe unmounts, only Kick muted iframe mounted
        fireEvent.click(getByRole('tab', { name: /POV 2/i }));
        iframes = container.querySelectorAll('iframe');
        expect(iframes).toHaveLength(1);
        expect(iframes[0].getAttribute('src')).toBe(
            'https://player.kick.com/caracasarcade?autoplay=true&muted=true'
        );
    });
});
