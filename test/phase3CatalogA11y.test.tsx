// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, fireEvent, cleanup, waitFor } from '@testing-library/preact';
import { GameOrigin, GameStatus, type Game } from '@/types';

const mockToggleLike = vi.fn(() => Promise.resolve());
const mockUseSpacetimeDB = vi.fn();

if (typeof globalThis.ResizeObserver === 'undefined') {
    globalThis.ResizeObserver = class ResizeObserver {
        observe() {}
        unobserve() {}
        disconnect() {}
    } as unknown as typeof ResizeObserver;
}

if (typeof globalThis.IntersectionObserver === 'undefined') {
    globalThis.IntersectionObserver = class IntersectionObserver {
        observe() {}
        unobserve() {}
        disconnect() {}
    } as unknown as typeof IntersectionObserver;
}

if (typeof HTMLCanvasElement !== 'undefined') {
    HTMLCanvasElement.prototype.getContext = vi.fn(() => ({
        font: '',
        measureText: (text: string) => ({ width: text.length * 7 }),
    })) as unknown as typeof HTMLCanvasElement.prototype.getContext;
}

vi.mock('@/spacetimedb/connection', () => ({
    useSpacetimeDB: () => mockUseSpacetimeDB(),
}));

import GameCard from '@/features/catalog/components/GameCard';
import GameList from '@/features/catalog/components/GameList';
import JamGameCard from '@/features/jam/components/JamGameCard';
import Highlights from '@/features/catalog/components/Highlights';
import StatusBadge from '@/common/components/ui/StatusBadge';
import AlphaFilter from '@/features/catalog/components/AlphaFilter';
import AddGamePage from '@/pages/AddGamePage';
import ScreenshotLightbox from '@/features/game-detail/components/ScreenshotLightbox';

const makeGame = (overrides: Partial<Game> = {}): Game => ({
    id: 1,
    uid: 'uid-1',
    slug: 'juego-venezuela',
    title: 'Juego Venezuela',
    developers: ['Estudio Caracas'],
    publishers: ['Estudio Caracas'],
    genre: ['Aventura', 'Plataformas'],
    platform: ['Windows', 'Linux'],
    stores: [],
    releaseDate: '2025-05-01',
    status: GameStatus.RELEASED,
    engine: 'Godot',
    description: 'Una aventura interactiva creada en Venezuela.',
    imageUrl: 'https://example.com/cover.png',
    languages: ['Español'],
    links: [],
    origin: GameOrigin.FROM_HOME,
    ...overrides,
});

describe('Phase 3 Catalog, Cards, Detail & AddGame A11y safeguards', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        window.localStorage.clear();
        mockUseSpacetimeDB.mockReturnValue({
            connection: {
                reducers: {
                    toggleLike: mockToggleLike,
                    submitGameProposal: vi.fn(),
                },
            },
            isConnected: true,
            identity: { toHexString: () => 'id-123' },
            error: null,
            gameStatsMap: {
                'juego-venezuela': { totalHearts: 4, totalVisits: 20 },
            },
            myActivityMap: {
                'juego-venezuela': { hasLiked: false, isFavorite: false },
            },
            siteConfigMap: {},
            isSiteConfigLoaded: true,
        });
    });

    afterEach(() => {
        cleanup();
    });

    it('GameCard avoids nested interactive controls, triggers title onClick, and handles Like independently', () => {
        const onCardClick = vi.fn();
        const { container, getByRole } = render(
            <GameCard game={makeGame()} onClick={onCardClick} />
        );

        expect(container.querySelectorAll('button button, [role="link"] button')).toHaveLength(0);

        const titleBtn = getByRole('button', { name: 'Juego Venezuela' });
        const likeBtn = getByRole('button', { name: /Dar me gusta a Juego Venezuela/i });

        expect(likeBtn.getAttribute('aria-pressed')).toBe('false');

        fireEvent.click(likeBtn);
        expect(mockToggleLike).toHaveBeenCalledWith({ gameSlug: 'juego-venezuela' });
        expect(onCardClick).not.toHaveBeenCalled();

        fireEvent.click(titleBtn);
        expect(onCardClick).toHaveBeenCalledTimes(1);
    });

    it('GameList uses stretched-link button semantics without nested interactive controls', () => {
        const onCardClick = vi.fn();
        const { container, getByRole } = render(
            <GameList games={[makeGame({ isHighlighted: true })]} onGameClick={onCardClick} />
        );

        expect(container.querySelectorAll('button button, [role="link"] button, [role="link"]')).toHaveLength(0);

        const titleBtn = getByRole('button', { name: 'Juego Venezuela' });
        const likeBtn = getByRole('button', { name: /Dar me gusta a Juego Venezuela/i });

        fireEvent.click(likeBtn);
        expect(mockToggleLike).toHaveBeenCalledWith({ gameSlug: 'juego-venezuela' });
        expect(onCardClick).not.toHaveBeenCalled();

        fireEvent.click(titleBtn);
        expect(onCardClick).toHaveBeenCalledTimes(1);
    });

    it('JamGameCard is keyboard-operable via native <button> and uses accessible highlight contrast', () => {
        const onGameClick = vi.fn();
        const { container, getByRole, getByText } = render(
            <JamGameCard
                game={makeGame({ title: 'Jam Winner', isHighlighted: true })}
                onGameClick={onGameClick}
            />
        );

        const article = container.querySelector('article');
        expect(article?.getAttribute('onclick')).toBeNull();

        const titleBtn = getByRole('button', { name: 'Jam Winner' });
        fireEvent.click(titleBtn);
        expect(onGameClick).toHaveBeenCalledTimes(1);

        const highlightBadge = getByText('Destacado').closest('div');
        expect(highlightBadge?.className).toContain('bg-vj-yellow');
        expect(highlightBadge?.className).toContain('text-vj-ink');
        expect(highlightBadge?.className).not.toContain('bg-amber-500');
        expect(highlightBadge?.className).not.toContain('text-white');
    });

    it('Highlights renders Pause/Play toggle for WCAG 2.2.2 and keeps slide dots', () => {
        const games = [
            makeGame({ id: 1, slug: 'g-1', title: 'Juego 1', isHighlighted: true }),
            makeGame({ id: 2, slug: 'g-2', title: 'Juego 2', isHighlighted: true }),
        ];

        const { getByRole, getByLabelText } = render(
            <Highlights games={games} onGameClick={() => {}} />
        );

        expect(getByLabelText('Ir al juego 1')).toBeTruthy();
        expect(getByLabelText('Ir al juego 2')).toBeTruthy();

        const pauseBtn = getByRole('button', { name: 'Pausar destacados' });
        expect(pauseBtn.getAttribute('aria-pressed')).toBe('false');

        fireEvent.click(pauseBtn);
        const resumeBtn = getByRole('button', { name: 'Reanudar destacados' });
        expect(resumeBtn.getAttribute('aria-pressed')).toBe('true');
    });

    it('StatusBadge and AlphaFilter enforce >= 4.5:1 WCAG contrast and >= 12px typography', () => {
        const { container: unknownContainer } = render(
            <StatusBadge status={GameStatus.UNKNOWN} size="xs" variant="solid" />
        );
        const unknownBadge = unknownContainer.querySelector('span');
        expect(unknownBadge?.className).not.toContain('bg-[#18181b]');
        expect(unknownBadge?.className).not.toContain('text-[10px]');
        expect(unknownBadge?.className).toContain('text-xs');

        const { container: canceledContainer } = render(
            <StatusBadge status={GameStatus.CANCELED} size="xs" variant="solid" />
        );
        const canceledBadge = canceledContainer.querySelector('span');
        expect(canceledBadge?.className).toContain('bg-vj-red');
        expect(canceledBadge?.className).toContain('text-vj-ink');

        const { getByRole } = render(
            <AlphaFilter activeAlpha="A" onAlphaChange={() => {}} />
        );
        const activeAlphaBtn = getByRole('button', { name: /Filtrar juegos que empiezan por A/i });
        expect(activeAlphaBtn.className).toContain('bg-vj-yellow');
        expect(activeAlphaBtn.className).toContain('text-vj-ink');
        expect(activeAlphaBtn.className).not.toContain('text-white');
    });

    it('AddGamePage enforces h1 hierarchy, accessible remove labels, and inline validation alerts', () => {
        const { container, getByRole, getByLabelText } = render(
            <AddGamePage onAddNewGame={() => {}} onNavigateToCatalog={() => {}} />
        );

        const h1 = getByRole('heading', { level: 1, name: 'Añadir nuevo juego' });
        expect(h1).toBeTruthy();

        fireEvent.input(getByLabelText('Nombre de Tienda'), { target: { value: 'Itch' } });
        fireEvent.input(getByLabelText('URL de Tienda'), { target: { value: 'https://test.itch.io/game' } });
        fireEvent.click(getByRole('button', { name: 'Añadir tienda' }));

        expect(getByRole('button', { name: /Eliminar tienda Itch/i })).toBeTruthy();

        fireEvent.input(getByLabelText('Nombre del Enlace'), { target: { value: 'Web' } });
        fireEvent.input(getByLabelText('URL del Enlace'), { target: { value: 'https://venezuelajuega.com' } });
        fireEvent.click(getByRole('button', { name: 'Añadir enlace' }));

        expect(getByRole('button', { name: /Eliminar enlace Web/i })).toBeTruthy();

        const submitBtn = getByRole('button', { name: /Enviar para Moderación/i });
        fireEvent.click(submitBtn);

        const alert = getByRole('alert');
        expect(alert.textContent).toContain('Título');

        const titleInput = container.querySelector('input[name="title"]') as HTMLInputElement;
        const descInput = container.querySelector('textarea[name="description"]') as HTMLTextAreaElement;
        expect(titleInput.getAttribute('aria-invalid')).toBe('true');
        expect(descInput.getAttribute('aria-invalid')).toBe('true');
    });

    it('ScreenshotLightbox renders labeled dialog and focuses Close button on open', async () => {
        const { getByRole } = render(
            <ScreenshotLightbox
                isOpen={true}
                onClose={() => {}}
                screenshots={['https://example.com/1.png', 'https://example.com/2.png']}
                initialIndex={0}
            />
        );

        const dialog = getByRole('dialog', { name: 'Visor de capturas' });
        expect(dialog.getAttribute('aria-modal')).toBe('true');

        const closeBtn = getByRole('button', { name: 'Cerrar' });
        await waitFor(() => {
            expect(document.activeElement).toBe(closeBtn);
        });
    });
});
