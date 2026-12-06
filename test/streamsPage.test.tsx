// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, fireEvent, cleanup, act } from '@testing-library/preact';
import type { Game } from '@/types';
import { GameOrigin, GameStatus } from '@/types';

const mockSendStreamReaction = vi.fn().mockResolvedValue(undefined);
const mockVoteStreamPoll = vi.fn().mockResolvedValue(undefined);
const mockSubmitStreamQuestion = vi.fn().mockResolvedValue(undefined);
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
        identity: activeMockConnection ? 'user-streamer-1' : null,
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
        imageUrl: '',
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

    return {
        identity: { toHexString: () => 'user-streamer-1' },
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
                    avatarUrl: '',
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
        },
        reducers: {
            sendStreamReaction: mockSendStreamReaction,
            voteStreamPoll: mockVoteStreamPoll,
            submitStreamQuestion: mockSubmitStreamQuestion,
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

    it('renders SpacetimeDB streams with Esports HUD, watch-party count, and highlighted rail', () => {
        const { getByText, getAllByText } = render(<StreamsPage games={MOCK_GAMES} />);

        expect(getAllByText('Copa Venezuela Esports — Gran Final').length).toBeGreaterThan(0);
        expect(getByText('Ávila Five vs Zulianos GG')).toBeTruthy();
        expect(getByText('3')).toBeTruthy(); // 2 otherFireflies + current user
        expect(getByText('Highlighted Streams')).toBeTruthy();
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
        const { getByRole, getByTestId } = render(<StreamsPage games={MOCK_GAMES} />);

        const hypeBtn = getByRole('button', { name: /Reaccionar con Hype \(142\)/i });
        fireEvent.click(hypeBtn);
        expect(mockSendStreamReaction).toHaveBeenCalledWith({
            streamId: 1n,
            emojiKey: 'fire',
        });

        // Simulate real-time event broadcast from SpacetimeDB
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

        const pollOption = getByRole('button', { name: /Ávila Five \(2-1\)/i });
        fireEvent.click(pollOption);
        expect(mockVoteStreamPoll).toHaveBeenCalledWith({
            pollId: 50n,
            optionId: 'opt-1',
        });
    });

    it('activates a backend Co-Stream room (accepted members), swaps POVs, and exits cleanly', () => {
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

        fireEvent.click(getByRole('button', { name: 'Intercambiar principal' }));
        expect(coStage.textContent).toContain('Maratón Indie Venezolano + Charla con Devs');

        fireEvent.click(getByRole('button', { name: 'Salir de Co-Stream' }));
        expect(queryByTestId('costream-stage')).toBeNull();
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
});
