// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, fireEvent, cleanup, waitFor, screen } from '@testing-library/preact';
import type { LootClaimItem, LootDropSlotItem } from '@/features/loot';

const mockUseSpacetimeDB = vi.fn();
const mockUseGameLootDrop = vi.fn();
const mockWriteText = vi.fn();

vi.mock('@/spacetimedb/connection', () => ({
    useSpacetimeDB: () => mockUseSpacetimeDB(),
}));

vi.mock('@/spacetimedb/useSiteConfig', () => ({
    SITE_FEATURE_FLAGS: {
        LOOT_KEYS: 'feature_loot_keys_enabled',
    },
    useSiteConfig: () => ({
        isFeatureEnabled: () => true,
    }),
}));

vi.mock('@/features/loot/hooks/useGameLootDrop', () => ({
    useGameLootDrop: (slug: string, enabled: boolean) => mockUseGameLootDrop(slug, enabled),
}));

import { GameLootClaimBanner } from '@/features/loot/components/GameLootClaimBanner';
import { LootBoxModal } from '@/features/loot/components/LootBoxModal';
import { ProfileLootRewardsSection } from '@/features/loot/components/ProfileLootRewardsSection';

const SAMPLE_SLOT: LootDropSlotItem = {
    dropId: '42',
    dropIdBigInt: 42n,
    hostGameSlug: 'araya-demo',
    status: 'active',
    expiresAtMs: Date.now() + 3600_000,
    teaserLabel: 'Carcasa Dorada',
    clicksRequired: 3,
    updatedAtMs: Date.now(),
};

const SAMPLE_CLAIM: LootClaimItem = {
    id: '101',
    idBigInt: 101n,
    dropId: '42',
    hostGameSlug: 'araya-demo',
    hostGameTitle: 'Araya Demo',
    claimerId: '0x1234',
    claimerName: 'Jugador VE',
    prizeTitle: 'Hollow Knight',
    prizeImageUrl: 'https://example.com/hk.jpg',
    prizeLogoUrl: 'https://example.com/hk-logo.png',
    serialKey: 'STEAM-ABCD-9999',
    redeemPlatform: 'steam',
    redeemUrl: '',
    claimMessage: '¡Gracias por asistir a la charla!',
    cardColor: '#FFD02B',
    clicksRequired: 3,
    expiresAtMs: 0,
    claimedAtMs: Date.now(),
    openedAtMs: 0,
};

describe('Loot Keys & 3D Unboxing System', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockWriteText.mockResolvedValue(undefined);
        Object.defineProperty(navigator, 'clipboard', {
            value: { writeText: mockWriteText },
            configurable: true,
        });
    });

    afterEach(() => {
        cleanup();
    });

    it('hides GameLootClaimBanner for unauthenticated guests', () => {
        mockUseSpacetimeDB.mockReturnValue({ isAuthenticated: false });
        mockUseGameLootDrop.mockReturnValue({
            activeSlot: SAMPLE_SLOT,
            myClaimForGame: null,
            claiming: false,
            claimError: null,
            claimDrop: vi.fn(),
            markClaimOpened: vi.fn(),
        });

        const { container } = render(<GameLootClaimBanner gameSlug="araya-demo" />);
        expect(container.textContent).toBe('');
    });

    it('shows claim CTA for authenticated users, claims drop, and opens the lazy-loaded unboxing modal', async () => {
        const claimDrop = vi.fn().mockResolvedValue(SAMPLE_CLAIM);
        const markClaimOpened = vi.fn();

        mockUseSpacetimeDB.mockReturnValue({ isAuthenticated: true });
        mockUseGameLootDrop.mockReturnValue({
            activeSlot: SAMPLE_SLOT,
            myClaimForGame: null,
            claiming: false,
            claimError: null,
            claimDrop,
            markClaimOpened,
        });

        const { getByRole, getByText } = render(
            <GameLootClaimBanner gameSlug="araya-demo" />
        );

        expect(getByText(/Carcasa Dorada/i)).toBeTruthy();
        fireEvent.click(getByRole('button', { name: /Reclamar Juego Misterioso/i }));

        await waitFor(() => {
            expect(claimDrop).toHaveBeenCalledTimes(1);
        });

        const modalHitBtn = await waitFor(() =>
            screen.getByRole('button', { name: /Tocar carcasa \(0\/3\)/i })
        );
        const dialog = screen.getByRole('dialog');
        expect(dialog.parentElement).toBe(document.body);
        await waitFor(() => {
            expect(document.body.style.overflow).toBe('hidden');
        });
        expect(screen.queryByText(/Haz click en la carcasa para abrirla/i)).toBeNull();

        fireEvent.click(modalHitBtn);
        await waitFor(() => {
            expect(screen.getByRole('button', { name: /Tocar carcasa \(1\/3\)/i })).toBeTruthy();
        });
    });

    it('completes full 4-stage unboxing flow, copies KEY, calls onMarkOpened, and restores scroll lock on unmount', async () => {
        const onMarkOpened = vi.fn();
        const { unmount } = render(
            <LootBoxModal
                claim={SAMPLE_CLAIM}
                teaserLabel="Carcasa Dorada"
                initialStage="mystery"
                onClose={vi.fn()}
                onMarkOpened={onMarkOpened}
            />
        );

        expect(document.body.style.overflow).toBe('hidden');

        fireEvent.click(screen.getByRole('button', { name: /Tocar carcasa \(0\/3\)/i }));
        const hitBtn2 = await waitFor(() =>
            screen.getByRole('button', { name: /Tocar carcasa \(1\/3\)/i })
        );
        fireEvent.click(hitBtn2);
        const hitBtn3 = await waitFor(() =>
            screen.getByRole('button', { name: /Tocar carcasa \(2\/3\)/i })
        );
        fireEvent.click(hitBtn3);

        // Stage 2: Cover Revealed
        const openCaseBtn = await waitFor(() =>
            screen.getByRole('button', { name: /Abrir carcasa y ver disco/i })
        );
        expect(screen.getAllByText('Hollow Knight').length).toBeGreaterThanOrEqual(1);
        fireEvent.click(openCaseBtn);

        // Stage 3: Disc Ready
        const extractDiscBtn = await waitFor(() =>
            screen.getByRole('button', { name: /Extraer disco y revelar código/i })
        );
        fireEvent.click(extractDiscBtn);

        // Stage 4: Key Revealed & copied
        const keyNode = await waitFor(() => screen.getByTestId('loot-serial-key'));
        expect(keyNode.textContent).toBe('STEAM-ABCD-9999');
        expect(screen.getByText('¡Gracias por asistir a la charla!')).toBeTruthy();
        expect(onMarkOpened).toHaveBeenCalledWith(101n);

        fireEvent.click(screen.getByRole('button', { name: /Copiar código/i }));
        await waitFor(() => {
            expect(mockWriteText).toHaveBeenCalledWith('STEAM-ABCD-9999');
        });

        unmount();
        expect(document.body.style.overflow).toBe('');
    });

    it('renders race-condition claimError clearly inside GameLootClaimBanner', () => {
        mockUseSpacetimeDB.mockReturnValue({ isAuthenticated: true });
        mockUseGameLootDrop.mockReturnValue({
            activeSlot: SAMPLE_SLOT,
            myClaimForGame: null,
            claiming: false,
            claimError: '¡Ups! Esta caja misteriosa ya fue reclamada o expiró.',
            claimDrop: vi.fn(),
            markClaimOpened: vi.fn(),
        });

        const { getByRole } = render(<GameLootClaimBanner gameSlug="araya-demo" />);
        expect(getByRole('alert').textContent).toContain(
            '¡Ups! Esta caja misteriosa ya fue reclamada o expiró.'
        );
    });

    it('supports full replay from ProfileLootRewardsSection with masked/revealed serial key', async () => {
        const onMarkOpened = vi.fn();
        const { getByText, queryByText, getByRole } = render(
            <ProfileLootRewardsSection
                claims={[{ ...SAMPLE_CLAIM, openedAtMs: Date.now() }]}
                onMarkOpened={onMarkOpened}
            />
        );

        expect(queryByText('STEAM-ABCD-9999')).toBeNull();
        expect(getByText('••••-••••-9999')).toBeTruthy();

        fireEvent.click(getByRole('button', { name: 'Mostrar key' }));
        expect(getByText('STEAM-ABCD-9999')).toBeTruthy();

        fireEvent.click(getByRole('button', { name: /Copiar key de Hollow Knight/i }));
        await waitFor(() => {
            expect(mockWriteText).toHaveBeenCalledWith('STEAM-ABCD-9999');
        });

        fireEvent.click(getByRole('button', { name: /Abrir en 3D/i }));
        await waitFor(() => {
            expect(screen.getByRole('dialog')).toBeTruthy();
        });
    });

    it('replays 3D opening from key_revealed back to mystery stage in LootBoxModal', async () => {
        render(
            <LootBoxModal
                claim={{ ...SAMPLE_CLAIM, openedAtMs: Date.now() }}
                initialStage="key_revealed"
                onClose={vi.fn()}
            />
        );

        expect(screen.getByTestId('loot-serial-key').textContent).toBe('STEAM-ABCD-9999');
        fireEvent.click(screen.getByRole('button', { name: /Repetir apertura 3D/i }));

        await waitFor(() => {
            expect(screen.getByRole('button', { name: /Tocar carcasa \(0\/3\)/i })).toBeTruthy();
        });
    });

    it('shows the semi-transparent tapping hand hint after 3s of inactivity and hides it on input', async () => {
        vi.useFakeTimers();
        try {
            render(
                <LootBoxModal
                    claim={SAMPLE_CLAIM}
                    teaserLabel="Carcasa Dorada"
                    initialStage="mystery"
                    onClose={vi.fn()}
                />
            );

            expect(screen.queryByTestId('loot-idle-tap-hint')).toBeNull();

            await vi.advanceTimersByTimeAsync(2900);
            expect(screen.queryByTestId('loot-idle-tap-hint')).toBeNull();

            await vi.advanceTimersByTimeAsync(150);
            expect(screen.getByTestId('loot-idle-tap-hint')).toBeTruthy();

            fireEvent(window, new Event('pointerdown'));
            await vi.advanceTimersByTimeAsync(20);
            expect(screen.queryByTestId('loot-idle-tap-hint')).toBeNull();
        } finally {
            vi.useRealTimers();
        }
    });

    it('marks an unopened reward as opened when revealing or copying its key from ProfileLootRewardsSection', async () => {
        const onMarkOpened = vi.fn();
        const { getByRole } = render(
            <ProfileLootRewardsSection
                claims={[{ ...SAMPLE_CLAIM, openedAtMs: 0 }]}
                onMarkOpened={onMarkOpened}
            />
        );

        fireEvent.click(getByRole('button', { name: 'Mostrar key' }));
        expect(onMarkOpened).toHaveBeenCalledWith(101n);
    });

    it('hides GameLootClaimBanner when authenticated user lacks loot_claim_drops permission', () => {
        mockUseSpacetimeDB.mockReturnValue({
            isAuthenticated: true,
            myPermissions: new Set<string>(),
        });
        mockUseGameLootDrop.mockReturnValue({
            activeSlot: SAMPLE_SLOT,
            myClaimForGame: null,
            claiming: false,
            claimError: null,
            claimDrop: vi.fn(),
            markClaimOpened: vi.fn(),
        });

        const { container } = render(<GameLootClaimBanner gameSlug="araya-demo" />);
        expect(container.textContent).toBe('');
    });
});
