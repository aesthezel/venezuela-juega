// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, fireEvent, cleanup } from '@testing-library/preact';

const mockUseSpacetimeDB = vi.fn();
const mockMarkPatchNotesSeen = vi.fn();

vi.mock('@/spacetimedb/connection', () => ({
    useSpacetimeDB: () => mockUseSpacetimeDB(),
}));

import { PatchNotesButton } from '@/features/patch-notes/PatchNotesButton';
import { SITE_FEATURE_FLAGS } from '@/spacetimedb/useSiteConfig';

function makeMockConnection(
    patchRows: Array<Record<string, unknown>>,
    readRows: Array<Record<string, unknown>> = []
) {
    return {
        db: {
            patchNote: {
                iter: () => patchRows,
                onInsert: vi.fn(),
                onUpdate: vi.fn(),
                onDelete: vi.fn(),
                removeOnInsert: vi.fn(),
                removeOnUpdate: vi.fn(),
                removeOnDelete: vi.fn(),
            },
            myPatchNoteRead: {
                iter: () => readRows,
                onInsert: vi.fn(),
                onUpdate: vi.fn(),
                onDelete: vi.fn(),
                removeOnInsert: vi.fn(),
                removeOnUpdate: vi.fn(),
                removeOnDelete: vi.fn(),
            },
        },
        reducers: {
            markPatchNotesSeen: mockMarkPatchNotesSeen,
        },
    };
}

describe('Patch Notes UI (Steam-style megaphone + toast + modal)', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        window.localStorage.clear();
    });

    afterEach(() => {
        cleanup();
    });

    it('shows unread toast when a new published patch exists, opens modal on click, and marks patches as seen', () => {
        const patches = [
            {
                id: 2n,
                slug: 'v0-8-0-mantenimiento-modular',
                version: 'v0.8.0',
                title: 'Mantenimiento modular por sección',
                summary: 'Ahora podemos actualizar módulos sin pausa global.',
                category: 'major',
                coverImage: '',
                contentMd: '## Novedades\n\n- Control modular por sección.',
                status: 'published',
                isPinned: false,
                publishedAt: 1_765_000_000_000_000n,
                updatedAt: 1_765_000_000_000_000n,
            },
            {
                id: 1n,
                slug: 'v0-7-0-streams',
                version: 'v0.7.0',
                title: 'Lanzamiento de Streams',
                summary: 'Transmisiones y co-streams en vivo.',
                category: 'feature',
                coverImage: '',
                contentMd: '## Streams\n\n- YouTube, Twitch y Kick.',
                status: 'published',
                isPinned: false,
                publishedAt: 1_760_000_000_000_000n,
                updatedAt: 1_760_000_000_000_000n,
            },
        ];

        mockUseSpacetimeDB.mockReturnValue({
            connection: makeMockConnection(patches, [{ lastSeenPatchId: 1n }]),
            isConnected: true,
            siteConfigMap: {
                [SITE_FEATURE_FLAGS.PATCH_NOTES]: 'true',
            },
            isSiteConfigLoaded: true,
        });

        const { getByTestId, queryByTestId, getAllByText } = render(<PatchNotesButton />);

        expect(getByTestId('patch-notes-unread-dot').textContent).toBe('1');
        expect(getByTestId('patch-notes-toast')).toBeTruthy();

        fireEvent.click(getByTestId('patch-notes-trigger'));

        expect(getByTestId('patch-notes-modal')).toBeTruthy();
        expect(queryByTestId('patch-notes-toast')).toBeNull();
        expect(getAllByText('Mantenimiento modular por sección').length).toBeGreaterThan(0);
        expect(mockMarkPatchNotesSeen).toHaveBeenCalledWith({ lastSeenPatchId: 2n });
        expect(window.localStorage.getItem('vj_last_seen_patch_id')).toBe('2');
    });

    it('hides the megaphone when feature_patch_notes_enabled is false', () => {
        mockUseSpacetimeDB.mockReturnValue({
            connection: makeMockConnection([]),
            isConnected: true,
            siteConfigMap: {
                [SITE_FEATURE_FLAGS.PATCH_NOTES]: 'false',
            },
            isSiteConfigLoaded: true,
        });

        const { queryByTestId } = render(<PatchNotesButton />);
        expect(queryByTestId('patch-notes-trigger')).toBeNull();
    });
});
