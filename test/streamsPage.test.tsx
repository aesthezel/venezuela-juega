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
    beforeEach(() => {
        vi.clearAllMocks();
        localStorage.clear();
        window.scrollTo = vi.fn();
        if ((window as any).happyDOM?.settings) {
            (window as any).happyDOM.settings.disableIframePageLoading = true;
        }
    });

    afterEach(() => {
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

    it('increments emoji reaction counters and allows voting in live polls', () => {
        const { getByRole, getByText } = render(<StreamsPage games={MOCK_GAMES} />);

        const hypeBtn = getByRole('button', { name: /Reaccionar con Hype \(142\)/i });
        fireEvent.click(hypeBtn);
        expect(getByRole('button', { name: /Reaccionar con Hype \(143\)/i })).toBeTruthy();

        const pollOption = getByRole('button', { name: /Ávila Five \(2-1\)/i });
        fireEvent.click(pollOption);
        expect(getByText('154 votos')).toBeTruthy();
    });
});
