// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/preact';
import { ToastProvider } from '@/common/components/ui/Toast';
import { Game, GameOrigin, GameStatus } from '@/types';
import {
    ClaimAuthorshipModal,
    DeveloperGameBar,
    DeveloperGameEditorForm,
    DeveloperProfilePanel,
    StudioProfileEditorModal,
    computeClientRecordDiff,
    mapGameToCatalogRecord,
    type DeveloperStudioItem,
} from '@/features/developer';

const mockUseSpacetimeDB = vi.fn();
const mockUseDeveloperWorkspace = vi.fn();

vi.mock('@/spacetimedb/connection', () => ({
    useSpacetimeDB: () => mockUseSpacetimeDB(),
}));

vi.mock('@/features/developer/hooks/useDeveloperWorkspace', () => ({
    useDeveloperWorkspace: () => mockUseDeveloperWorkspace(),
    inferGameSheetKind: () => 'main',
}));

const SAMPLE_GAME: Game = {
    id: 1,
    uid: 'vj_0123456789abcdef',
    slug: 'aventura-criolla',
    title: 'Aventura Criolla',
    platform: ['Windows'],
    genre: ['Action'],
    developers: ['Estudio VE'],
    publishers: ['Estudio VE'],
    releaseDate: '10/18/2026',
    status: GameStatus.IN_DEVELOPMENT,
    stores: [{ name: 'Steam', url: 'https://store.steampowered.com/app/12345/Aventura/' }],
    links: [],
    engine: 'Godot',
    languages: ['Español'],
    imageUrl: '',
    imageHero: '',
    imageCover: '',
    description: 'Descripción original del juego.',
    origin: GameOrigin.FROM_HOME,
};

const SAMPLE_STUDIO: DeveloperStudioItem = {
    uid: 'dev_0123456789abcdef',
    handle: 'estudio-ve',
    name: 'Estudio VE',
    normalizedName: 'estudio-ve',
    studioKind: 'studio',
    bio: 'Haciendo juegos desde Venezuela.',
    logoUrl: '',
    bannerUrl: '',
    websiteUrl: 'https://estudiove.com',
    country: 'Venezuela',
    socials: [],
    isVerified: true,
    createdAtMs: 0,
    updatedAtMs: 0,
};

function baseWorkspace(overrides: Record<string, unknown> = {}) {
    return {
        assignments: [],
        claims: [],
        editRequests: [],
        studioMemberships: [],
        studios: [],
        studioGames: [],
        studiosByUid: new Map(),
        membershipsByStudioUid: new Map(),
        assignedCatalogGames: [],
        catalogRecordsReady: true,
        canEditAssignedGames: false,
        hasDeveloperRole: false,
        pendingClaimsCount: 0,
        pendingEditsCount: 0,
        findAssignmentForGame: () => null,
        findEditAccessForGame: () => null,
        isGameClaimedByAnyUser: () => false,
        findLatestClaimForGame: () => null,
        findPendingEditForGame: () => null,
        findAssignedCatalogRowForGame: () => null,
        submitAuthorshipClaim: vi.fn().mockResolvedValue(undefined),
        cancelAuthorshipClaim: vi.fn().mockResolvedValue(undefined),
        submitGameEdit: vi.fn().mockResolvedValue(undefined),
        cancelGameEdit: vi.fn().mockResolvedValue(undefined),
        updateStudioProfile: vi.fn().mockResolvedValue(undefined),
        ...overrides,
    };
}

describe('Developer editing layer', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockUseSpacetimeDB.mockReturnValue({
            isAuthenticated: true,
            myPublicProfile: { socialsJson: '[{"platform":"Itch.io","url":"https://estudio.itch.io"}]' },
        });
        mockUseDeveloperWorkspace.mockReturnValue(baseWorkspace());
    });

    afterEach(() => {
        cleanup();
    });

    it('maps a catalog Game and computes accurate diffs', () => {
        const base = mapGameToCatalogRecord(SAMPLE_GAME);
        expect(base.storeUrls.steam).toBe('https://store.steampowered.com/app/12345/Aventura/');
        const next = { ...base, description: 'Nueva descripción mejorada.', engine: 'Unity' };
        const diff = computeClientRecordDiff(base, next);
        expect(diff.map((d) => d.field)).toEqual(['engine', 'description']);
    });

    it('hides DeveloperGameBar for unauthenticated visitors and shows claim CTA for authenticated users', () => {
        mockUseSpacetimeDB.mockReturnValue({ isAuthenticated: false });
        const guest = render(
            <ToastProvider>
                <DeveloperGameBar game={SAMPLE_GAME} />
            </ToastProvider>
        );
        expect(guest.queryByTestId('developer-game-bar-claim')).toBeNull();
        cleanup();

        mockUseSpacetimeDB.mockReturnValue({ isAuthenticated: true, myPublicProfile: null });
        const user = render(
            <ToastProvider>
                <DeveloperGameBar game={SAMPLE_GAME} />
            </ToastProvider>
        );
        expect(user.getByTestId('developer-game-bar-claim')).toBeTruthy();
        expect(user.getByRole('button', { name: /Solicitar autoría/i })).toBeTruthy();
        cleanup();

        // Hide claim announcement when another user is already assigned to the game
        mockUseDeveloperWorkspace.mockReturnValue(
            baseWorkspace({
                isGameClaimedByAnyUser: () => true,
            })
        );
        const claimed = render(
            <ToastProvider>
                <DeveloperGameBar game={SAMPLE_GAME} />
            </ToastProvider>
        );
        expect(claimed.queryByTestId('developer-game-bar-claim')).toBeNull();
    });

    it('shows inherited edit access via linked studio on DeveloperGameBar', () => {
        mockUseDeveloperWorkspace.mockReturnValue(
            baseWorkspace({
                canEditAssignedGames: true,
                findEditAccessForGame: () => ({
                    source: 'studio',
                    roleLabel: 'vía Estudio VE',
                    studioName: 'Estudio VE',
                    studioHandle: 'estudio-ve',
                    studioUid: SAMPLE_STUDIO.uid,
                }),
            })
        );

        const { getByTestId, getByText, getByRole } = render(
            <ToastProvider>
                <DeveloperGameBar game={SAMPLE_GAME} />
            </ToastProvider>
        );
        expect(getByTestId('developer-game-bar-assigned')).toBeTruthy();
        expect(getByText(/Desarrollador · Estudio VE/i)).toBeTruthy();
        expect(getByRole('button', { name: /Editar ficha del juego/i })).toBeTruthy();
    });

    it('validates message length and submits ClaimAuthorshipModal with claimedStudioName', async () => {
        const onSubmit = vi.fn().mockResolvedValue(undefined);
        const onClose = vi.fn();

        const { getByLabelText, getByRole, getByText } = render(
            <ToastProvider>
                <ClaimAuthorshipModal
                    isOpen
                    game={SAMPLE_GAME}
                    onClose={onClose}
                    onSubmit={onSubmit}
                />
            </ToastProvider>
        );

        const msg = getByLabelText(/Explica cómo podemos verificar/i);
        fireEvent.input(msg, { target: { value: 'corto' } });
        fireEvent.click(getByRole('button', { name: /Enviar solicitud/i }));
        expect(getByText(/mínimo 10 caracteres/i)).toBeTruthy();
        expect(onSubmit).not.toHaveBeenCalled();

        fireEvent.click(getByRole('button', { name: /Importar redes de mi perfil/i }));
        fireEvent.input(msg, { target: { value: 'Soy el creador principal del juego en Itch y Steam.' } });
        fireEvent.click(getByRole('button', { name: /Enviar solicitud/i }));

        await waitFor(() => {
            expect(onSubmit).toHaveBeenCalledWith(
                expect.objectContaining({
                    game: SAMPLE_GAME,
                    claimedStudioName: 'Estudio VE',
                    claimRole: 'owner',
                    proofLinks: [{ label: 'Itch.io', url: 'https://estudio.itch.io/' }],
                })
            );
            expect(onClose).toHaveBeenCalled();
        });
    });

    it('detects changes live in DeveloperGameEditorForm and submits edit request', async () => {
        const base = mapGameToCatalogRecord(SAMPLE_GAME);
        const onSubmit = vi.fn().mockResolvedValue(undefined);

        const { getByLabelText, getByRole, getByText } = render(
            <ToastProvider>
                <DeveloperGameEditorForm
                    game={SAMPLE_GAME}
                    baseRecord={base}
                    onSubmit={onSubmit}
                />
            </ToastProvider>
        );

        const submitBtn = getByRole('button', { name: /Enviar cambios a revisión/i }) as HTMLButtonElement;
        expect(submitBtn.disabled).toBe(true);

        fireEvent.input(getByLabelText(/^Descripción$/i), {
            target: { value: 'Descripción actualizada por el estudio.' },
        });
        fireEvent.input(getByLabelText(/Resumen de cambios/i), {
            target: { value: 'Actualicé la sinopsis oficial.' },
        });

        expect(getByText(/Cambios detectados \(1\)/i)).toBeTruthy();
        expect(submitBtn.disabled).toBe(false);

        fireEvent.click(submitBtn);
        await waitFor(() => {
            expect(onSubmit).toHaveBeenCalledWith(
                expect.objectContaining({
                    game: SAMPLE_GAME,
                    changeSummary: 'Actualicé la sinopsis oficial.',
                    proposedRecord: expect.objectContaining({
                        description: 'Descripción actualizada por el estudio.',
                    }),
                })
            );
        });
    });

    it('renders StudioProfileEditorModal and notifies handle changes', async () => {
        const onSave = vi.fn().mockResolvedValue(undefined);
        const onHandleChanged = vi.fn();
        const onClose = vi.fn();

        const { getByLabelText, getByRole } = render(
            <ToastProvider>
                <StudioProfileEditorModal
                    isOpen
                    studio={SAMPLE_STUDIO}
                    onClose={onClose}
                    onSave={onSave}
                    onHandleChanged={onHandleChanged}
                />
            </ToastProvider>
        );

        fireEvent.input(getByLabelText(/Handle único/i), { target: { value: 'estudio-ve-2' } });
        fireEvent.input(getByLabelText(/Biografía del estudio/i), { target: { value: 'Nueva bio.' } });
        fireEvent.click(getByRole('button', { name: /Guardar estudio/i }));

        await waitFor(() => {
            expect(onSave).toHaveBeenCalledWith(
                expect.objectContaining({
                    studioUid: SAMPLE_STUDIO.uid,
                    handle: 'estudio-ve-2',
                    bio: 'Nueva bio.',
                })
            );
            expect(onHandleChanged).toHaveBeenCalledWith('estudio-ve-2');
            expect(onClose).toHaveBeenCalled();
        });
    });

    it('renders DeveloperProfilePanel with studios, inherited games, and edit history', () => {
        mockUseDeveloperWorkspace.mockReturnValue(
            baseWorkspace({
                canEditAssignedGames: true,
                studios: [SAMPLE_STUDIO],
                studiosByUid: new Map([[SAMPLE_STUDIO.uid, SAMPLE_STUDIO]]),
                membershipsByStudioUid: new Map([
                    [
                        SAMPLE_STUDIO.uid,
                        {
                            id: '1',
                            idBigInt: 1n,
                            membershipKey: 'k',
                            studioUid: SAMPLE_STUDIO.uid,
                            userId: 'u',
                            memberRole: 'owner',
                            isActive: true,
                            notes: '',
                            createdAtMs: 0,
                            updatedAtMs: 0,
                        },
                    ],
                ]),
                editableGamesSummary: [
                    {
                        key: SAMPLE_GAME.uid!,
                        gameUid: SAMPLE_GAME.uid!,
                        sheetKind: 'main',
                        gameSlug: SAMPLE_GAME.slug,
                        gameTitle: SAMPLE_GAME.title,
                        source: 'studio',
                        roleLabel: 'vía Estudio VE',
                        studioName: SAMPLE_STUDIO.name,
                        studioHandle: SAMPLE_STUDIO.handle,
                    },
                ],
                editRequests: [
                    {
                        id: '4',
                        idBigInt: 4n,
                        developerId: 'u',
                        developerName: 'Dev',
                        catalogGameId: '10',
                        catalogGameIdBigInt: 10n,
                        gameUid: SAMPLE_GAME.uid,
                        sheetKind: 'main',
                        gameSlug: SAMPLE_GAME.slug,
                        gameTitle: SAMPLE_GAME.title,
                        baseRecord: mapGameToCatalogRecord(SAMPLE_GAME),
                        proposedRecord: mapGameToCatalogRecord(SAMPLE_GAME),
                        changedFields: ['Descripción'],
                        changeSummary: 'Corregí texto.',
                        status: 'rejected',
                        reviewNotes: 'Revisa la ortografía.',
                        createdAtMs: 0,
                        updatedAtMs: 0,
                    },
                ],
            })
        );

        const { getByText, getByRole } = render(
            <ToastProvider>
                <DeveloperProfilePanel games={[SAMPLE_GAME]} />
            </ToastProvider>
        );
        expect(getByText(/Mis estudios \(1\)/i)).toBeTruthy();
        expect(getByRole('button', { name: /Editar perfil/i })).toBeTruthy();
        expect(getByText(/vía Estudio VE/i)).toBeTruthy();
        expect(getByText(/Revisa la ortografía\./i)).toBeTruthy();
    });
});
