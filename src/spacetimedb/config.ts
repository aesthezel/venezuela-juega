/**
 * SpacetimeDB Client Configuration
 * To update these values, check your .env/env.local or update here.
 */
const rawUri = import.meta.env.VITE_SPACETIMEDB_URI || 'ws://localhost:3000';

// Automatically upgrade ws:// to wss:// if the current page is HTTPS, 
// strictly for remote hosts (not localhost).
export const SPACETIMEDB_URI = (
    typeof window !== 'undefined' && 
    window.location.protocol === 'https:' && 
    rawUri.startsWith('ws://') && 
    !rawUri.includes('localhost')
) ? rawUri.replace('ws://', 'wss://') : rawUri;

export const MODULE_NAME = import.meta.env.VITE_SPACETIMEDB_MODULE_NAME || 'venezuela-juega';
export const AUTH_TOKEN_KEY = 'spacetimedb_auth_token'; // Local storage cache key

/**
 * SpacetimeAuth (OIDC) Client Configuration
 */
export const SPACETIMEAUTH_AUTHORITY = (
    import.meta.env.VITE_SPACETIMEAUTH_AUTHORITY || 'https://auth.spacetimedb.com/oidc'
).trim();

export const SPACETIMEAUTH_CLIENT_ID = (
    import.meta.env.VITE_SPACETIMEAUTH_CLIENT_ID || ''
).trim();

export const SPACETIMEAUTH_REDIRECT_URI = (
    import.meta.env.VITE_SPACETIMEAUTH_REDIRECT_URI ||
    (typeof window !== 'undefined' ? `${window.location.origin}/auth/callback` : '')
).trim();

export const SPACETIMEAUTH_SILENT_REDIRECT_URI = (
    import.meta.env.VITE_SPACETIMEAUTH_SILENT_REDIRECT_URI ||
    (typeof window !== 'undefined' ? `${window.location.origin}/auth/silent-callback` : '')
).trim();

export const SPACETIMEAUTH_POST_LOGOUT_REDIRECT_URI = (
    import.meta.env.VITE_SPACETIMEAUTH_POST_LOGOUT_REDIRECT_URI ||
    (typeof window !== 'undefined' ? `${window.location.origin}/` : '')
).trim();

export const AUTH_SESSION_MIN_RETENTION_DAYS = 7;
export const AUTH_SESSION_MIN_RETENTION_MS =
    AUTH_SESSION_MIN_RETENTION_DAYS * 24 * 60 * 60 * 1000;

export const isSpacetimeAuthConfigured = Boolean(SPACETIMEAUTH_CLIENT_ID);


