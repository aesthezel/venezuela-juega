// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, fireEvent, cleanup, waitFor } from '@testing-library/preact';
import { ToastProvider } from '@/common/components/ui/Toast';

const mockUseSpacetimeDB = vi.fn();

vi.mock('@/spacetimedb/connection', () => ({
    useSpacetimeDB: () => mockUseSpacetimeDB(),
}));

import AddGamePage, { normalizeHttpUrl } from '@/pages/AddGamePage';

describe('AddGamePage form UX, validation and toast feedback', () => {
    const submitGameProposal = vi.fn();
    const onAddNewGame = vi.fn();
    const onNavigateToCatalog = vi.fn();

    beforeEach(() => {
        vi.clearAllMocks();
        localStorage.clear();
        window.scrollTo = vi.fn();
        submitGameProposal.mockResolvedValue(undefined);
        mockUseSpacetimeDB.mockReturnValue({
            connection: {
                reducers: { submitGameProposal },
            },
            isConnected: true,
        });
    });

    afterEach(() => {
        cleanup();
    });

    const renderPage = () =>
        render(
            <ToastProvider>
                <AddGamePage
                    onAddNewGame={onAddNewGame}
                    onNavigateToCatalog={onNavigateToCatalog}
                />
            </ToastProvider>
        );

    it('normalizes and validates HTTP/HTTPS URLs cleanly', () => {
        expect(normalizeHttpUrl('https://estudio.ve/cover.png')).toBe('https://estudio.ve/cover.png');
        expect(normalizeHttpUrl('itch.io/mi-juego')).toBe('https://itch.io/mi-juego');
        expect(normalizeHttpUrl('no-es-url')).toBeNull();
        expect(normalizeHttpUrl('javascript:alert(1)')).toBeNull();
    });

    it('shows inline errors, error summary and warning toast when required fields are missing', async () => {
        const { getByRole, getByTestId } = renderPage();

        fireEvent.click(getByRole('button', { name: /Enviar para Moderación/i }));

        await waitFor(() => {
            expect(getByTestId('add-game-error-summary').textContent).toContain('Título del juego');
            expect(getByTestId('add-game-error-summary').textContent).toContain('Descripción corta');
            expect(getByTestId('vj-toast-warning').textContent).toContain('Faltan requisitos obligatorios');
        });
        expect(submitGameProposal).not.toHaveBeenCalled();
    });

    it('validates title min length (2 chars) and invalid image URL', async () => {
        const { getByLabelText, getByRole, getByTestId } = renderPage();

        fireEvent.input(getByLabelText(/Título del Juego/i), { target: { value: 'A' } });
        fireEvent.input(getByLabelText(/Descripción Corta/i), {
            target: { value: 'Una gran aventura venezolana.' },
        });
        fireEvent.input(getByLabelText(/URL de la Imagen Principal/i), {
            target: { value: 'url-invalida' },
        });

        fireEvent.click(getByRole('button', { name: /Enviar para Moderación/i }));

        await waitFor(() => {
            expect(getByTestId('add-game-error-summary')).toBeTruthy();
            expect(document.body.textContent).toContain('al menos 2 caracteres');
            expect(document.body.textContent).toContain('URL de imagen válida');
        });
        expect(submitGameProposal).not.toHaveBeenCalled();
    });

    it('warns via toast and inline message when trying to add an incomplete or invalid store', async () => {
        const { getByLabelText, getByRole, getByTestId } = renderPage();

        fireEvent.input(getByLabelText(/Nombre de Tienda/i), { target: { value: 'Steam' } });
        fireEvent.click(getByRole('button', { name: /Añadir tienda/i }));

        await waitFor(() => {
            expect(getByTestId('vj-toast-warning').textContent).toContain('Tienda incompleta');
        });

        fireEvent.input(getByLabelText(/URL de Tienda/i), { target: { value: 'https://store.steampowered.com/app/123' } });
        fireEvent.click(getByRole('button', { name: /Añadir tienda/i }));

        await waitFor(() => {
            expect(getByTestId('vj-toast-info').textContent).toContain('Steam');
        });
    });

    it('submits valid game online, shows confirmation card + success toast, and resets form', async () => {
        const { getByLabelText, getByRole, getByTestId } = renderPage();

        const titleInput = getByLabelText(/Título del Juego/i) as HTMLInputElement;
        const descInput = getByLabelText(/Descripción Corta/i) as HTMLTextAreaElement;

        fireEvent.input(titleInput, { target: { value: 'Salto Ángel Quest' } });
        fireEvent.input(descInput, { target: { value: 'Plataformero ambientado en Canaima.' } });
        fireEvent.input(getByLabelText(/Géneros/i), { target: { value: 'Plataformas, Aventura' } });

        fireEvent.click(getByRole('button', { name: /Enviar para Moderación/i }));

        await waitFor(() => {
            expect(submitGameProposal).toHaveBeenCalledTimes(1);
            expect(onAddNewGame).toHaveBeenCalledTimes(1);
            expect(getByTestId('add-game-confirmation').textContent).toContain('Salto Ángel Quest');
            expect(getByTestId('vj-toast-success').textContent).toContain('¡Juego enviado con éxito!');
        });

        expect(titleInput.value).toBe('');
        expect(descInput.value).toBe('');
    });

    it('saves local draft and shows warning toast when disconnected', async () => {
        mockUseSpacetimeDB.mockReturnValue({
            connection: null,
            isConnected: false,
        });

        const { getByLabelText, getByRole, getByTestId } = renderPage();

        fireEvent.input(getByLabelText(/Título del Juego/i), { target: { value: 'Arepas Arena' } });
        fireEvent.input(getByLabelText(/Descripción Corta/i), { target: { value: 'Juego de acción local.' } });

        fireEvent.click(getByRole('button', { name: /Enviar para Moderación/i }));

        await waitFor(() => {
            expect(getByTestId('add-game-confirmation').textContent).toContain('Borrador guardado localmente');
            expect(getByTestId('vj-toast-warning').textContent).toContain('Borrador guardado localmente');
        });

        const saved = JSON.parse(localStorage.getItem('vj_pending_games') || '[]');
        expect(saved).toHaveLength(1);
        expect(saved[0].title).toBe('Arepas Arena');
    });

    it('strips SenderError prefix, shows error toast and keeps user input when reducer fails', async () => {
        submitGameProposal.mockRejectedValueOnce(
            new Error('SenderError: Ya tienes 10 envíos pendientes de moderación.')
        );

        const { getByLabelText, getByRole, getByTestId } = renderPage();
        const titleInput = getByLabelText(/Título del Juego/i) as HTMLInputElement;

        fireEvent.input(titleInput, { target: { value: 'Orinoco Drift' } });
        fireEvent.input(getByLabelText(/Descripción Corta/i), { target: { value: 'Carreras futuristas.' } });

        fireEvent.click(getByRole('button', { name: /Enviar para Moderación/i }));

        await waitFor(() => {
            expect(getByTestId('add-game-error-summary').textContent).toContain(
                'Ya tienes 10 envíos pendientes de moderación.'
            );
            expect(getByTestId('vj-toast-error').textContent).toContain(
                'Ya tienes 10 envíos pendientes de moderación.'
            );
        });

        // Input must be preserved so the user does not lose their work
        expect(titleInput.value).toBe('Orinoco Drift');
    });
});
