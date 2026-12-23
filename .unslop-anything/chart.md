# Chart

Stack: Preact 10, Vite 6, Tailwind CSS 4, daisyUI 5, TypeScript 5.8, SpacetimeDB 2.17, ECharts 6, GSAP 3, Three.js 0.187
Platforms: web (responsive mobile 375px to desktop 1920px, dark-first)
Visits: on

## Top tasks
1. Explorar y filtrar videojuegos hechos en Venezuela (`/`, `/games`, `/game/:slug`).
2. Consultar lanzamientos, Game Jams y estadísticas de la industria (`/calendar`, `/jams`, `/charts`).
3. Publicar o editar juegos, perfil de estudio, blog y streams (`/add-game`, `/developer/:slug`, `/blog`, `/streams`, `/profile`).

## Users and context
Jugadores, curiosos, prensa y desarrolladores de videojuegos en Venezuela (móvil ocasional y escritorio de trabajo).

## Brand
- Color: rampa grafito neutra (`#0E0F12`, `#141519`, `#1A1B21`, `#23252D`, `#2E313B`), texto (`#EDEDEF`, `#A1A3AD`, `#9498A6`), tinta oscura (`#111216`), amarillo de marca `#FFD02B` como único acento de chrome y tokens semánticos (`#4CC38A`, `#F0656A`, `#5CA9E6`, `#3B72E6`, `#B56AA6`).
- Type: `Instrument Sans` (400, 500, 600) para interfaz y `IBM Plex Mono` (400, 500) con `tabular-nums` para cifras, fechas y metadatos.
- Keep: logo blanco con barrido tricolor (`.vj-logo-sweep`), franja tricolor de 2–3px (`#FFD02B` / `#3B72E6` / `#E5484D`) como firma en `Footer` y `HomeAboutBand`, luciérnaga mascota (`Firefly.tsx`), emojis en chat/reacciones de streams (`Twemoji Country Flags` + `emoji-picker`), textura física 3D en `GameCase3DScene.ts` y gradientes de series en ECharts.
- Style: custom graphite/ink editorial archive (none of the built-in presets), 2026-12-22.

## Accepted
- `glow-shadow` / `decorative-pulse` / `animate-layout` en `src/common/components/firefly/Firefly.tsx` y `src/styles/global.css` (`.vj-firefly-glow`): efecto de marca de la luciérnaga mascota, con fallback `prefers-reduced-motion`.
- `slop-gradient` en `src/features/charts/components/*.tsx` (`createLinearGradient`): rellenos de área y barras dentro de gráficas ECharts.
- `clickable-div` en backdrops de modales (`HeaderSearch.tsx`, `ClaimAuthorshipModal.tsx`, `StudioProfileEditorModal.tsx`, `ScreenshotLightbox.tsx`, `PatchNotesModal.tsx`): cierre al hacer clic fuera, siempre acompañado de botón visible y tecla `Escape`.
- `status-dot` en indicadores en vivo (`Header.tsx`, `HomeLiveStreamsSection.tsx`, `StreamsHeroSlider.tsx`, `StreamPlayer.tsx`, `JamListPage.tsx`) y leyendas de color (`HomeMetricsSection.tsx`, gráficas): respaldados por texto visible o `aria-label`.
- `focus-removed` en `.vj-search-shell input:focus-visible` (`src/styles/global.css`): el anillo de foco se dibuja en el contenedor padre `.vj-search-shell:has(input:focus-visible)`.
- `GameCase3DScene.ts`: canvas de caja física 3D en Three.js (no es chrome de UI).
- `placeholder-label` en `BlogBlockEditor.tsx`: todos los inputs tienen `<label htmlFor>` asociado.

## Off limits
- Contratos de pruebas y arquitectura: `promoBannersConfig.ts` (`getContrastTextColor`), `readVjChartPalette()` en `echartsSetup.ts`, `export const parseDate` en `CalendarPage.tsx`, y la reactividad/suscripciones de SpacetimeDB (`useSiteConfig`, `siteSections`, stale-while-reconnecting).
