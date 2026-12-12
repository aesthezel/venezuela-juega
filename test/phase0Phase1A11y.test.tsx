// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, fireEvent, cleanup, waitFor } from '@testing-library/preact';

const mockUseSpacetimeDB = vi.fn();
const mockRoute = vi.fn();
const mockMarkPatchNotesSeen = vi.fn();

vi.mock('@/spacetimedb/connection', () => ({
    useSpacetimeDB: () => mockUseSpacetimeDB(),
}));

vi.mock('preact-router', () => ({
    route: (...args: unknown[]) => mockRoute(...args),
}));

import PageLayout from '@/common/components/layout/PageLayout';
import Footer from '@/common/components/layout/Footer';
import { PatchNotesButton } from '@/features/patch-notes/PatchNotesButton';
import { SITE_FEATURE_FLAGS } from '@/spacetimedb/useSiteConfig';

function makePatchConnection(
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

describe('Phase 0 & Phase 1 UI/UX and Accessibility safeguards', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        window.localStorage.clear();
        mockUseSpacetimeDB.mockReturnValue({
            connection: null,
            isConnected: false,
            siteConfigMap: {},
            isSiteConfigLoaded: true,
        });
    });

    afterEach(() => {
        cleanup();
    });

    it('PageLayout renders a <div> wrapper and never introduces a nested <main>', () => {
        const { container, getByText } = render(
            <PageLayout id="catalog-page">
                <p>Contenido de prueba</p>
            </PageLayout>
        );

        expect(getByText('Contenido de prueba')).toBeTruthy();
        expect(container.querySelectorAll('main')).toHaveLength(0);
        const wrapper = container.querySelector('#catalog-page');
        expect(wrapper).toBeTruthy();
        expect(wrapper?.tagName).toBe('DIV');
    });

    it('Footer renders a visible label tied to the email input, wires aria-invalid + aria-describedby on error, and uses <a href> for internal links', async () => {
        const { container, getByLabelText, getByRole } = render(<Footer />);

        const label = container.querySelector('label[for="footer-newsletter-email"]');
        expect(label).toBeTruthy();
        expect(label?.textContent).toContain('Correo electrónico para novedades');

        const input = getByLabelText('Correo electrónico para novedades') as HTMLInputElement;
        expect(input.id).toBe('footer-newsletter-email');
        expect(input.getAttribute('aria-invalid')).toBeNull();

        fireEvent.input(input, { target: { value: 'correo-invalido' } });
        fireEvent.submit(input.closest('form')!);

        await waitFor(() => {
            const alert = getByRole('alert');
            expect(alert.id).toBe('footer-newsletter-error');
            expect(input.getAttribute('aria-invalid')).toBe('true');
            expect(input.getAttribute('aria-describedby')).toBe('footer-newsletter-error');
        });

        const catalogLink = getByRole('link', { name: 'Catálogo' });
        expect(catalogLink.getAttribute('href')).toBe('/games');
        fireEvent.click(catalogLink, { button: 0 });
        expect(mockRoute).toHaveBeenCalledWith('/games');
    });

    it('PatchNotesButton toast avoids nested interactive controls and dismisses on Escape', () => {
        const patches = [
            {
                id: 5n,
                slug: 'v0-8-6-a11y',
                version: 'v0.8.6',
                title: 'Mejoras de accesibilidad global',
                summary: 'Foco visible y controles accesibles.',
                category: 'improvement',
                coverImage: '',
                contentMd: 'Detalles.',
                status: 'published',
                isPinned: false,
                publishedAt: 1_765_000_000_000_000n,
                updatedAt: 1_765_000_000_000_000n,
            },
        ];

        mockUseSpacetimeDB.mockReturnValue({
            connection: makePatchConnection(patches, []),
            isConnected: true,
            siteConfigMap: {
                [SITE_FEATURE_FLAGS.PATCH_NOTES]: 'true',
            },
            isSiteConfigLoaded: true,
        });

        const { getByTestId, queryByTestId } = render(<PatchNotesButton />);
        const toast = getByTestId('patch-notes-toast');
        expect(toast).toBeTruthy();

        // Ensure no interactive element (<button> or <a>) is nested inside another <button>
        const nestedInteractive = toast.querySelectorAll('button button, button a, a button');
        expect(nestedInteractive).toHaveLength(0);

        // Dismiss cleanly with Escape
        fireEvent.keyDown(document, { key: 'Escape' });
        expect(queryByTestId('patch-notes-toast')).toBeNull();
        expect(mockMarkPatchNotesSeen).toHaveBeenCalledWith({ lastSeenPatchId: 5n });
    });
});
