// @vitest-environment happy-dom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, fireEvent, cleanup, waitFor, act } from '@testing-library/preact';
import {
    ToastProvider,
    useToast,
    formatFormErrorMessage,
} from '@/common/components/ui/Toast';

const ToastTrigger = ({ onAction }: { onAction?: () => void }) => {
    const toast = useToast();
    return (
        <div>
            <button
                type="button"
                onClick={() => toast.success('Juego guardado', { title: 'Éxito', duration: 0 })}
            >
                Trigger Success
            </button>
            <button
                type="button"
                onClick={() => toast.error('Falló el servidor', { duration: 0 })}
            >
                Trigger Error
            </button>
            <button
                type="button"
                onClick={() =>
                    toast.warning('Falta el título', {
                        title: 'Requisitos',
                        duration: 0,
                        action: onAction ? { label: 'Ir al campo', onClick: onAction } : undefined,
                    })
                }
            >
                Trigger Warning
            </button>
            <button
                type="button"
                onClick={() => toast.info('Auto cierra', { duration: 200 })}
            >
                Trigger Auto
            </button>
        </div>
    );
};

describe('Generic Toast system', () => {
    afterEach(() => {
        cleanup();
        vi.useRealTimers();
    });

    it('renders semantic toasts with proper roles and dismisses on close click', async () => {
        const { getByText, getByTestId, queryByTestId, getByLabelText } = render(
            <ToastProvider>
                <ToastTrigger />
            </ToastProvider>
        );

        fireEvent.click(getByText('Trigger Success'));

        const toastEl = getByTestId('vj-toast-success');
        expect(toastEl.getAttribute('role')).toBe('status');
        expect(toastEl.textContent).toContain('Éxito');
        expect(toastEl.textContent).toContain('Juego guardado');

        fireEvent.click(getByLabelText('Cerrar notificación'));
        await waitFor(() => {
            expect(queryByTestId('vj-toast-success')).toBeNull();
        });
    });

    it('deduplicates identical active toasts and runs action callbacks', async () => {
        const onAction = vi.fn();
        const { getByText, getAllByTestId, queryByTestId } = render(
            <ToastProvider>
                <ToastTrigger onAction={onAction} />
            </ToastProvider>
        );

        fireEvent.click(getByText('Trigger Warning'));
        fireEvent.click(getByText('Trigger Warning'));

        expect(getAllByTestId('vj-toast-warning')).toHaveLength(1);

        fireEvent.click(getByText('Ir al campo'));
        expect(onAction).toHaveBeenCalledTimes(1);
        await waitFor(() => {
            expect(queryByTestId('vj-toast-warning')).toBeNull();
        });
    });

    it('dismisses the latest toast when pressing Escape', async () => {
        const { getByText, queryByTestId } = render(
            <ToastProvider>
                <ToastTrigger />
            </ToastProvider>
        );

        fireEvent.click(getByText('Trigger Error'));
        expect(queryByTestId('vj-toast-error')).not.toBeNull();

        fireEvent.keyDown(document, { key: 'Escape' });
        await waitFor(() => {
            expect(queryByTestId('vj-toast-error')).toBeNull();
        });
    });

    it('auto-dismisses after duration expires', async () => {
        vi.useFakeTimers();
        const { getByText, queryByTestId } = render(
            <ToastProvider>
                <ToastTrigger />
            </ToastProvider>
        );

        fireEvent.click(getByText('Trigger Auto'));
        expect(queryByTestId('vj-toast-info')).not.toBeNull();

        act(() => {
            vi.advanceTimersByTime(250);
        });

        expect(queryByTestId('vj-toast-info')).toBeNull();
    });

    it('provides a safe no-op fallback when rendered outside ToastProvider', () => {
        const { getByText } = render(<ToastTrigger />);
        expect(() => fireEvent.click(getByText('Trigger Success'))).not.toThrow();
    });

    it('cleans SpacetimeDB SenderError prefix via formatFormErrorMessage', () => {
        expect(
            formatFormErrorMessage(new Error('SenderError: Ya tienes 10 envíos pendientes.'))
        ).toBe('Ya tienes 10 envíos pendientes.');
        expect(formatFormErrorMessage(null, 'Error genérico')).toBe('Error genérico');
    });
});
