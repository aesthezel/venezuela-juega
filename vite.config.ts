import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import tailwindcss from '@tailwindcss/vite';
import { resolve } from 'path';

import fs from 'fs';

function catalogApiDevPlugin(): import('vite').Plugin {
    const serveSnapshot = (filePath: string, res: any) => {
        if (fs.existsSync(filePath)) {
            const data = fs.readFileSync(filePath, 'utf-8');
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600');
            res.end(data);
            return true;
        }
        return false;
    };

    return {
        name: 'catalog-api-dev-middleware',
        configureServer(server) {
            server.middlewares.use((req, res, next) => {
                if (req.url?.startsWith('/api/catalog')) {
                    const snap = resolve(__dirname, './public/data/games.json');
                    if (serveSnapshot(snap, res)) return;
                }
                if (req.url?.startsWith('/api/jams')) {
                    const snap = resolve(__dirname, './public/data/jams.json');
                    if (serveSnapshot(snap, res)) return;
                }
                next();
            });
        },
        configurePreviewServer(server) {
            server.middlewares.use((req, res, next) => {
                if (req.url?.startsWith('/api/catalog')) {
                    const snap = resolve(__dirname, './dist/data/games.json');
                    if (serveSnapshot(snap, res)) return;
                }
                if (req.url?.startsWith('/api/jams')) {
                    const snap = resolve(__dirname, './dist/data/jams.json');
                    if (serveSnapshot(snap, res)) return;
                }
                next();
            });
        }
    };
}

export default defineConfig({
    base: '/',
    plugins: [
        preact(),
        tailwindcss(),
        catalogApiDevPlugin(),
    ],
    resolve: {
        alias: [
            // ── Nueva arquitectura (más específicos primero) ──────────────────
            { find: '@/common', replacement: resolve(__dirname, './src/common') },
            { find: '@/features', replacement: resolve(__dirname, './src/features') },
            // ── Backward compat (apuntan a nueva ubicación) ───────────────────
            { find: '@/components', replacement: resolve(__dirname, './src/common/components') },
            { find: '@/hooks', replacement: resolve(__dirname, './src/common/hooks') },
            // ── Alias raíz (siempre al final) ─────────────────────────────────
            { find: '@', replacement: resolve(__dirname, './src') },
            // ── Compat Preact ↔ React ─────────────────────────────────────────
            { find: 'react-dom/test-utils', replacement: 'preact/test-utils' },
            { find: 'react-dom', replacement: 'preact/compat' },
            { find: 'react', replacement: 'preact/compat' },
        ],
    },
    build: {
        // Raise limit to 600KB to silence remaining warnings after splitting
        chunkSizeWarningLimit: 600,
        rollupOptions: {
            output: {
                manualChunks(id: string) {
                    const normalizedId = id.replace(/\\/g, '/');
                    // ── Charts library (Apache ECharts + ZRender) ────────────
                    // Scope strictly to node_modules so app files like echartsSetup.ts
                    // (which imports shared enums from @/types) never pull ECharts into
                    // the entry chunk via Rollup cross-chunk imports.
                    if (
                        normalizedId.includes('/node_modules/echarts/') ||
                        normalizedId.includes('/node_modules/zrender/')
                    ) {
                        return 'charts';
                    }
                    // ── GSAP animation engine ─────────────────────────────────
                    if (normalizedId.includes('/node_modules/gsap/')) {
                        return 'gsap';
                    }
                    // Note: Let Rollup split FontAwesome icons, PapaParse, and
                    // SpacetimeDB bindings into their own natural lazy chunks instead
                    // of forcing manualChunks that can trap shared CJS helpers into
                    // preloaded entry dependencies.
                    // ── Preact ecosystem (signals, compat, router) ────────────
                    if (
                        normalizedId.includes('/node_modules/preact/') ||
                        normalizedId.includes('/node_modules/@preact/')
                    ) {
                        return 'preact';
                    }
                    // ── SpacetimeAuth OIDC client ─────────────────────────────
                    if (normalizedId.includes('/node_modules/oidc-client-ts/')) {
                        return 'oidc';
                    }
                },
            },
        },
    },
});