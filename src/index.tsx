// Install WebSocket + long-task tracing only in dev or explicit debug builds.
if (import.meta.env.DEV || import.meta.env.VITE_SDB_DEBUG === 'true') {
    void import('@/spacetimedb/debug/sdbTrace');
}
import '@/styles';
import { render } from 'preact';
import App from './App';

// Normalize trailing slash (avoid blank page when route doesn't match '/path/' vs '/path')
// Keep the site base path intact (works for both User/Org pages and Project pages on GH Pages).
(function normalizeTrailingSlash() {
    try {
        const { pathname, search, hash } = window.location;
        // Vite exposes the base at build time (e.g., '/' or '/<repo>/')
        const base = (import.meta as any).env?.BASE_URL || '/';

        // Only strip the trailing slash if:
        // - There is more path than just the base
        // - And it ends with a slash
        // This ensures we don't break '/repo/' base paths on GH Pages.
        if (pathname.length > base.length && pathname.endsWith('/')) {
            const normalized = pathname.replace(/\/+$/, ''); // remove trailing slashes
            const target = normalized + search + hash;
            window.history.replaceState({}, '', target);
        }
    } catch (e) {
        // No-op: normalization is best-effort
    }
})();

const rootElement = document.getElementById('root');
if (!rootElement) {
    throw new Error("Could not find root element to mount to");
}

// Remove the instant-paint splash right before mounting. Preact does not
// guarantee that it clears pre-existing children on the first render, and a
// fixed overlay left behind would cover the whole app.
document.getElementById('boot-splash')?.remove();
render(<App />, rootElement);