// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, fireEvent, cleanup, waitFor } from '@testing-library/preact';

const mockUseSpacetimeDB = vi.fn();

vi.mock('@/spacetimedb/connection', () => ({
    useSpacetimeDB: () => mockUseSpacetimeDB(),
}));

import Footer, { isValidNewsletterEmail } from '@/common/components/layout/Footer';

describe('Footer newsletter email capture', () => {
    const subscribeNewsletter = vi.fn();

    beforeEach(() => {
        vi.clearAllMocks();
        subscribeNewsletter.mockResolvedValue(undefined);
        mockUseSpacetimeDB.mockReturnValue({
            connection: {
                reducers: { subscribeNewsletter },
            },
            isConnected: true,
        });
    });

    afterEach(() => {
        cleanup();
    });

    it('validates email format cleanly', () => {
        expect(isValidNewsletterEmail('dev@venezuelajuega.com')).toBe(true);
        expect(isValidNewsletterEmail('invalid-email')).toBe(false);
        expect(isValidNewsletterEmail('a..b@test.com')).toBe(false);
    });

    it('rejects malformed email without calling subscribeNewsletter', async () => {
        const { getByLabelText, getByRole } = render(<Footer />);
        const input = getByLabelText('Correo electrónico para novedades');
        fireEvent.input(input, { target: { value: 'no-es-correo' } });
        fireEvent.submit(input.closest('form')!);

        await waitFor(() => {
            expect(getByRole('alert').textContent).toContain('correo electrónico válido');
        });
        expect(subscribeNewsletter).not.toHaveBeenCalled();
    });

    it('calls subscribeNewsletter reducer and displays confirmation on success', async () => {
        const { getByLabelText, getByRole } = render(<Footer />);
        const input = getByLabelText('Correo electrónico para novedades');
        fireEvent.input(input, { target: { value: '  Dev@VenezuelaJuega.com  ' } });
        fireEvent.submit(input.closest('form')!);

        await waitFor(() => {
            expect(subscribeNewsletter).toHaveBeenCalledWith(
                expect.objectContaining({
                    email: 'dev@venezuelajuega.com',
                    source: 'footer',
                })
            );
            expect(getByRole('status').textContent).toContain('Guardamos tu correo');
        });
    });

    it('preserves typed email and shows error alert when disconnected or reducer fails', async () => {
        mockUseSpacetimeDB.mockReturnValue({
            connection: null,
            isConnected: false,
        });

        const { getByLabelText, getByRole } = render(<Footer />);
        const input = getByLabelText('Correo electrónico para novedades') as HTMLInputElement;
        fireEvent.input(input, { target: { value: 'hola@estudio.ve' } });
        fireEvent.submit(input.closest('form')!);

        await waitFor(() => {
            expect(getByRole('alert').textContent).toContain('Conectando con el servidor');
        });
        expect(input.value).toBe('hola@estudio.ve');
    });
});
