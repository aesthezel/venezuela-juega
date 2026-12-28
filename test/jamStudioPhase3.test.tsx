// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, fireEvent, screen, waitFor, cleanup } from '@testing-library/preact';
import { useState } from 'preact/hooks';
import {
    JAM_TEMPLATES,
    buildJamDraftFromTemplate,
    buildJamMutationPayload,
    buildPreviewJamEvent,
    createDefaultSection,
    isoToLocalDateTimeInput,
    localDateTimeInputToVeIso,
    type JamEditorFormState,
    type JamMutationInput,
} from '@/features/jam/jamTemplates';
import type { JamEvent } from '@/features/jam/types';
import JamEditorWorkspace from '@/features/jam/components/editor/JamEditorWorkspace';

const mockWithdrawSubmission = vi.fn().mockResolvedValue(undefined);
const mockDeleteOwnDraft = vi.fn().mockResolvedValue(undefined);
const mockLogin = vi.fn();

const mockWorkspaceState = {
    identity: 'c200000000000000000000000000000000000000000000000000000000000001',
    isAuthenticated: true,
    isConnected: true,
    isLoading: false,
    error: null as string | null,
    canCreateJam: true,
    canModerate: false,
    canManageOrganizersGlobal: false,
    includeAdmin: false,
    myJams: [] as JamEvent[],
    allManagedJams: [] as JamEvent[],
    organizersByJamId: {} as Record<string, any[]>,
    profilesById: {},
    isOwnerOfJam: (jam: JamEvent) =>
        jam.ownerId === 'c200000000000000000000000000000000000000000000000000000000000001',
    canEditJam: () => true,
    canManageOrganizersForJam: () => true,
    createJam: vi.fn(),
    updateJam: vi.fn(),
    submitForReview: vi.fn(),
    withdrawSubmission: mockWithdrawSubmission,
    discardWorkingChanges: vi.fn(),
    deleteOwnDraft: mockDeleteOwnDraft,
    addOrganizer: vi.fn(),
    removeOrganizer: vi.fn(),
};

vi.mock('@/spacetimedb/connection', () => ({
    useSpacetimeDB: () => ({
        login: mockLogin,
        isAuthenticated: mockWorkspaceState.isAuthenticated,
        identity: mockWorkspaceState.identity,
        myPermissions: new Set(['jam_create_page']),
        myRoles: new Set(['jam_organizer']),
    }),
}));

vi.mock('@/features/jam/hooks/useJamWorkspace', () => ({
    useJamWorkspace: () => mockWorkspaceState,
}));

vi.mock('@/common/components/ui/Toast', () => ({
    useToast: () => ({
        success: vi.fn(),
        error: vi.fn(),
        warning: vi.fn(),
        info: vi.fn(),
    }),
    formatFormErrorMessage: (err: unknown, fallback = 'Error') =>
        err instanceof Error ? err.message : fallback,
}));

import JamStudioPage from '@/pages/JamStudioPage';

function makeSampleJam(overrides: Partial<JamEvent> = {}): JamEvent {
    return {
        id: '42',
        slug: 'ggj-caracas',
        edition: '2027',
        slugEditionKey: 'ggj-caracas::2027',
        name: 'Global Game Jam Caracas',
        shortName: 'GGJ CCS',
        tagline: 'Sede oficial capitalina',
        status: 'upcoming',
        publicationStatus: 'draft',
        isPublished: false,
        ownerId: 'c200000000000000000000000000000000000000000000000000000000000001',
        startDate: new Date('2027-01-29T22:00:00Z'),
        endDate: new Date('2027-01-31T22:00:00Z'),
        submissionUrl: null,
        attendanceMode: 'hybrid',
        objectives: [],
        prizes: [],
        phases: [],
        faqs: [],
        sponsors: [],
        customSections: {},
        sections: [
            { id: 'hero', type: 'hero', enabled: true },
            {
                id: 'about',
                type: 'about',
                enabled: true,
                title: 'Acerca de GGJ CCS',
                items: [{ icon: '🎮', title: '48 horas', description: 'Crea un juego.' }],
            },
        ],
        hasFullContent: true,
        ...overrides,
    };
}

afterEach(() => {
    cleanup();
});

describe('jamTemplates', () => {
    it('defines 4 templates and generates unique section IDs', () => {
        expect(JAM_TEMPLATES.map((t) => t.id)).toEqual([
            'ggj-site',
            'online-jam',
            'charity-jam',
            'blank',
        ]);

        const first = createDefaultSection('markdown', ['hero', 'about']);
        const second = createDefaultSection('markdown', ['hero', 'about', first.id]);
        const third = createDefaultSection('markdown', ['hero', 'about', first.id, second.id]);

        expect(first.id).toBe('markdown');
        expect(second.id).toBe('markdown-1');
        expect(third.id).toBe('markdown-2');
    });

    it('converts ISO timestamps cleanly with Venezuela timezone (-04:00)', () => {
        expect(isoToLocalDateTimeInput('2027-01-29T18:00:00-04:00')).toBe('2027-01-29T18:00');
        expect(localDateTimeInputToVeIso('2027-01-29T18:00')).toBe('2027-01-29T18:00:00-04:00');
        expect(isoToLocalDateTimeInput('')).toBe('');
        expect(localDateTimeInputToVeIso('')).toBe('');
    });

    it('builds preview JamEvent and mutation payload from form state', () => {
        const draft = buildJamDraftFromTemplate('ggj-site');
        draft.name = 'GGJ Valencia 2027';
        draft.slug = 'GGJ Valencia 2027!';
        draft.edition = '2027';
        draft.statsParticipants = '120';
        draft.statsSubmissions = '25';

        const preview = buildPreviewJamEvent(draft);
        expect(preview.name).toBe('GGJ Valencia 2027');
        expect(preview.stats).toEqual({ participants: 120, submissions: 25 });
        expect(preview.hasFullContent).toBe(true);
        expect(preview.sections?.length).toBe(draft.sections.length);

        const payload = buildJamMutationPayload(draft, {
            submitForReview: true,
            publishNow: false,
            changeSummary: 'Lanzamiento inicial',
        });
        expect(payload.slug).toBe('ggj-valencia-2027');
        expect(payload.edition).toBe('2027');
        expect(payload.submitForReview).toBe(true);
        expect(payload.publishNow).toBe(false);
        expect(payload.changeSummary).toBe('Lanzamiento inicial');
        expect(JSON.parse(payload.statsJson)).toEqual({ participants: 120, submissions: 25 });
        expect(JSON.parse(payload.sectionsJson).version).toBe(1);
    });
});

describe('JamEditorWorkspace', () => {
    it('lets organizers add, reorder and hide segments with immediate live preview updates', async () => {
        const initial = buildJamDraftFromTemplate('blank');
        initial.name = 'Jam Modular Demo';
        initial.slug = 'jam-modular-demo';

        const Wrapper = () => {
            const [form, setForm] = useState<JamEditorFormState>(initial);
            return (
                <JamEditorWorkspace
                    form={form}
                    onFormChange={setForm}
                    canModerate={false}
                    onSave={vi.fn().mockResolvedValue(undefined)}
                    onBack={vi.fn()}
                />
            );
        };

        render(<Wrapper />);

        fireEvent.click(screen.getByRole('tab', { name: /Segmentos \(3\)/i }));
        fireEvent.click(screen.getByRole('button', { name: /Añadir segmento/i }));
        fireEvent.click(screen.getByRole('button', { name: /\+ Cronograma/i }));

        expect(screen.getByRole('tab', { name: /Segmentos \(4\)/i })).toBeTruthy();

        // Hide the newly added schedule segment and move it up
        fireEvent.click(screen.getByRole('button', { name: 'Ocultar segmento Cronograma' }));
        expect(screen.getByText('Oculto')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', { name: 'Mover segmento Cronograma arriba' }));

        // Switch to live preview and confirm hidden segment is omitted while visible sections render
        fireEvent.click(screen.getByRole('button', { name: /Vista previa/i }));
        const preview = screen.getByTestId('jam-live-preview');
        expect(preview.textContent).toContain('3 segmentos activos');
        expect(preview.textContent).toContain('Jam Modular Demo');
        expect(preview.textContent).not.toContain('Inscripciones');
    });

    it('enforces Option B actions for organizers and shows review notes / discard button', async () => {
        const onSave = vi.fn<[JamMutationInput], Promise<void>>().mockResolvedValue(undefined);
        const onDiscard = vi.fn().mockResolvedValue(undefined);
        const draft = buildJamDraftFromTemplate('blank');
        draft.name = 'GGJ Caracas';
        draft.slug = 'ggj-caracas';

        const rejectedPublished = makeSampleJam({
            publicationStatus: 'rejected',
            isPublished: true,
            reviewNotes: 'Agrega el enlace oficial de Discord y la dirección exacta.',
        });

        render(
            <JamEditorWorkspace
                initialJam={rejectedPublished}
                form={draft}
                onFormChange={vi.fn()}
                canModerate={false}
                onSave={onSave}
                onDiscardWorkingChanges={onDiscard}
                onBack={vi.fn()}
            />
        );

        expect(screen.getByRole('alert').textContent).toContain(
            'Agrega el enlace oficial de Discord'
        );
        expect(screen.queryByRole('button', { name: /Guardar y publicar ahora/i })).toBeNull();
        expect(screen.getByRole('button', { name: /Guardar borrador/i })).toBeTruthy();

        fireEvent.click(screen.getByRole('button', { name: /Descartar cambios/i }));
        expect(onDiscard).toHaveBeenCalledTimes(1);

        fireEvent.click(screen.getByRole('button', { name: /Enviar a moderación/i }));
        await waitFor(() => {
            expect(onSave).toHaveBeenCalledWith(
                expect.objectContaining({
                    submitForReview: true,
                    publishNow: false,
                    slug: 'ggj-caracas',
                })
            );
        });
    });

    it('allows moderators to save and publish immediately', async () => {
        const onSave = vi.fn<[JamMutationInput], Promise<void>>().mockResolvedValue(undefined);
        const draft = buildJamDraftFromTemplate('blank');
        draft.name = 'GGJ Maracaibo';
        draft.slug = 'ggj-maracaibo';

        render(
            <JamEditorWorkspace
                form={draft}
                onFormChange={vi.fn()}
                canModerate={true}
                onSave={onSave}
                onBack={vi.fn()}
            />
        );

        expect(screen.queryByRole('button', { name: /Enviar a moderación/i })).toBeNull();
        fireEvent.click(screen.getByRole('button', { name: /Guardar y publicar ahora/i }));

        await waitFor(() => {
            expect(onSave).toHaveBeenCalledWith(
                expect.objectContaining({
                    submitForReview: false,
                    publishNow: true,
                    slug: 'ggj-maracaibo',
                })
            );
        });
    });
});

describe('JamStudioPage', () => {
    beforeEach(() => {
        mockWithdrawSubmission.mockClear();
        mockDeleteOwnDraft.mockClear();
        mockWorkspaceState.myJams = [
            makeSampleJam({
                id: '10',
                slug: 'ggj-valencia',
                name: 'GGJ Valencia',
                publicationStatus: 'pending_review',
                isPublished: false,
            }),
            makeSampleJam({
                id: '11',
                slug: 'ggj-merida',
                name: 'GGJ Mérida',
                publicationStatus: 'rejected',
                isPublished: true,
                reviewNotes: 'Revisa las fechas de cierre de inscripción.',
            }),
        ];
        mockWorkspaceState.allManagedJams = [...mockWorkspaceState.myJams];
    });

    it('renders organizer jams with badges, quick template links, rejection notes and withdraw action', async () => {
        render(<JamStudioPage />);

        expect(screen.getByText('Estudio de Game Jams')).toBeTruthy();
        expect(screen.getByRole('link', { name: /Sede Global Game Jam/i }).getAttribute('href')).toBe(
            '/jams/new?template=ggj-site'
        );
        expect(screen.getByRole('link', { name: /Game Jam Online/i }).getAttribute('href')).toBe(
            '/jams/new?template=online-jam'
        );
        expect(screen.getByRole('link', { name: /Jam Benéfica/i }).getAttribute('href')).toBe(
            '/jams/new?template=charity-jam'
        );

        expect(screen.getByText('GGJ Valencia')).toBeTruthy();
        expect(screen.getByText('GGJ Mérida')).toBeTruthy();
        expect(screen.getByText('Revisa las fechas de cierre de inscripción.')).toBeTruthy();

        const editLinks = screen.getAllByRole('link', { name: /Editar/i });
        expect(editLinks[0].getAttribute('href')).toBe('/jam/ggj-valencia/2027/edit');

        const previewLinks = screen.getAllByRole('link', { name: /Vista previa/i });
        expect(previewLinks[0].getAttribute('href')).toBe('/jam/ggj-valencia/2027?preview=draft');

        fireEvent.click(screen.getByRole('button', { name: /Retirar revisión/i }));
        await waitFor(() => {
            expect(mockWithdrawSubmission).toHaveBeenCalledWith(10n);
        });
    });
});
