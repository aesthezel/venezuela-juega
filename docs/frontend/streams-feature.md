# Feature de Streams, Esports e Interactividad en Vivo

Este documento detalla la implementación actual del frontend para la sección de **Streams** (`/streams` y `/streams/:streamSlug`), la matriz de compatibilidad con el resto de **Venezuela Juega**, y el diseño técnico propuesto para el backend futuro en **SpacetimeDB**.

---

## 1. Visión General y Casos de Uso

La feature de Streams centraliza transmisiones en vivo, grabaciones (VODs) y clips de **YouTube, Twitch y Kick** dentro de Venezuela Juega, cubriendo cinco objetivos principales:

1. **Streams variados de la comunidad**: Gameplays de videojuegos venezolanos, sesiones de desarrollo (*GameDev / Devlogs*), transmisiones de *Game Jams*, podcasts y variedad.
2. **Torneos Esports en vivo**: Escenario preparado con HUD competitivo (nombre del torneo, juego, fase, enfrentamiento actual, bolsa de premios y enlace a bracket).
3. **Sistema de Highlighted Streams**: Un escenario principal arriba del pliegue acompañado por un riel conmutador (*Highlighted Streams*) que permite priorizar transmisiones oficiales o destacadas por curaduría.
4. **Co-Streams Multi-POV (2 streamers simultáneos)**: Sala compartida donde dos creadores que juegan el mismo título o evento se enlazan para que el espectador vea ambas perspectivas en paralelo cumpliendo las políticas de Twitch, YouTube y Kick.
5. **Integración futura con Perfiles y Rol Streamer**: Capacidad de asignar el rol `streamer` o `esports_organizer` a usuarios de Venezuela Juega para que registren la URL de su canal y aparezcan automáticamente en el directorio cuando estén en vivo.
6. **Interactividad Streamer ↔ Comunidad vía SpacetimeDB**: Reacciones flotantes con emojis en tiempo real (en carril externo seguro), medidor cooperativo de *Hype*, encuestas en vivo, preguntas Q&A votadas y watch-party con presencia real.

---

## 2. Qué se Implementó en Frontend (Estado Actual)

El frontend opera actualmente en **modo vista previa autocontenido** (sin requerir aún cambios en el módulo backend de SpacetimeDB ni regeneración de `module_bindings`), permitiendo probar URLs reales de YouTube, Twitch y Kick desde hoy.

### 2.1 Estructura de Archivos

```text
src/features/streams/
├── types.ts                        # Modelos, categorías, reacciones, Co-Stream, permisos y roles
├── urlParser.ts                    # Parser/validador multi-plataforma (YouTube, Twitch, Kick)
├── mockStreams.ts                  # Dataset + presets Co-Stream (PREVIEW_COSTREAMS) + localStorage
├── hooks/
│   ├── useStreamsFeed.ts           # Estado del feed, destacados y CRUD en sesión local
│   ├── useStreamReactions.ts       # Reacciones flotantes, Hype Meter y votación en encuestas
│   └── index.ts
├── components/
│   ├── StreamPlatformBadge.tsx     # Badges con tokens stream-youtube / stream-twitch / stream-kick
│   ├── StreamReactionsOverlay.tsx  # Carril externo de burbujas (.vj-reaction-bubble) + barra de emojis
│   ├── StreamPlayer.tsx            # Reproductor 16:9 limpio (sin overlays), Modo Teatro y auto-mute
│   ├── StreamParticipationPanel.tsx# Presencia real (FireflyContext), encuestas, enlaces y chat selector
│   ├── HighlightedStage.tsx        # HUD Esports + escenario individual / dual Co-Stream + presets
│   ├── StreamUrlTester.tsx         # Probador en vivo de URLs + "Añadir como Co-Stream"
│   ├── StreamCard.tsx              # Tarjeta de directorio con "+ Co-Stream", estado y juego vinculado
│   └── index.ts
└── index.ts                        # Barrel público de la feature
```

### 2.2 Puntos de Integración en la Aplicación

| Archivo | Integración implementada |
|---|---|
| [src/pages/StreamsPage.tsx](../../src/pages/StreamsPage.tsx) | Página orquestadora: soporta `/streams`, `/streams/:streamSlug` y deep-links `?url=<url>&coUrl=<url2>` |
| [src/App.tsx](../../src/App.tsx) | Rutas lazy `/streams`, `/streams/` y `/streams/:streamSlug` protegidas por `FeatureRoute` con `allowBeforeConfigLoaded` |
| [src/spacetimedb/useSiteConfig.ts](../../src/spacetimedb/useSiteConfig.ts) | Flag `SITE_FEATURE_FLAGS.STREAMS` (`feature_streams_enabled`) en `FRONTEND_SITE_CONFIG_KEYS` |
| [src/common/components/layout/Header.tsx](../../src/common/components/layout/Header.tsx) | Enlace **Streams** en navegación desktop/móvil y prefetch del chunk de página |
| [src/common/hooks/useMetadata.ts](../../src/common/hooks/useMetadata.ts) | Metadatos SEO (`title`, `description`, OpenGraph) para `/streams` y `/streams/:slug` |
| [src/pages/ProfilePage.tsx](../../src/pages/ProfilePage.tsx) | Botones rápidos `Twitch` y `Kick`, detector `detectStreamUrlsInSocials` con botón **"Probar en Streams"** y etiquetas de permisos futuros |
| [src/common/components/layout/UserProfile.tsx](../../src/common/components/layout/UserProfile.tsx) | Etiquetas visuales para roles `streamer` / `esports_organizer` y permisos `streams_*` |
| [src/styles/global.css](../../src/styles/global.css) | Tokens `@theme` (`--color-stream-youtube`, `--color-stream-twitch`, `--color-stream-kick`) y animación `@keyframes vj-reaction-float` |

### 2.3 Resolución de URLs: YouTube, Twitch y Kick (`urlParser.ts`)

El módulo `parseStreamUrl(rawInput, options)` sanitiza la entrada (bloquea `javascript:`, `data:`, `vbscript:`, `file:` y dominios externos) y genera URLs de reproducción seguras:

| Plataforma | Formatos aceptados | `kind` | ¿Embebible? | Notas técnicas clave |
|---|---|---|---|---|
| **YouTube** | `watch?v=ID`, `youtu.be/ID`, `/live/ID`, `/embed/ID`, `/v/ID` | `live-video` | Sí | Genera `youtube.com/embed/ID` + `youtube.com/live_chat?v=ID&embed_domain=...` |
| **YouTube** | `/shorts/ID` | `vod` | Sí | Genera `youtube.com/embed/ID` sin chat |
| **YouTube** | `/channel/UC...`, `/embed/live_stream?channel=UC...` | `live-channel` | Sí | Usa `youtube.com/embed/live_stream?channel=UC...` |
| **YouTube** | `/@handle`, `/@handle/live` | `channel-handle` | **No (aviso)** | **Limitación de YouTube**: `live_stream?channel=` exige un Channel ID (`UC...`), no acepta `@handle`. El parser explica cómo obtenerlo hoy y el backend lo resolverá automáticamente vía YouTube Data API v3 |
| **Twitch** | `twitch.tv/canal`, `player.twitch.tv/?channel=canal` | `live-channel` | Sí | Exige `parent=<hostname>` limpio (`resolveParentHostname`), sin protocolo ni puerto. Expone chat oscuro opt-in (`/embed/canal/chat?darkpopout`) |
| **Twitch** | `twitch.tv/videos/ID`, `player.twitch.tv/?video=ID` | `vod` | Sí | Usa `player.twitch.tv/?video=ID&parent=...` |
| **Twitch** | `clips.twitch.tv/slug`, `twitch.tv/canal/clip/slug` | `clip` | Sí | Usa `clips.twitch.tv/embed?clip=slug&parent=...` |
| **Kick** | `kick.com/canal`, `player.kick.com/canal` | `live-channel` | Sí | Usa `player.kick.com/canal?autoplay=...&muted=...` y chat en `kick.com/canal/chatroom` |
| **Kick** | `kick.com/canal/videos/id`, `kick.com/canal/clips/id` | `vod` / `clip` | **No (aviso)** | Kick no ofrece iframe oficial estable para VODs/clips externos; muestra CTA directo a Kick |

### 2.4 Funcionalidades Interactivas en Vista Previa

- **Escenario Highlighted, Modo Teatro y Co-Stream**: Layout 12 columnas (`8 + 4`) para un stream o barra dedicada **Co-Stream (2 POVs)** con layouts `50 / 50` y `Enfoque` en desktop, además de pestañas `POV 1 / POV 2` en móvil.
- **Carga diferida de embeds (`isDemoStub`)**: Los ítems de demostración pintan una fachada ligera primero y solo montan el `<iframe>` al pulsar **"Cargar reproductor embed"** (evita bloquear LCP o mostrar players offline de terceros sin acción del usuario). Las URLs probadas por el usuario o abiertas vía `?url=` / `?coUrl=` sí se montan de inmediato.
- **Probador rápido de URLs (`StreamUrlTester`)**: Validación instantánea mientras se escribe, botones de ejemplo, reproducción inmediata en el escenario o como 2.º POV (**"Añadir como Co-Stream"**) y persistencia local en `localStorage` (`vj_streams_local_preview_v1`).
- **Reacciones con emojis (`useStreamReactions`)**: 7 reacciones (`🔥 Hype`, `👏 GG`, `🏆 MVP`, `🇻🇪 VE`, `😂 LOL`, `❤️ Apoyo`, `⚡ Clutch`), burbujas flotantes animadas en GPU dentro de un **carril externo dedicado** (`external-reactions-stage`, fuera del `<iframe>`), medidor de *Hype* con decaimiento gradual y rate-limit de ráfagas en cliente.
- **Presencia real (`FireflyContext`)**: `StreamParticipationPanel` ya consume `useFireflyOverlay()` para mostrar cuántos visitantes reales de Venezuela Juega están conectados en la misma vista, además de ofrecer un selector de chat oficial aislado para POV 1 o POV 2 en Co-Streams.

---

## 3. Cumplimiento con Proveedores de Streaming (Twitch, YouTube y Kick)

Para habilitar reproducción individual o **Co-Stream (múltiples iframes simultáneos)** sin infringir las políticas de desarrolladores ni arriesgar revocación de API keys o bloqueo de embeds, el frontend aplica las siguientes reglas verificadas:

| Regla / Política | Requisito por proveedor | Implementación en Venezuela Juega |
|---|---|---|
| **Tamaño mínimo del player** | **Twitch**: mínimo estricto `400×300 px`.<br>**YouTube**: mínimo absoluto `200×200 px` (recomendado `480×270 px` en 16:9).<br>**Kick**: sin API formal multi-embed, mantener tamaño legible. | En desktop (`>= 1024 px`), Co-Stream usa `50 / 50` (`lg:grid-cols-2`) o `Enfoque` (`xl:grid-cols-[minmax(0,1.45fr)_minmax(420px,1fr)]`) con `lg:min-h-[300px]` en ambos players. |
| **Prohibido cubrir u obstruir iframes** | **Twitch** (*Developer Services Agreement*) y **YouTube** (*API Services Developer Policies*) prohíben colocar overlays DOM sobre el reproductor, controles, anuncios o branding nativo. | `StreamPlayer.tsx` (`data-testid="stream-player-frame"`) mantiene el `<iframe>` 100% libre de overlays; las burbujas de reacciones se reubicaron al carril externo `data-testid="external-reactions-stage"` debajo del reproductor. |
| **Prohibido embeds ocultos / View-botting** | **Twitch**, **YouTube** y **Kick** prohíben mantener iframes ocultos (`display: none` o fuera de pantalla) reproduciendo en segundo plano o inflando métricas. | En móvil (`< 1024 px`), el selector `1 POV por vez` **desmonta** del DOM el `<iframe>` inactivo mediante renderizado condicional (nunca lo oculta por CSS). |
| **Identificación de origen y branding** | **Twitch**: exige parámetro `parent=<hostname>` limpio sobre HTTPS.<br>**YouTube**: exige `Referer` íntegro y conservar logos/controles/anuncios. | `urlParser.ts` inyecta `resolveParentHostname()` en cada iframe de Twitch y `StreamPlayer.tsx` usa `referrerPolicy="strict-origin-when-cross-origin"` sin ocultar controles nativos. |
| **Anti-Steering (*Simulcasting Guidelines*)** | **Twitch** permite streams paralelos o aparecer en agregadores de terceros, pero prohíbe que el streamer promueva en su chat/título/overlay de Twitch enlaces para desviar audiencia fuera de Twitch. | La barra de Co-Stream incluye un recordatorio breve para que el creador comparta el enlace de sala Co-Stream desde redes sociales, Discord o su perfil en Venezuela Juega, nunca como CTA dentro de Twitch. |

---

## 4. Sistema de Co-Stream (Multi-POV y Consentimiento Mutuo)

### 4.1 Capacidades Actuales en Frontend

1. **Presets de Co-Stream en 1 clic**: `PREVIEW_COSTREAMS` en `mockStreams.ts` ofrece salas combinadas listas para probar (ej. *YouTube + Kick* y *Twitch + Twitch*).
2. **Emparejamiento desde el directorio y probador**: cualquier tarjeta en `StreamCard.tsx` expone **`+ Co-Stream`**, y `StreamUrlTester.tsx` permite pegar una URL real y pulsar **"Añadir como Co-Stream"**.
3. **Auto-mute del reproductor secundario e intercambio**: el 2.º stream se parsea con `{ muted: true }` para evitar eco de llamadas de voz y desfase entre plataformas; el botón **"Intercambiar principal"** permuta instantáneamente POV 1 y POV 2.
4. **Enlace compartible de sala**: formato `/streams?url=<canonicalUrl1>&coUrl=<canonicalUrl2>` leído al cargar `StreamsPage.tsx`.
5. **Chat nativo aislado por creador**: en `StreamParticipationPanel.tsx`, el espectador elige abrir el chat oficial (opt-in) de POV 1 o POV 2 sin mezclar mensajes ni hacer scraping.

### 4.2 Diseño Backend Propuesto en SpacetimeDB para Co-Streams

Para llevar el Co-Stream a producción garantizando **consentimiento mutuo** (evitando que un usuario enlace canales sin permiso y mitigando reclamos de derechos/DMCA), se añaden dos tablas ligeras sobre el esquema de la sección 6:

```typescript
// Sala de Co-Stream vinculada a un juego o torneo
export const StreamCostreamRoom = table(
  {
    name: 'stream_costream_room',
    public: true,
    indexes: [
      { name: 'costream_room_host_idx', algorithm: 'btree', columns: ['hostOwnerId'] },
      { name: 'costream_room_status_idx', algorithm: 'btree', columns: ['status'] },
      { name: 'costream_room_game_idx', algorithm: 'btree', columns: ['gameSlug'] },
    ],
  },
  {
    id: t.u64().primaryKey().autoInc(),
    slug: t.string().unique(),
    hostOwnerId: t.identity(),
    title: t.string(),
    gameSlug: t.string(),
    status: t.string(),            // 'active' | 'ended'
    maxMembers: t.u8(),            // 2 por defecto, máx. 4 en Squad/Torneo
    createdAt: t.timestamp(),
    updatedAt: t.timestamp(),
  }
);

// Miembros e invitaciones con consentimiento mutuo
export const StreamCostreamMember = table(
  {
    name: 'stream_costream_member',
    public: true,
    indexes: [
      { name: 'costream_member_room_idx', algorithm: 'btree', columns: ['roomId'] },
      { name: 'costream_member_owner_idx', algorithm: 'btree', columns: ['ownerId'] },
    ],
  },
  {
    memberKey: t.string().primaryKey(), // `${roomId}:${ownerId.toHexString()}`
    roomId: t.u64(),
    streamSessionId: t.u64(),
    ownerId: t.identity(),
    inviteStatus: t.string(),           // 'pending' | 'accepted' | 'declined'
    slotOrder: t.u8(),                  // 0 = POV 1, 1 = POV 2...
    updatedAt: t.timestamp(),
  }
);
```

- **Flujo transaccional (Reducers)**:
  - `create_costream_room({ slug, title, gameSlug, hostStreamSessionId })`: verifica que `ctx.sender` tenga `streams_publish` y sea dueño de `hostStreamSessionId`; inserta la sala y auto-acepta al anfitrión (`slotOrder = 0`).
  - `invite_to_costream({ roomId, targetOwnerId, targetStreamSessionId })`: solo `hostOwnerId` puede invitar; crea fila en `stream_costream_member` con `inviteStatus = 'pending'` (máximo `maxMembers`).
  - `respond_costream_invite({ roomId, accept })`: valida estrictamente que `ctx.sender === ownerId` del registro invitado; actualiza `inviteStatus` a `'accepted'` o `'declined'`. **Solo miembros `'accepted'` se renderizan públicamente en la sala**.
  - `leave_costream_room({ roomId })`: permite a cualquiera de los dos streamers desvincularse al instante (o al anfitrión cerrar la sala).
- **Interactividad unificada por sala**: las suscripciones de `stream_reaction_event`, `stream_poll` y la presencia por ruta (`/streams/:roomSlug`) convergen en el `roomId` para que las comunidades de ambos streamers reaccionen juntas sin romper los iframes de origen.

---

## 5. Compatibilidad e Integración con Otras Secciones

| Sección del sitio | Puntos de sinergia y compatibilidad |
|---|---|
| **Catálogo** (`/`, `/game/:slug`) | `StreamItem.gameSlug` vincula cualquier stream con la ficha del juego nacional en `games.json` (`useGamesData`), abriendo su modal o página de detalle. A futuro, `GameDetailPage` puede mostrar un banner *"En vivo ahora jugando este título"* si existe un `stream_session` activo con ese `gameSlug`. |
| **Perfiles y RBAC** (`/profile`, `UserProfile`) | `ProfilePage` ya detecta enlaces de YouTube/Twitch/Kick en `socialsJson` (usando `detectStreamUrlsInSocials`). Al activar el backend, el permiso `streams_publish` (rol `streamer`) habilitará la pestaña **"Mi Canal de Stream"** en `ProfilePage` para gestionar título, categoría, juego actual y estado en vivo. |
| **Game Jams** (`/jams`, `/jam/:slug`) | `StreamItem.jamSlug` enlaza transmisiones de showcases, aperturas o premiaciones directamente con la página de la Jam. `ActiveJamsBanner` o `JamDetailPage` pueden embeber la transmisión oficial de la Jam durante el evento. |
| **Calendario** (`/calendar`) | `StreamItem.scheduledStartAt` permite proyectar torneos esports y streams programados dentro de `FullCalendar` junto a los lanzamientos de juegos venezolanos. |
| **Blog** (`/blog`) | `BlogContentRenderer` ya soporta bloques `{ type: 'embed', url }`. En el futuro, `StreamPlayer` y `StreamPlatformBadge` pueden promoverse de `src/features/streams/` a `src/common/components/` para que cualquier artículo del blog incruste streams de Twitch/Kick/YouTube usando el mismo parser seguro (siguiendo la regla de `architecture.md`: nada compartido entre features vive dentro de una sola feature). |
| **Luciérnagas (`firefly`) y XP (`profile`)** | El sistema existente de presencia por ruta (`FireflyContext`) mide la audiencia en tiempo real en `/streams`. A futuro puede recompensarse con XP el tiempo de participación en *watch-parties* oficiales o votaciones de encuestas. |
| **Backoffice (`site_config`)** | `SITE_FEATURE_FLAGS.STREAMS` (`feature_streams_enabled`) permite encender/apagar toda la sección desde el Backoffice en caliente. Los roles en `FEATURE_BYPASS_ROLES` (`superadmin`) pueden probarla incluso oculta. |
| **Desarrolladores** (`/developer/:devSlug`) | Permite listar streams o devlogs asociados al estudio/desarrollador cuando su perfil público o juego coincida con transmisiones activas. |

---

## 6. Arquitectura Backend Propuesta en SpacetimeDB

> Esta sección define la lógica a implementar en el módulo servidor de SpacetimeDB (TypeScript SDK) y las reglas obligatorias de `.agents/rules/spacetimedb.md` y `.agents/rules/spacetimedb-typescript.md`.

### 6.1 Reglas Obligatorias de Diseño en SpacetimeDB

- Los **indexes** van en el **primer argumento** de `table({ name, public, indexes }, { ... })`, nunca dentro de la definición de columnas.
- Todos los **nombres de índice** deben ser únicos en todo el módulo.
- Preferir **consultas por índice de una sola columna** o PK (los `.filter()` multi-columna no están soportados).
- Todo reducer debe autenticar al usuario mediante `ctx.sender` (nunca confiar en un `identity` enviado por argumento) y validar permisos/roles en servidor.
- Los timestamps se generan en servidor con `ctx.timestamp`.
- Las llamadas HTTP externas a APIs de Twitch/YouTube/Kick deben hacerse en **Procedures** usando `ctx.withTx(tx => tx.db...)` (los Reducers deben ser estrictamente deterministas).

### 6.2 Tablas Propuestas

```typescript
import { schema, table, t } from 'spacetimedb/server';

// 1. Canal registrado por un usuario con rol Streamer
export const StreamerChannel = table(
  {
    name: 'streamer_channel',
    public: true,
    indexes: [
      { name: 'streamer_channel_owner_idx', algorithm: 'btree', columns: ['ownerId'] },
      { name: 'streamer_channel_platform_idx', algorithm: 'btree', columns: ['platform'] },
    ],
  },
  {
    id: t.u64().primaryKey().autoInc(),
    ownerId: t.identity(),
    platform: t.string(),          // 'youtube' | 'twitch' | 'kick'
    rawUrl: t.string(),
    canonicalUrl: t.string(),
    resolvedChannelId: t.string(), // Ej. Twitch login, Kick slug o YouTube UC...
    displayName: t.string(),
    defaultCategory: t.string(),   // 'esports' | 'venezuelan-games' | ...
    isVerified: t.bool(),
    createdAt: t.timestamp(),
    updatedAt: t.timestamp(),
  }
);

// 2. Sesión de stream (en vivo, programada o destacada)
export const StreamSession = table(
  {
    name: 'stream_session',
    public: true,
    indexes: [
      { name: 'stream_session_slug_idx', algorithm: 'btree', columns: ['slug'] },
      { name: 'stream_session_status_idx', algorithm: 'btree', columns: ['status'] },
      { name: 'stream_session_highlighted_idx', algorithm: 'btree', columns: ['isHighlighted'] },
      { name: 'stream_session_owner_idx', algorithm: 'btree', columns: ['ownerId'] },
    ],
  },
  {
    id: t.u64().primaryKey().autoInc(),
    channelId: t.u64(),
    ownerId: t.identity(),
    slug: t.string().unique(),
    title: t.string(),
    description: t.string(),
    platform: t.string(),
    streamUrl: t.string(),
    category: t.string(),          // StreamCategory
    status: t.string(),            // 'live' | 'scheduled' | 'vod' | 'offline'
    isHighlighted: t.bool(),
    highlightPriority: t.i32(),
    highlightBadge: t.string(),
    gameSlug: t.string(),
    jamSlug: t.string(),
    tournamentJson: t.string(),    // JSON de StreamTournamentMeta o ''
    viewerCount: t.u32(),
    scheduledStartAtMs: t.u64(),
    startedAtMs: t.u64(),
    updatedAt: t.timestamp(),
  }
);

// 3. Ráfagas efímeras de reacciones con emojis (Event Table en SpacetimeDB 2.x)
export const StreamReactionEvent = table(
  {
    name: 'stream_reaction_event',
    public: true,
    event: true,
  },
  {
    streamId: t.u64(),
    senderId: t.identity(),
    emojiKey: t.string(),          // 'fire' | 'clap' | 'trophy' | 've' | 'laugh' | 'heart' | 'clutch'
    createdAt: t.timestamp(),
  }
);

// 4. Totales acumulados por stream (para contadores persistentes)
export const StreamReactionStats = table(
  {
    name: 'stream_reaction_stats',
    public: true,
  },
  {
    streamId: t.u64().primaryKey(),
    countsJson: t.string(),        // Record<ReactionEmojiKey, number>
    totalReactions: t.u64(),
    updatedAt: t.timestamp(),
  }
);

// 5. Encuestas en vivo y votos únicos por identidad
export const StreamPoll = table(
  {
    name: 'stream_poll',
    public: true,
    indexes: [{ name: 'stream_poll_stream_idx', algorithm: 'btree', columns: ['streamId'] }],
  },
  {
    id: t.u64().primaryKey().autoInc(),
    streamId: t.u64(),
    creatorId: t.identity(),
    question: t.string(),
    optionsJson: t.string(),       // [{ id, label, votes }]
    isActive: t.bool(),
    createdAt: t.timestamp(),
  }
);

export const StreamPollVote = table(
  {
    name: 'stream_poll_vote',
    public: true,
    indexes: [{ name: 'stream_poll_vote_poll_idx', algorithm: 'btree', columns: ['pollId'] }],
  },
  {
    voteKey: t.string().primaryKey(), // `${pollId}:${sender.toHexString()}` -> anti-doble-voto
    pollId: t.u64(),
    voterId: t.identity(),
    optionId: t.string(),
    createdAt: t.timestamp(),
  }
);

// 6. Preguntas Q&A de la audiencia al Streamer
export const StreamQuestion = table(
  {
    name: 'stream_question',
    public: true,
    indexes: [{ name: 'stream_question_stream_idx', algorithm: 'btree', columns: ['streamId'] }],
  },
  {
    id: t.u64().primaryKey().autoInc(),
    streamId: t.u64(),
    authorId: t.identity(),
    body: t.string(),
    upvotes: t.u32(),
    status: t.string(),            // 'pending' | 'highlighted' | 'answered' | 'hidden'
    createdAt: t.timestamp(),
  }
);
```

### 6.3 Roles y Permisos RBAC

Aprovechando el sistema existente de `rbac_role`, `my_roles` y `my_permissions`:

- **Roles sugeridos**:
  - `streamer`: Incluye `streams_publish`. Permite registrar canal propio y activar/editar su sesión en vivo.
  - `esports_organizer`: Incluye `streams_publish` y `streams_highlight` (o gestión de torneos). Permite crear transmisiones con `tournamentJson` y solicitar/asignar destacados de torneo.
- **Permisos granulares** (ya mapeados en `src/features/streams/types.ts`, `ProfilePage.tsx` y `UserProfile.tsx`):
  - `streams_publish`
  - `streams_manage_any`
  - `streams_highlight`
  - `streams_moderate_interactions`

### 6.4 Reducers y Procedures Necesarios

1. **Reducers (transaccionales y deterministas)**:
   - `upsert_streamer_channel({ platform, rawUrl, canonicalUrl, resolvedChannelId, displayName, defaultCategory })`: verifica `streams_publish`, valida que la URL pertenezca a YouTube/Twitch/Kick y guarda por `ownerId`.
   - `upsert_stream_session({ channelId, slug, title, description, streamUrl, category, status, gameSlug, jamSlug, tournamentJson, scheduledStartAtMs })`: permite al dueño (`ctx.sender === ownerId`) o `streams_manage_any` publicar o cambiar manualmente su estado ("Estoy en vivo" / "Finalizar stream") como fallback garantizado aunque fallen las APIs externas.
   - `set_stream_highlight({ streamId, isHighlighted, highlightPriority, highlightBadge })`: restringido a `streams_highlight` / `streams_manage_any`.
   - `send_stream_reaction({ streamId, emojiKey })`: valida `emojiKey` contra la lista permitida, aplica cooldown/rate-limit por `ctx.sender` usando `ctx.timestamp`, inserta evento en `stream_reaction_event` e incrementa el agregado en `stream_reaction_stats`.
   - `create_stream_poll({ streamId, question, optionsJson })` y `vote_stream_poll({ pollId, optionId })`: construye `voteKey = "${pollId}:${ctx.sender.toHexString()}"` para garantizar 1 voto por identidad.
   - `submit_stream_question({ streamId, body })` y `moderate_stream_question({ questionId, status })`.

2. **Procedures (HTTP externo + `ctx.withTx`)**:
   - `resolve_youtube_handle_procedure({ channelRowId, handle })`: consulta YouTube Data API v3 (`channels?forHandle=...`) en servidor para resolver `@handle → UC...` y persistir `resolvedChannelId` vía `ctx.withTx`.
   - `sync_live_streams_procedure()`: tarea periódica o bajo demanda que consulta:
     - **Twitch Helix API** (`GET /helix/streams?user_login=...` por lotes de hasta 100 canales) para actualizar `status = 'live'` y `viewerCount`.
     - **Kick API pública / endpoint de canal** para detectar estado en vivo (siempre acompañado del botón manual del streamer en caso de bloqueo Cloudflare en el endpoint externo).
     - **YouTube**: detección de stream activo o uso de `embed/live_stream?channel=UC...`.

### 6.5 Estrategia de Suscripciones en Cliente (Sin Full-Table Scans)

Siguiendo el patrón de optimización de [src/features/blog/hooks/useBlogFeed.ts](../../src/features/blog/hooks/useBlogFeed.ts) y [src/spacetimedb/SpacetimeDBProvider.tsx](../../src/spacetimedb/SpacetimeDBProvider.tsx):

- **Suscripción bajo demanda** dentro de un hook `useStreamsFeed` cuando se monta `StreamsPage` (limpiando listeners, `requestAnimationFrame` batching y `SubscriptionHandle.unsubscribe()` al desmontar).
- **Consultas indexadas para el directorio**:
  - `tables.streamSession.where((r) => r.status.eq('live'))`
  - `tables.streamSession.where((r) => r.status.eq('scheduled'))`
  - `tables.streamSession.where((r) => r.isHighlighted.eq(true))`
- **Consultas acotadas al stream activo en el escenario**:
  - `tables.streamReactionStats.where((r) => r.streamId.eq(activeStreamId))`
  - `tables.streamReactionEvent.where((r) => r.streamId.eq(activeStreamId))` *(solo mientras ese stream está abierto)*
  - `tables.streamPoll.where((r) => r.streamId.eq(activeStreamId))`
  - `tables.streamQuestion.where((r) => r.streamId.eq(activeStreamId))`

### 6.6 Seguridad y Moderación

- **Whitelist estricta de dominios y esquemas**: replicar la validación de `urlParser.ts` en el backend antes de almacenar `rawUrl` / `streamUrl`.
- **CSP (`frame-src`)**: si en el futuro se añade Content-Security-Policy en headers HTTP/meta, incluir `https://www.youtube.com`, `https://www.youtube-nocookie.com`, `https://player.twitch.tv`, `https://clips.twitch.tv`, `https://www.twitch.tv`, `https://player.kick.com` y `https://kick.com`.
- **Anti-spam en interacciones**: cooldown en servidor para `send_stream_reaction`, límite de longitud en `stream_question` y capacidad del streamer/moderador (`streams_moderate_interactions`) para ocultar preguntas o cerrar encuestas.

---

## 7. Hoja de Ruta Recomendada (Fases 1 a 5)

| Fase | Alcance principal | Entregable clave |
|---|---|---|
| **Fase 1 (Completada en Frontend)** | Arquitectura de UI, parser YouTube/Twitch/Kick, escenario Highlighted, HUD Esports, **modo Co-Stream (2 POVs con auto-mute y cumplimiento Twitch/YouTube)**, probador de URLs (`?url=&coUrl=` + `localStorage`), prototipo de reacciones externas/encuestas e integración en `ProfilePage`. | `/streams`, `src/features/streams/`, documentación |
| **Fase 2 — Canales, Co-Stream y RBAC en SpacetimeDB** | Tablas `streamer_channel`, `stream_session`, `stream_costream_room` y `stream_costream_member` (consentimiento mutuo), rol `streamer` / `esports_organizer`, pestaña de gestión en `ProfilePage` y botón manual "Estoy en vivo". | Conexión real de `useStreamsFeed` y salas Co-Stream con `SpacetimeDB` |
| **Fase 3 — Detección Automática + Esports** | Procedures para resolver YouTube `@handle → UC...`, polling batch a Twitch Helix / Kick, y proyección de torneos programados en `/calendar`. | Live status automático y brackets |
| **Fase 4 — Participación en Tiempo Real** | Conectar `useStreamReactions` a `stream_reaction_event`, `stream_poll` y `stream_question`; otorgar XP por participación en *watch-parties* y salas Co-Stream oficiales. | Reacciones multi-usuario sincronizadas y Q&A |
| **Fase 5 — OBS Browser Source & Sinergias** | Ruta minimalista transparente `/streams/:slug/overlay` para que el streamer muestre reacciones flotantes y encuestas de Venezuela Juega directamente dentro de su transmisión en OBS (sin superponer overlays sobre los iframes del sitio), además de badges *"En vivo"* en `GameDetailPage` y `JamDetailPage`. | Overlay OBS y cruce completo con el catálogo |
