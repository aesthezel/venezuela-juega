// ── common/hooks/index.ts ─────────────────────────────────────────────────
// Hooks globales reutilizables en toda la aplicación.
// El alias @/hooks apunta aquí.

export * from './useDebounce';
export * from './useGamesData';
export * from './useMetadata';
export * from './FireflyContext';
export * from './useMeasure';
export * from './useTextLayout';
export * from './useDevelopers';
export * from './useSwipeGesture';
export { useToast, ToastProvider, formatFormErrorMessage } from '@/common/components/ui/Toast';

// Re-export de hooks de features para backward compat
// (antes vivían en src/hooks junto a los hooks globales)
export * from '@/features/catalog/hooks';
