// ── common/components/ui ─────────────────────────────────────────────────
// Primitivos de UI reutilizables en cualquier parte del proyecto
export { default as LoadingSpinner } from './LoadingSpinner';
export { default as Modal } from './Modal';
export { default as StatusBadge } from './StatusBadge';
export { default as BackButton } from './BackButton';
export { default as PageTransition } from './PageTransition';
export { default as ScrollToTop } from './ScrollToTop';
export { default as StoreButton } from './StoreButton';
export {
    ToastProvider,
    useToast,
    formatFormErrorMessage,
    type ToastVariant,
    type ToastAction,
    type ToastOptions,
    type ToastItem,
    type ToastShortcutOptions,
    type ToastContextValue,
} from './Toast';
