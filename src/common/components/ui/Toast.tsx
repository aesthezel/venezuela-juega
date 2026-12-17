import { createContext, type ComponentChildren } from 'preact';
import { createPortal } from 'preact/compat';
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faCircleCheck,
    faCircleExclamation,
    faCircleInfo,
    faTriangleExclamation,
    faXmark,
} from '@fortawesome/free-solid-svg-icons';

export type ToastVariant = 'success' | 'error' | 'warning' | 'info';

export interface ToastAction {
    label: string;
    onClick: () => void;
}

export interface ToastOptions {
    id?: string;
    title?: string;
    message: string;
    variant?: ToastVariant;
    /** Duration in ms before auto-dismiss. Pass 0 to persist until manually dismissed. */
    duration?: number;
    action?: ToastAction;
}

export interface ToastItem {
    id: string;
    title?: string;
    message: string;
    variant: ToastVariant;
    duration: number;
    action?: ToastAction;
    createdAt: number;
}

export type ToastShortcutOptions = Omit<ToastOptions, 'message' | 'variant'>;

export interface ToastContextValue {
    toasts: ToastItem[];
    show: (options: ToastOptions) => string;
    success: (message: string, options?: ToastShortcutOptions) => string;
    error: (message: string, options?: ToastShortcutOptions) => string;
    warning: (message: string, options?: ToastShortcutOptions) => string;
    info: (message: string, options?: ToastShortcutOptions) => string;
    dismiss: (id: string) => void;
    clear: () => void;
}

const DEFAULT_DURATIONS: Record<ToastVariant, number> = {
    success: 4500,
    info: 4500,
    warning: 6000,
    error: 6500,
};

const MAX_VISIBLE_TOASTS = 4;

const VARIANT_STYLES: Record<
    ToastVariant,
    {
        icon: typeof faCircleCheck;
        accentBar: string;
        border: string;
        iconBox: string;
        titleColor: string;
        progressColor: string;
        actionBtn: string;
        role: 'status' | 'alert';
        ariaLive: 'polite' | 'assertive';
        defaultTitle: string;
    }
> = {
    success: {
        icon: faCircleCheck,
        accentBar: 'bg-vj-lime',
        border: 'border-vj-lime/45',
        iconBox: 'bg-vj-lime/15 border-vj-lime/40 text-vj-lime',
        titleColor: 'text-vj-lime',
        progressColor: 'bg-vj-lime/80',
        actionBtn: 'border-vj-lime/45 bg-vj-lime/15 text-vj-lime hover:bg-vj-lime hover:text-vj-ink',
        role: 'status',
        ariaLive: 'polite',
        defaultTitle: 'Listo',
    },
    error: {
        icon: faCircleExclamation,
        accentBar: 'bg-vj-red',
        border: 'border-vj-red/55',
        iconBox: 'bg-vj-red/15 border-vj-red/45 text-[#FF8A95]',
        titleColor: 'text-[#FF8A95]',
        progressColor: 'bg-vj-red/85',
        actionBtn: 'border-vj-red/50 bg-vj-red/15 text-[#FF8A95] hover:bg-vj-red hover:text-vj-ink',
        role: 'alert',
        ariaLive: 'assertive',
        defaultTitle: 'Ocurrió un error',
    },
    warning: {
        icon: faTriangleExclamation,
        accentBar: 'bg-vj-yellow',
        border: 'border-vj-yellow/50',
        iconBox: 'bg-vj-yellow/15 border-vj-yellow/40 text-vj-yellow',
        titleColor: 'text-vj-yellow',
        progressColor: 'bg-vj-yellow/85',
        actionBtn: 'border-vj-yellow/45 bg-vj-yellow/15 text-vj-yellow hover:bg-vj-yellow hover:text-vj-ink',
        role: 'alert',
        ariaLive: 'assertive',
        defaultTitle: 'Revisa los datos',
    },
    info: {
        icon: faCircleInfo,
        accentBar: 'bg-vj-cyan',
        border: 'border-vj-cyan/45',
        iconBox: 'bg-vj-cyan/15 border-vj-cyan/40 text-vj-cyan',
        titleColor: 'text-vj-cyan',
        progressColor: 'bg-vj-cyan/80',
        actionBtn: 'border-vj-cyan/45 bg-vj-cyan/15 text-vj-cyan hover:bg-vj-cyan hover:text-vj-ink',
        role: 'status',
        ariaLive: 'polite',
        defaultTitle: 'Aviso',
    },
};

const NOOP_TOAST_CONTEXT: ToastContextValue = {
    toasts: [],
    show: () => '',
    success: () => '',
    error: () => '',
    warning: () => '',
    info: () => '',
    dismiss: () => {},
    clear: () => {},
};

const ToastContext = createContext<ToastContextValue>(NOOP_TOAST_CONTEXT);

interface ToastCardProps {
    item: ToastItem;
    onDismiss: (id: string) => void;
}

const ToastCard = ({ item, onDismiss }: ToastCardProps) => {
    const style = VARIANT_STYLES[item.variant];
    const [paused, setPaused] = useState(false);
    const remainingRef = useRef<number>(item.duration);
    const startedAtRef = useRef<number>(Date.now());

    useEffect(() => {
        remainingRef.current = item.duration;
        startedAtRef.current = Date.now();
    }, [item.id, item.createdAt, item.duration]);

    useEffect(() => {
        if (item.duration <= 0) return;
        if (paused) return;

        startedAtRef.current = Date.now();
        const timer = window.setTimeout(() => {
            onDismiss(item.id);
        }, Math.max(0, remainingRef.current));

        return () => {
            window.clearTimeout(timer);
            const elapsed = Date.now() - startedAtRef.current;
            remainingRef.current = Math.max(0, remainingRef.current - elapsed);
        };
    }, [item.id, item.createdAt, item.duration, paused, onDismiss]);

    return (
        <div
            data-testid={`vj-toast-${item.variant}`}
            role={style.role}
            aria-live={style.ariaLive}
            aria-atomic="true"
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onFocusIn={() => setPaused(true)}
            onFocusOut={() => setPaused(false)}
            className={`pointer-events-auto relative overflow-hidden rounded-vj border ${style.border} bg-vj-surface/95 backdrop-blur-xl shadow-[0_18px_50px_rgba(0,0,0,0.65)] animate-fade-in-fast motion-reduce:animate-none`}
        >
            {/* Left semantic accent bar */}
            <div className={`absolute inset-y-0 left-0 w-1 ${style.accentBar}`} aria-hidden="true" />

            <div className="flex items-start gap-3 pl-4 pr-2.5 py-3">
                <span
                    className={`mt-0.5 w-8 h-8 rounded-vj-sm border flex items-center justify-center flex-shrink-0 ${style.iconBox}`}
                    aria-hidden="true"
                >
                    <FontAwesomeIcon icon={style.icon} className="text-sm" />
                </span>

                <div className="min-w-0 flex-1 space-y-1">
                    <p className={`text-xs font-black uppercase tracking-wider leading-tight ${style.titleColor}`}>
                        {item.title || style.defaultTitle}
                    </p>
                    <p className="text-xs sm:text-[13px] font-medium text-vj-text leading-snug break-words">
                        {item.message}
                    </p>
                    {item.action && (
                        <div className="pt-1">
                            <button
                                type="button"
                                onClick={() => {
                                    item.action?.onClick();
                                    onDismiss(item.id);
                                }}
                                className={`inline-flex items-center min-h-[30px] px-2.5 rounded-vj-sm border text-xs font-black uppercase tracking-wider transition-colors cursor-pointer ${style.actionBtn}`}
                            >
                                {item.action.label}
                            </button>
                        </div>
                    )}
                </div>

                <button
                    type="button"
                    onClick={() => onDismiss(item.id)}
                    aria-label="Cerrar notificación"
                    className="vj-hit-44 w-8 h-8 rounded-vj-sm flex items-center justify-center text-vj-muted hover:text-vj-text hover:bg-vj-surface-2 transition-colors flex-shrink-0 cursor-pointer"
                >
                    <FontAwesomeIcon icon={faXmark} className="text-xs" aria-hidden="true" />
                </button>
            </div>
        </div>
    );
};

export interface ToastProviderProps {
    children: ComponentChildren;
}

let toastCounter = 0;

export const ToastProvider = ({ children }: ToastProviderProps) => {
    const [toasts, setToasts] = useState<ToastItem[]>([]);

    const dismiss = useCallback((id: string) => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
    }, []);

    const clear = useCallback(() => {
        setToasts([]);
    }, []);

    const show = useCallback((options: ToastOptions): string => {
        const variant: ToastVariant = options.variant ?? 'info';
        const duration =
            typeof options.duration === 'number' ? options.duration : DEFAULT_DURATIONS[variant];
        const now = Date.now();
        const id = options.id ?? `vj-toast-${++toastCounter}-${now}`;

        setToasts((prev) => {
            // Deduplicate identical active toast (same variant, title, and message) by refreshing it
            const existingIdx = prev.findIndex(
                (t) =>
                    (options.id && t.id === options.id) ||
                    (t.variant === variant &&
                        t.message === options.message &&
                        (t.title ?? '') === (options.title ?? ''))
            );

            const nextItem: ToastItem = {
                id: existingIdx >= 0 ? prev[existingIdx].id : id,
                title: options.title,
                message: options.message,
                variant,
                duration,
                action: options.action,
                createdAt: now,
            };

            if (existingIdx >= 0) {
                const copy = [...prev];
                copy[existingIdx] = nextItem;
                return copy;
            }

            const next = [...prev, nextItem];
            if (next.length > MAX_VISIBLE_TOASTS) {
                return next.slice(next.length - MAX_VISIBLE_TOASTS);
            }
            return next;
        });

        return id;
    }, []);

    const success = useCallback(
        (message: string, options?: ToastShortcutOptions) =>
            show({ ...options, message, variant: 'success' }),
        [show]
    );
    const error = useCallback(
        (message: string, options?: ToastShortcutOptions) =>
            show({ ...options, message, variant: 'error' }),
        [show]
    );
    const warning = useCallback(
        (message: string, options?: ToastShortcutOptions) =>
            show({ ...options, message, variant: 'warning' }),
        [show]
    );
    const info = useCallback(
        (message: string, options?: ToastShortcutOptions) =>
            show({ ...options, message, variant: 'info' }),
        [show]
    );

    // Escape dismisses the latest toast
    useEffect(() => {
        if (toasts.length === 0) return;
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setToasts((prev) => prev.slice(0, -1));
            }
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [toasts.length]);

    const contextValue = useMemo<ToastContextValue>(
        () => ({
            toasts,
            show,
            success,
            error,
            warning,
            info,
            dismiss,
            clear,
        }),
        [toasts, show, success, error, warning, info, dismiss, clear]
    );

    const viewport =
        toasts.length > 0 ? (
            <div
                data-testid="vj-toast-viewport"
                aria-label="Notificaciones"
                className="pointer-events-none fixed top-[88px] left-4 right-4 sm:left-auto sm:right-4 z-[120] flex flex-col gap-2.5 sm:w-[min(400px,calc(100vw-2rem))]"
            >
                {toasts.map((item) => (
                    <ToastCard key={item.id} item={item} onDismiss={dismiss} />
                ))}
            </div>
        ) : null;

    return (
        <ToastContext.Provider value={contextValue}>
            {children}
            {viewport && typeof document !== 'undefined'
                ? createPortal(viewport, document.body)
                : viewport}
        </ToastContext.Provider>
    );
};

export const useToast = (): ToastContextValue => useContext(ToastContext);

/** Strips SpacetimeDB SenderError prefix for user-friendly error messages. */
export function formatFormErrorMessage(err: unknown, fallback = 'Ocurrió un error inesperado. Inténtalo de nuevo.'): string {
    const raw = err instanceof Error ? err.message : typeof err === 'string' ? err : '';
    const cleaned = raw.replace(/^SenderError:\s*/i, '').trim();
    return cleaned || fallback;
}
