// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, fireEvent, cleanup, waitFor } from '@testing-library/preact';

const mockUseSpacetimeDB = vi.fn();
const mockMarkPatchNotesSeen = vi.fn();

vi.mock('@/spacetimedb/connection', () => ({
    useSpacetimeDB: () => mockUseSpacetimeDB(),
}));

import { PatchNotesButton } from '@/features/patch-notes/PatchNotesButton';
import { clearPatchBodyCache } from '@/features/patch-notes/usePatchNotes';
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

/**
 * Simulates the real Tier 2 SpacetimeDB architecture:
 * - `publicPatchNoteSummaries` is subscribed at boot without `contentMd`.
 * - `patchNote` is populated only while an on-demand PK subscription is active,
 *   and rows are evicted with `onDelete` when `unsubscribe()` is called.
 */
function makeTier2MockConnection(fullPatches: Array<Record<string, unknown>>) {
    const summaryRows = fullPatches.map(({ contentMd: _omit, ...rest }) => ({ ...rest }));
    const livePatchRows = new Map<string, Record<string, unknown>>();

    const summaryListeners = {
        insert: new Set<() => void>(),
        update: new Set<() => void>(),
        delete: new Set<() => void>(),
    };
    const patchListeners = {
        insert: new Set<() => void>(),
        update: new Set<() => void>(),
        delete: new Set<() => void>(),
    };

    const subscribeCalls: string[] = [];
    const unsubscribeCalls: string[] = [];

    const subscriptionBuilder = vi.fn(() => {
        let onAppliedCb: (() => void) | null = null;
        let onErrorCb: (() => void) | null = null;
        const builder = {
            onApplied(cb: () => void) {
                onAppliedCb = cb;
                return builder;
            },
            onError(cb: () => void) {
                onErrorCb = cb;
                return builder;
            },
            subscribe(queries: Array<{ toSql(): string }>) {
                const sql = queries.map((q) => q.toSql()).join('; ');
                subscribeCalls.push(sql);
                const idMatch = sql.match(/=\s*(\d+)/);
                const targetId = idMatch?.[1] ?? '';
                const matched = fullPatches.find((p) => String(p.id) === targetId);
                let ended = false;

                if (matched) {
                    livePatchRows.set(targetId, matched);
                    for (const cb of patchListeners.insert) cb();
                }
                if (onAppliedCb) onAppliedCb();
                void onErrorCb;

                return {
                    isEnded: () => ended,
                    unsubscribe: () => {
                        if (ended) return;
                        ended = true;
                        unsubscribeCalls.push(sql);
                        if (livePatchRows.delete(targetId)) {
                            for (const cb of patchListeners.delete) cb();
                        }
                    },
                };
            },
        };
        return builder;
    });

    const connection = {
        db: {
            publicPatchNoteSummaries: {
                iter: () => summaryRows,
                onInsert: (cb: () => void) => summaryListeners.insert.add(cb),
                onUpdate: (cb: () => void) => summaryListeners.update.add(cb),
                onDelete: (cb: () => void) => summaryListeners.delete.add(cb),
                removeOnInsert: (cb: () => void) => summaryListeners.insert.delete(cb),
                removeOnUpdate: (cb: () => void) => summaryListeners.update.delete(cb),
                removeOnDelete: (cb: () => void) => summaryListeners.delete.delete(cb),
            },
            patchNote: {
                iter: () => Array.from(livePatchRows.values()),
                onInsert: (cb: () => void) => patchListeners.insert.add(cb),
                onUpdate: (cb: () => void) => patchListeners.update.add(cb),
                onDelete: (cb: () => void) => patchListeners.delete.add(cb),
                removeOnInsert: (cb: () => void) => patchListeners.insert.delete(cb),
                removeOnUpdate: (cb: () => void) => patchListeners.update.delete(cb),
                removeOnDelete: (cb: () => void) => patchListeners.delete.delete(cb),
            },
            myPatchNoteRead: {
                iter: () => [],
                onInsert: vi.fn(),
                onUpdate: vi.fn(),
                onDelete: vi.fn(),
                removeOnInsert: vi.fn(),
                removeOnUpdate: vi.fn(),
                removeOnDelete: vi.fn(),
            },
        },
        subscriptionBuilder,
        reducers: {
            markPatchNotesSeen: mockMarkPatchNotesSeen,
        },
    };

    const updateServerPatch = (id: bigint, nextUpdatedAt: bigint, nextContentMd: string) => {
        const key = id.toString();
        const full = fullPatches.find((p) => String(p.id) === key);
        const summary = summaryRows.find((p) => String(p.id) === key);
        if (full) {
            full.updatedAt = nextUpdatedAt;
            full.contentMd = nextContentMd;
        }
        if (summary) {
            summary.updatedAt = nextUpdatedAt;
        }
        for (const cb of summaryListeners.update) cb();
    };

    return { connection, subscribeCalls, unsubscribeCalls, updateServerPatch };
}

describe('Patch Notes UI (Steam-style megaphone + toast + modal)', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        clearPatchBodyCache();
        window.localStorage.clear();
    });

    afterEach(() => {
        cleanup();
    });

    it('shows unread toast when a new published patch exists, opens modal on click, and marks patches as seen', async () => {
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

        const { getByTestId, findByTestId, queryByTestId, getAllByText } = render(<PatchNotesButton />);

        expect(getByTestId('patch-notes-unread-dot').textContent).toBe('1');
        expect(getByTestId('patch-notes-toast')).toBeTruthy();

        fireEvent.click(getByTestId('patch-notes-trigger'));

        expect(await findByTestId('patch-notes-modal')).toBeTruthy();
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

    it('subscribes on-demand once without flickering loop, preserves user selection, caches bodies, and invalidates on update', async () => {
        const fullPatches = [
            {
                id: 10n,
                slug: 'v0-10-0-metricas',
                version: 'v0.10.0',
                title: 'Mejorado el sistema de métricas',
                summary: 'Nuevas y más emocionantes métricas.',
                category: 'improvement',
                coverImage: '',
                contentMd: '## Novedades principales\n\n- Nuevas areas de estadísticas',
                status: 'published',
                isPinned: true,
                publishedAt: 1_797_800_000_000_000n,
                updatedAt: 1_797_800_000_000_000n,
            },
            {
                id: 9n,
                slug: 'v0-9-0-diseno',
                version: 'v0.9.0',
                title: 'Un mejor diseño más fresco',
                summary: 'Renovación visual completa.',
                category: 'major',
                coverImage: '',
                contentMd: '## Rediseño\n\n- Tipografía e interfaz actualizada',
                status: 'published',
                isPinned: false,
                publishedAt: 1_797_000_000_000_000n,
                updatedAt: 1_797_000_000_000_000n,
            },
        ];

        const { connection, subscribeCalls, unsubscribeCalls, updateServerPatch } =
            makeTier2MockConnection(fullPatches);

        mockUseSpacetimeDB.mockReturnValue({
            connection,
            isConnected: true,
            siteConfigMap: {
                [SITE_FEATURE_FLAGS.PATCH_NOTES]: 'true',
            },
            isSiteConfigLoaded: true,
        });

        const { getByTestId, findByText, getByText, queryByLabelText, getByLabelText } = render(
            <PatchNotesButton />
        );

        // No body subscription while modal is closed
        expect(subscribeCalls).toHaveLength(0);

        // 1. Open modal -> subscribes ONCE to patch 10 and does NOT unsubscribe or loop
        fireEvent.click(getByTestId('patch-notes-trigger'));
        await findByText('Nuevas areas de estadísticas', undefined, { timeout: 8000 });

        expect(subscribeCalls).toHaveLength(1);
        expect(subscribeCalls[0]).toContain('10');
        expect(unsubscribeCalls).toHaveLength(0);
        expect(queryByLabelText('Cargando detalle de actualización')).toBeNull();

        // 2. Switch to patch 9 -> stays on patch 9 (does NOT snap back to patch 10!)
        fireEvent.click(getByText('Un mejor diseño más fresco'));
        await findByText('Tipografía e interfaz actualizada');

        expect(subscribeCalls).toHaveLength(2);
        expect(subscribeCalls[1]).toContain('9');
        expect(unsubscribeCalls).toHaveLength(1); // unsubscribed patch 10 cleanly

        // 3. Switch back to patch 10 -> served from cache with ZERO new subscriptions
        fireEvent.click(getByText('Mejorado el sistema de métricas'));
        await findByText('Nuevas areas de estadísticas');

        expect(subscribeCalls).toHaveLength(2); // still 2!
        expect(queryByLabelText('Cargando detalle de actualización')).toBeNull();

        // 4. Close and reopen modal -> still served from cache with ZERO new subscriptions
        fireEvent.click(getByLabelText('Cerrar actualizaciones de Venezuela Juega'));
        fireEvent.click(getByTestId('patch-notes-trigger'));
        await findByText('Nuevas areas de estadísticas');

        expect(subscribeCalls).toHaveLength(2); // still 2!

        // 5. Server updates patch 10 (new updatedAt) -> cache invalidates and re-fetches new markdown
        updateServerPatch(
            10n,
            1_797_900_000_000_000n,
            '## Novedades principales\n\n- Contenido actualizado en vivo'
        );
        await waitFor(() => {
            expect(getByText('Contenido actualizado en vivo')).toBeTruthy();
        });
        expect(subscribeCalls).toHaveLength(3);
    });
});
