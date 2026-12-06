// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, fireEvent, cleanup, act } from '@testing-library/preact';
import type { Game } from '@/types';
import { GameOrigin, GameStatus } from '@/types';

const mockSendStreamReaction = vi.fn().mockResolvedValue(undefined);
const mockVoteStreamPoll = vi.fn().mockResolvedValue(undefined);
const mockSubmitStreamQuestion = vi.fn().mockResolvedValue(undefined);
const mockSendStreamChatMessage = vi.fn().mockResolvedValue(undefined);
const mockDeleteStreamChatMessage = vi.fn().mockResolvedValue(undefined);
const mockJoinStreamPresence = vi.fn().mockResolvedValue(undefined);
const mockLeaveStreamPresence = vi.fn().mockResolvedValue(undefined);
const mockUpsertStreamSession = vi.fn().mockResolvedValue(undefined);
const mockSetStreamHighlight = vi.fn().mockResolvedValue(undefined);

function makeFakeTable<T>(rows: T[]) {
    const insertListeners: Array<(ctx: unknown, row: T) => void> = [];
    return {
        iter: () => rows[Symbol.iterator](),
        onInsert: vi.fn((cb: (ctx: unknown, row: T) => void) => insertListeners.push(cb)),
        removeOnInsert: vi.fn(),
        onUpdate: vi.fn(),
        removeOnUpdate: vi.fn(),
        onDelete: vi.fn(),
        removeOnDelete: vi.fn(),
        __emitInsert: (row: T) => insertListeners.forEach((cb) => cb({}, row)),
    };
}

let activeMockConnection: any = null;

vi.mock('@/spacetimedb/connection', () => ({
    useSpacetimeDB: () => ({
        connection: activeMockConnection,
        identity: activeMockConnection ? 'user-viewer-1' : null,
        isConnected: Boolean(activeMockConnection),
        isAuthenticated: Boolean(activeMockConnection),
        isSiteConfigLoaded: true,
        siteConfigMap: { feature_streams_enabled: 'true' },
        myRoles: new Set<string>(['streamer']),
        myPermissions: new Set<string>(['streams_publish_channel', 'streams_highlight_session']),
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
        imageUrl: 'https://example.com/false-oath-cover.jpg',
        description: 'Juego venezolano de prueba.',
        origin: GameOrigin.FROM_HOME,
    },
];

function createPopulatedMockConnection() {
    const reactionEventTable = makeFakeTable<any>([]);
    const nowMicros = BigInt(Date.now()) * 1000n;

    const sessions = [
        {
            id: 1n,
            channelId: 10n,
            ownerId: { toHexString: () => 'owner-esports' },
            slug: 'copa-venezuela-esports-final',
            title: 'Copa Venezuela Esports — Gran Final',
            description: 'Gran final del torneo nacional.',
            platform: 'twitch',
            streamUrl: 'https://www.twitch.tv/venezuelajuega',
            category: 'esports',
            status: 'live',
            isHighlighted: true,
            highlightPriority: 100,
            highlightBadge: 'Torneo Oficial',
            tagsJson: JSON.stringify(['Esports', 'Final']),
            gameSlug: '',
            gameTitle: '',
            jamSlug: '',
            tournamentJson: JSON.stringify({
                name: 'Copa Venezuela Esports — Gran Final',
                gameTitle: 'Valorant VE',
                stage: 'Gran Final',
                organizer: 'Liga VE',
                matchLabel: 'Ávila Five vs Zulianos GG',
            }),
            viewerCount: 420,
            scheduledStartAtMs: 0n,
            startedAtMs: BigInt(Date.now()),
            createdAt: nowMicros,
            updatedAt: nowMicros,
        },
        {
            id: 2n,
            channelId: 11n,
            ownerId: { toHexString: () => 'owner-indie' },
            slug: 'showcase-demos-venezolanos',
            title: 'Showcase en Vivo: Jugando demos venezolanos',
            description: 'Probando juegos hechos en Venezuela.',
            platform: 'youtube',
            streamUrl: 'https://www.youtube.com/live/jfKfPfyJRdk',
            category: 'venezuelan-games',
            status: 'live',
            isHighlighted: true,
            highlightPriority: 90,
            highlightBadge: 'Showcase VE',
            tagsJson: JSON.stringify(['Indie VE']),
            gameSlug: 'false-oath',
            gameTitle: 'False Oath',
            jamSlug: '',
            tournamentJson: '',
            viewerCount: 185,
            scheduledStartAtMs: 0n,
            startedAtMs: BigInt(Date.now()),
            createdAt: nowMicros,
            updatedAt: nowMicros,
        },
        {
            id: 3n,
            channelId: 12n,
            ownerId: { toHexString: () => 'owner-kick' },
            slug: 'maraton-indie-kick',
            title: 'Maratón Indie Venezolano + Charla con Devs',
            description: 'Charla y gameplays en Kick.',
            platform: 'kick',
            streamUrl: 'https://kick.com/caracasarcade',
            category: 'gamedev',
            status: 'live',
            isHighlighted: false,
            highlightPriority: 60,
            highlightBadge: '',
            tagsJson: JSON.stringify(['Kick', 'GameDev']),
            gameSlug: 'false-oath',
            gameTitle: 'False Oath',
            jamSlug: '',
            tournamentJson: '',
            viewerCount: 95,
            scheduledStartAtMs: 0n,
            startedAtMs: BigInt(Date.now()),
            createdAt: nowMicros,
            updatedAt: nowMicros,
        },
    ];

    const polls = [
        {
            id: 50n,
            streamId: 1n,
            creatorId: { toHexString: () => 'owner-esports' },
            question: '¿Quién gana el mapa decisivo?',
            optionsJson: JSON.stringify([
                { id: 'opt-1', label: 'Ávila Five (2-1)', votes: 100 },
                { id: 'opt-2', label: 'Zulianos GG (2-1)', votes: 53 },
            ]),
            isActive: true,
            createdAt: nowMicros,
            updatedAt: nowMicros,
        },
    ];

    const reactionStats = [
        {
            streamId: 1n,
            countsJson: JSON.stringify({ fire: 142 }),
            totalReactions: 142n,
            updatedAt: nowMicros,
        },
    ];

    const costreamRooms = [
        {
            id: 70n,
            slug: 'costream-indie-ve',
            hostOwnerId: { toHexString: () => 'owner-indie' },
            title: 'Co-Stream Indie VE: YouTube + Kick',
            description: 'Sala oficial con consentimiento mutuo.',
            gameSlug: 'false-oath',
            gameTitle: 'False Oath',
            status: 'active',
            maxMembers: 2,
            createdAt: nowMicros,
            updatedAt: nowMicros,
        },
    ];

    const costreamMembers = [
        {
            memberKey: '70:owner-indie',
            roomId: 70n,
            streamSessionId: 2n,
            ownerId: { toHexString: () => 'owner-indie' },
            inviteStatus: 'accepted',
            slotOrder: 0,
            updatedAt: nowMicros,
        },
        {
            memberKey: '70:owner-kick',
            roomId: 70n,
            streamSessionId: 3n,
            ownerId: { toHexString: () => 'owner-kick' },
            inviteStatus: 'accepted',
            slotOrder: 1,
            updatedAt: nowMicros,
        },
    ];

    const chatMessages = [
        {
            id: 100n,
            roomKey: 'stream:1',
            senderId: { toHexString: () => 'viewer-alpha' },
            senderName: 'JugadorVE',
            body: '¡Qué buen torneo! 🇻🇪 :vj:',
            createdAt: nowMicros,
        },
    ];

    return {
        identity: { toHexString: () => 'user-viewer-1' },
        subscriptionBuilder: () => {
            let onAppliedCb: (() => void) | undefined;
            const builder = {
                onApplied: (cb: () => void) => {
                    onAppliedCb = cb;
                    return builder;
                },
                onError: () => builder,
                subscribe: () => {
                    onAppliedCb?.();
                    return { isEnded: () => false, unsubscribe: vi.fn() };
                },
            };
            return builder;
        },
        db: {
            streamSession: makeFakeTable(sessions),
            streamerChannel: makeFakeTable([]),
            userPublicProfile: makeFakeTable([
                {
                    id: { toHexString: () => 'owner-esports' },
                    handle: 'ligave',
                    displayName: 'Liga Esports VE',
                    avatarUrl: '',
                    roleLabel: 'Organizador Esports',
                },
                {
                    id: { toHexString: () => 'owner-indie' },
                    handle: 'indieve',
                    displayName: 'Indie VE',
                    avatarUrl: 'https://example.com/indieve-avatar.png',
                    roleLabel: 'Streamer',
                },
                {
                    id: { toHexString: () => 'owner-kick' },
                    handle: 'caracasarcade',
                    displayName: 'Caracas Arcade',
                    avatarUrl: '',
                    roleLabel: 'Streamer',
                },
            ]),
            streamCostreamRoom: makeFakeTable(costreamRooms),
            streamCostreamMember: makeFakeTable(costreamMembers),
            streamPoll: makeFakeTable(polls),
            streamPollVote: makeFakeTable([]),
            streamReactionStats: makeFakeTable(reactionStats),
            streamReactionEvent: reactionEventTable,
            streamQuestion: makeFakeTable([]),
            streamChatMessage: makeFakeTable(chatMessages),
            streamViewerPresence: makeFakeTable([
                { viewerId: { toHexString: () => 'v1' }, roomKey: 'stream:1', lastSeen: nowMicros },
                { viewerId: { toHexString: () => 'v2' }, roomKey: 'stream:1', lastSeen: nowMicros },
                { viewerId: { toHexString: () => 'v3' }, roomKey: 'stream:1', lastSeen: nowMicros },
                { viewerId: { toHexString: () => 'v4' }, roomKey: 'stream:1', lastSeen: nowMicros },
            ]),
        },
        reducers: {
            sendStreamReaction: mockSendStreamReaction,
            voteStreamPoll: mockVoteStreamPoll,
            submitStreamQuestion: mockSubmitStreamQuestion,
            sendStreamChatMessage: mockSendStreamChatMessage,
            deleteStreamChatMessage: mockDeleteStreamChatMessage,
            joinStreamPresence: mockJoinStreamPresence,
            leaveStreamPresence: mockLeaveStreamPresence,
            upsertStreamSession: mockUpsertStreamSession,
            setStreamHighlight: mockSetStreamHighlight,
        },
    };
}

describe('StreamsPage (SpacetimeDB-coupled)', () => {
    const originalMatchMedia = window.matchMedia;

    beforeEach(() => {
        vi.clearAllMocks();
        localStorage.clear();
        activeMockConnection = createPopulatedMockConnection();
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

    it('shows the hero slider with highlighted and most-visited streams until a stream is clicked', () => {
        const { getByTestId, getByRole, getByText, queryByTestId } = render(
            <StreamsPage games={MOCK_GAMES} />
        );

        // Before clicking any stream, the hero slider is shown instead of the player stage
        const slider = getByTestId('streams-hero-slider');
        expect(slider).toBeTruthy();
        expect(queryByTestId('stream-player-frame')).toBeNull();
        expect(getByText('Destacados y más vistos')).toBeTruthy();
        expect(getByTestId('hero-slider-site-viewers').textContent).toContain('4 visitas aquí');

        // Navigate slides
        fireEvent.click(getByRole('button', { name: 'Siguiente stream' }));
        expect(slider.textContent).toContain('Showcase en Vivo: Jugando demos venezolanos');

        // Go back to slide 1 and open the stream player
        fireEvent.click(getByRole('button', { name: 'Stream anterior' }));
        fireEvent.click(getByTestId('hero-slider-watch-btn'));

        expect(queryByTestId('streams-hero-slider')).toBeNull();
        expect(getByTestId('stream-player-frame')).toBeTruthy();

        // Return to the showcase slider
        fireEvent.click(getByTestId('back-to-streams-showcase-btn'));
        expect(getByTestId('streams-hero-slider')).toBeTruthy();
        expect(queryByTestId('stream-player-frame')).toBeNull();
    });

    it('renders SpacetimeDB streams with Esports HUD, highlighted rail, and no URL tester button when a stream is opened', () => {
        const { getByText, getAllByText, queryByRole } = render(
            <StreamsPage games={MOCK_GAMES} streamSlug="copa-venezuela-esports-final" />
        );

        expect(getAllByText('Copa Venezuela Esports — Gran Final').length).toBeGreaterThan(0);
        expect(getByText('Ávila Five vs Zulianos GG')).toBeTruthy();
        expect(getByText('Highlighted Streams')).toBeTruthy();
        expect(queryByRole('button', { name: /Probar URL de stream/i })).toBeNull();
    });

    it('renders a clean empty state when no SpacetimeDB streams are active', () => {
        activeMockConnection = null;
        const { getByText } = render(<StreamsPage games={MOCK_GAMES} />);

        expect(getByText('Aún no hay transmisiones activas en este momento')).toBeTruthy();
    });

    it('filters backend streams by platform and category', () => {
        const { getByRole, getAllByText, getByText } = render(<StreamsPage games={MOCK_GAMES} />);

        fireEvent.click(getByRole('button', { name: 'Kick' }));
        expect(getAllByText('Maratón Indie Venezolano + Charla con Devs').length).toBeGreaterThan(0);
        expect(getByText('1 transmisión')).toBeTruthy();

        fireEvent.click(getByRole('button', { name: 'Todas las plataformas' }));
        fireEvent.click(getByRole('button', { name: 'GameDev' }));
        expect(getAllByText('Maratón Indie Venezolano + Charla con Devs').length).toBeGreaterThan(0);
        expect(getByText('1 transmisión')).toBeTruthy();
    });

    it('delegates emoji reactions and poll votes to SpacetimeDB reducers and renders bubbles outside player frame', () => {
        const { getByRole, getByTestId } = render(
            <StreamsPage games={MOCK_GAMES} streamSlug="copa-venezuela-esports-final" />
        );

        const hypeBtn = getByRole('button', { name: /Reaccionar con Hype \(142\)/i });
        fireEvent.click(hypeBtn);
        expect(mockSendStreamReaction).toHaveBeenCalledWith({
            streamId: 1n,
            emojiKey: 'fire',
        });

        act(() => {
            activeMockConnection.db.streamReactionEvent.__emitInsert({
                streamId: 1n,
                emojiKey: 'fire',
            });
        });

        const externalLane = getByTestId('external-reactions-stage');
        const playerFrame = getByTestId('stream-player-frame');
        expect(externalLane.querySelectorAll('.vj-reaction-bubble').length).toBeGreaterThan(0);
        expect(playerFrame.querySelectorAll('.vj-reaction-bubble')).toHaveLength(0);

        // Test emoji picker inside live chat: switch emoji to GG and spam it
        fireEvent.click(getByRole('button', { name: 'Elegir emoji para reaccionar' }));
        fireEvent.click(getByRole('button', { name: 'Elegir GG' }));
        fireEvent.click(getByRole('button', { name: /Reaccionar con GG \(0\)/i }));
        expect(mockSendStreamReaction).toHaveBeenCalledWith({
            streamId: 1n,
            emojiKey: 'clap',
        });

        // Switch to Participación tab to verify independent viewer count (4) and vote on poll
        fireEvent.click(getByRole('tab', { name: 'Participación' }));
        expect(mockJoinStreamPresence).toHaveBeenCalledWith({ roomKey: 'stream:1' });
        const pollOption = getByRole('button', { name: /Ávila Five \(2-1\)/i });
        fireEvent.click(pollOption);
        expect(mockVoteStreamPoll).toHaveBeenCalledWith({
            pollId: 50n,
            optionId: 'opt-1',
        });
    });

    it('renders temporary SpacetimeDB chat with 15s rate limit, P&R, and embedded stream chat inside Chat y P&R tab', async () => {
        const { getByRole, getByLabelText, getByText, queryByRole } = render(
            <StreamsPage games={MOCK_GAMES} streamSlug="copa-venezuela-esports-final" />
        );

        expect(queryByRole('tab', { name: 'Chat nativo' })).toBeNull();
        expect(getByRole('tab', { name: 'Chat y P&R' })).toBeTruthy();
        expect(getByText(/¡Qué buen torneo! 🇻🇪/)).toBeTruthy();
        expect(getByText('15s')).toBeTruthy();

        // Custom shortcode `:vj:` renders safely as an inline <img>
        const customEmojiImg = document.querySelector('img[alt=":vj:"]');
        expect(customEmojiImg?.getAttribute('src')).toBe('/brand/venezuela-juega-white.png');

        // Open Discord-style chat emoji/sticker picker
        fireEvent.click(getByRole('button', { name: 'Abrir selector de emojis del chat' }));
        expect(document.querySelector('[data-testid="stream-chat-emoji-picker"]')).not.toBeNull();
        fireEvent.click(getByRole('tab', { name: 'Stickers' }));
        expect(getByText('Stickers de la comunidad próximamente')).toBeTruthy();
        fireEvent.click(getByRole('button', { name: 'Cerrar selector de emojis' }));

        const chatInput = getByLabelText('Mensaje de chat temporal') as HTMLInputElement;
        fireEvent.input(chatInput, { target: { value: '¡Vamos Venezuela!' } });
        await act(async () => {
            fireEvent.click(getByRole('button', { name: 'Enviar mensaje al chat' }));
        });

        expect(mockSendStreamChatMessage).toHaveBeenCalledWith({
            roomKey: 'stream:1',
            body: '¡Vamos Venezuela!',
        });

        // Switch to P&R sub-tab and submit a question
        fireEvent.click(getByRole('tab', { name: /^P&R/i }));
        const qaInput = getByLabelText('Escribir pregunta al streamer') as HTMLInputElement;
        fireEvent.input(qaInput, { target: { value: '¿Cuándo es la próxima copa?' } });
        await act(async () => {
            fireEvent.click(getByRole('button', { name: 'Enviar pregunta' }));
        });

        expect(mockSubmitStreamQuestion).toHaveBeenCalledWith({
            streamId: 1n,
            body: '¿Cuándo es la próxima copa?',
        });

        // Switch to embedded stream chat sub-tab
        fireEvent.click(getByRole('tab', { name: /Chat stream/i }));
        expect(getByText('Chat oficial de Twitch')).toBeTruthy();
    });

    it('activates a backend Co-Stream room (accepted members), swaps POVs, and routes chat to costream room', async () => {
        const { getByRole, getByTestId, getByLabelText, getAllByText, getByText, queryByTestId } = render(
            <StreamsPage games={MOCK_GAMES} streamSlug="copa-venezuela-esports-final" />
        );

        fireEvent.click(
            getByRole('button', { name: /Co-Stream Indie VE: YouTube \+ Kick/i })
        );

        const coStage = getByTestId('costream-stage');
        expect(coStage).toBeTruthy();
        expect(getAllByText('POV 1 · Principal').length).toBeGreaterThan(0);
        expect(getAllByText('POV 2 · Secundario').length).toBeGreaterThan(0);
        expect(getByText('Silenciado')).toBeTruthy();

        const chatInput = getByLabelText('Mensaje de chat temporal') as HTMLInputElement;
        fireEvent.input(chatInput, { target: { value: 'Hola sala co-stream' } });
        await act(async () => {
            fireEvent.click(getByRole('button', { name: 'Enviar mensaje al chat' }));
        });
        expect(mockSendStreamChatMessage).toHaveBeenCalledWith({
            roomKey: 'costream:70',
            body: 'Hola sala co-stream',
        });

        fireEvent.click(getByRole('button', { name: 'Intercambiar principal' }));
        expect(coStage.textContent).toContain('Maratón Indie Venezolano + Charla con Devs');

        fireEvent.click(getByRole('button', { name: 'Salir de Co-Stream' }));
        expect(queryByTestId('costream-stage')).toBeNull();
    });

    it('renders linked game cover, streamer avatar, and mounts/unmounts muted preview iframe on hover in StreamCard', () => {
        vi.useFakeTimers();
        try {
            const { getByTestId, queryByTestId } = render(<StreamsPage games={MOCK_GAMES} />);

            const cardMedia = getByTestId('stream-card-media-2');
            const coverImg = cardMedia.querySelector('img');
            expect(coverImg?.getAttribute('src')).toBe('https://example.com/false-oath-cover.jpg');

            const avatarBox = getByTestId('stream-card-avatar-2');
            const avatarImg = avatarBox.querySelector('img');
            expect(avatarImg?.getAttribute('src')).toBe('https://example.com/indieve-avatar.png');

            expect(queryByTestId('stream-card-preview-iframe-2')).toBeNull();

            fireEvent.mouseEnter(cardMedia);
            act(() => {
                vi.advanceTimersByTime(350);
            });

            const previewIframe = getByTestId('stream-card-preview-iframe-2');
            expect(previewIframe.getAttribute('src')).toContain('autoplay=1');
            expect(previewIframe.getAttribute('src')).toContain('mute=1');

            fireEvent.mouseLeave(cardMedia);
            expect(queryByTestId('stream-card-preview-iframe-2')).toBeNull();
        } finally {
            vi.useRealTimers();
        }
    });
});
