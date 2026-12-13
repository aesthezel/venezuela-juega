// @vitest-environment happy-dom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, fireEvent, cleanup } from '@testing-library/preact';
import { GameStatus, type Game } from '@/types';
import { HomeHero } from '@/features/home/components/HomeHero';
import Highlights from '@/features/catalog/components/Highlights';
import { HomeCommunityBanner } from '@/features/home/components/HomeCommunityBanner';
import StreamsHeroSlider from '@/features/streams/components/StreamsHeroSlider';
import ScreenshotLightbox from '@/features/game-detail/components/ScreenshotLightbox';
import { MobileNavDrawer } from '@/common/components/layout/header/MobileNavDrawer';
import type { StreamItem } from '@/features/streams/types';
import type { HomePromoBannersConfig } from '@/features/home/promoBannersConfig';

function simulateTouchSwipe(
    element: HTMLElement,
    startX: number,
    endX: number,
    startY = 100,
    endY = 100
) {
    const midX = startX + (endX - startX) * 0.5;
    const midY = startY + (endY - startY) * 0.5;

    fireEvent.touchStart(element, {
        touches: [{ clientX: startX, clientY: startY }],
        changedTouches: [{ clientX: startX, clientY: startY }],
    });
    fireEvent.touchMove(element, {
        touches: [{ clientX: midX, clientY: midY }],
        changedTouches: [{ clientX: midX, clientY: midY }],
    });
    fireEvent.touchMove(element, {
        touches: [{ clientX: endX, clientY: endY }],
        changedTouches: [{ clientX: endX, clientY: endY }],
    });
    fireEvent.touchEnd(element, {
        touches: [],
        changedTouches: [{ clientX: endX, clientY: endY }],
    });
}

function makeGame(id: number, title: string, highlighted = true): Game {
    return {
        id: String(id),
        uid: `uid-${id}`,
        slug: `game-${id}`,
        title,
        developers: [`Estudio ${id}`],
        genres: ['Acción'],
        platforms: ['PC'],
        status: GameStatus.RELEASED,
        releaseDate: '2025-01-01',
        description: `Descripción de ${title}`,
        imageUrl: `https://example.com/cover-${id}.jpg`,
        isHighlighted: highlighted,
    } as Game;
}

describe('Touch swipe gestures across sliders, carousels, lightbox, and drawer', () => {
    afterEach(() => {
        cleanup();
    });

    it('HomeHero: swipes left and right cleanly without triggering accidental card navigation, and ignores vertical scroll', () => {
        const games = [
            makeGame(1, 'Juego Uno'),
            makeGame(2, 'Juego Dos'),
            makeGame(3, 'Juego Tres'),
        ];
        const onGameClick = vi.fn();
        const onNavigate = vi.fn();

        const { getByTestId, getAllByRole } = render(
            <HomeHero
                games={games}
                jamGames={[]}
                activeJams={[]}
                catalogEnabled
                gameDetailEnabled
                jamsEnabled
                calendarEnabled
                blogEnabled
                docsEnabled
                streamsEnabled
                chartsEnabled
                addGameEnabled
                onGameClick={onGameClick}
                onNavigate={onNavigate}
            />
        );

        const slider = getByTestId('hero-stacked-slider');
        const getSelectedIndex = () =>
            getAllByRole('tab').findIndex((tab) => tab.getAttribute('aria-selected') === 'true');

        expect(getSelectedIndex()).toBe(0);

        // Swipe left -> next slide
        simulateTouchSwipe(slider, 260, 140);
        expect(getSelectedIndex()).toBe(1);

        // Synthetic click right after swipe on active card should be suppressed
        const activeCard = slider.querySelector('button[aria-current="true"]') as HTMLElement;
        fireEvent.click(activeCard);
        expect(onNavigate).not.toHaveBeenCalled();
        expect(onGameClick).not.toHaveBeenCalled();

        // Swipe right -> previous slide
        simulateTouchSwipe(slider, 120, 250);
        expect(getSelectedIndex()).toBe(0);

        // Vertical scroll gesture should NOT change slide
        simulateTouchSwipe(slider, 150, 140, 100, 260);
        expect(getSelectedIndex()).toBe(0);
    });

    it('Highlights: swipes left and right between highlighted games', () => {
        const games = [
            makeGame(1, 'Destacado Alpha'),
            makeGame(2, 'Destacado Beta'),
        ];
        const onGameClick = vi.fn();

        const { getByTestId, getByLabelText } = render(
            <Highlights games={games} onGameClick={onGameClick} />
        );

        const carousel = getByTestId('highlights-slider');
        expect(getByLabelText('Ir al juego 1').getAttribute('aria-current')).toBe('true');

        simulateTouchSwipe(carousel, 240, 120);
        expect(getByLabelText('Ir al juego 2').getAttribute('aria-current')).toBe('true');

        simulateTouchSwipe(carousel, 100, 230);
        expect(getByLabelText('Ir al juego 1').getAttribute('aria-current')).toBe('true');
    });

    it('HomeCommunityBanner: swipes left and right between community banners', () => {
        const configOverride: HomePromoBannersConfig = {
            enabled: true,
            autoRotateMs: 10000,
            layoutMode: 'carousel',
            banners: [
                {
                    id: 'b1',
                    eyebrow: 'COMUNIDAD',
                    title: 'Únete a Discord',
                    description: 'Conversa con devs.',
                    ctaLabel: 'Entrar',
                    ctaUrl: 'https://discord.gg/test',
                    external: true,
                    icon: 'discord',
                    accentColor: '#5865F2',
                    enabled: true,
                    order: 1,
                },
                {
                    id: 'b2',
                    eyebrow: 'COMUNIDAD',
                    title: 'Síguenos en Instagram',
                    description: 'Noticias diarias.',
                    ctaLabel: 'Seguir',
                    ctaUrl: 'https://instagram.com/test',
                    external: true,
                    icon: 'instagram',
                    accentColor: '#E1306C',
                    enabled: true,
                    order: 2,
                },
            ],
        };

        const { getByTestId, queryByText } = render(
            <HomeCommunityBanner onNavigate={vi.fn()} configOverride={configOverride} />
        );

        const bannerSection = getByTestId('home-community-banner');
        expect(queryByText('Únete a Discord')).toBeTruthy();

        simulateTouchSwipe(bannerSection, 260, 140);
        expect(queryByText('Síguenos en Instagram')).toBeTruthy();

        simulateTouchSwipe(bannerSection, 120, 260);
        expect(queryByText('Únete a Discord')).toBeTruthy();
    });

    it('StreamsHeroSlider: swipes left and right between featured streams', () => {
        const slides: StreamItem[] = [
            {
                id: 's1',
                title: 'Stream Uno en Vivo',
                platform: 'twitch',
                channelUrl: 'https://twitch.tv/uno',
                status: 'live',
                category: 'gameplay',
                streamer: { displayName: 'Streamer Uno', handle: 'uno', isVerified: true },
            },
            {
                id: 's2',
                title: 'Stream Dos Devlog',
                platform: 'youtube',
                channelUrl: 'https://youtube.com/@dos',
                status: 'live',
                category: 'gamedev',
                streamer: { displayName: 'Streamer Dos', handle: 'dos', isVerified: false },
            },
        ];

        const { getByTestId, queryByRole } = render(
            <StreamsHeroSlider
                slides={slides}
                gamesBySlug={new Map()}
                onSelectStream={vi.fn()}
            />
        );

        const slider = getByTestId('streams-hero-slider');
        expect(queryByRole('heading', { name: 'Stream Uno en Vivo' })).toBeTruthy();

        simulateTouchSwipe(slider, 260, 120);
        expect(queryByRole('heading', { name: 'Stream Dos Devlog' })).toBeTruthy();

        simulateTouchSwipe(slider, 120, 260);
        expect(queryByRole('heading', { name: 'Stream Uno en Vivo' })).toBeTruthy();
    });

    it('ScreenshotLightbox: swipes left and right between screenshots', () => {
        const screenshots = [
            'https://example.com/shot-1.jpg',
            'https://example.com/shot-2.jpg',
            'https://example.com/shot-3.jpg',
        ];

        const { getByAltText } = render(
            <ScreenshotLightbox
                isOpen
                onClose={vi.fn()}
                screenshots={screenshots}
                initialIndex={0}
            />
        );

        expect(getByAltText('Screenshot ampliada 1')).toBeTruthy();
        const modalBox = document.querySelector('.modal-box') as HTMLElement;

        simulateTouchSwipe(modalBox, 280, 120);
        expect(getByAltText('Screenshot ampliada 2')).toBeTruthy();

        simulateTouchSwipe(modalBox, 100, 260);
        expect(getByAltText('Screenshot ampliada 1')).toBeTruthy();
    });

    it('MobileNavDrawer: swiping right closes the drawer', () => {
        const onClose = vi.fn();
        const enabledState = { status: 'enabled' as const };

        render(
            <MobileNavDrawer
                isOpen
                logoUrl="/logo.png"
                currentPath="/"
                games={[]}
                activeJamCount={0}
                catalogState={enabledState}
                jamsState={enabledState}
                calendarState={enabledState}
                communityItems={[]}
                chartsState={enabledState}
                aboutState={enabledState}
                addGameState={enabledState}
                onClose={onClose}
                onNavigate={vi.fn()}
                onSelectCatalogFilter={vi.fn()}
            />
        );

        const drawer = document.getElementById('mobile-navigation') as HTMLElement;
        simulateTouchSwipe(drawer, 100, 240);
        expect(onClose).toHaveBeenCalledTimes(1);
    });
});
