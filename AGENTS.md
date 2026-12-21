# Agent Instructions

## Package Manager
Use **npm**: `npm install`, `npm run dev`, `npm run build`

## File-Scoped Commands
| Task | Command |
|------|---------|
| Typecheck | `npx tsc --noEmit path/to/file.ts` |
| Test | `npx vitest run path/to/file.test.ts` |
| Lint | `npx eslint path/to/file.ts` |

## SpacetimeDB Rules
Follow the canonical rules for database logic and client SDK:
- **General Rules:** See [.agents/rules/spacetimedb.md](.agents/rules/spacetimedb.md)
- **TypeScript SDK:** See [.agents/rules/spacetimedb-typescript.md](.agents/rules/spacetimedb-typescript.md)
- **Auth & Silent Login Rules:** See [.agents/rules/spacetimeauth-session.md](.agents/rules/spacetimeauth-session.md) (architecture doc: [docs/frontend/spacetimeauth-sessions.md](docs/frontend/spacetimeauth-sessions.md))

### Reactividad Estable y Reconexión (Obligatorio en Frontend y Backoffice)
Para evitar desmontajes de rutas o reinicios de formularios ante eventos de SpacetimeDB o renovaciones OIDC:
1. **Conexión ligada al `sub` (no al JWT crudo):** El `useEffect` que abre/cierra el WebSocket debe depender de `authSessionSub` (`authUser?.sub`), nunca del `id_token` crudo. El token más reciente vive en `authTokenRef.current`; así un *silent token renew* nunca desconecta el socket ni desmonta la UI.
2. **Stale-While-Reconnecting:** Ante un `onDisconnect` / `onConnectError` transitorio, NO limpiar `isSiteConfigLoaded`, `siteConfigMap`, `myPermissions`, `myRoles`, `myPublicProfile` ni `data` (en Backoffice `AuthGate` mantiene `{children}` montado cuando `hasSyncedOnce === true` y muestra un aviso flotante no bloqueante). Solo limpiar estado de sesión cuando cambia el `sub` (login/logout explícito).
3. **Listeners por dominio + Igualdad estructural:** Cada tabla o dominio debe tener su propio callback/RAF (`onPermissionsEvt`, `onSiteConfigEvt`, `onPublicProfileEvt`, `applyDirtyTables`) y devolver la referencia `prev` en `setState` si el contenido no cambió, evitando re-renders en cascada.
4. **Hooks de features:** Los hooks que leen tablas de SpacetimeDB (ej. `usePatchNotes`) no deben vaciar su estado local (`setItems([])`) durante reconexiones transitorias (`!isConnected`).

## Key Conventions
- **Framework**: Preact with hooks (useState, useEffect, useMemo)
- **Styling**: Tailwind CSS (loaded via CDN, use utility classes)
- **Data Source**: Fetches from Google Spreadsheets via Papa Parse
- **Shared States**: Use `src/types.ts` for unified models
- **Tests**: Use `vitest` + `Testing Library for Preact` in `test/` directory

<!-- CODEGRAPH_START -->
## CodeGraph

This project has a CodeGraph MCP server (`codegraph_*` tools) configured. CodeGraph is a tree-sitter-parsed knowledge graph of every symbol, edge, and file. Reads are sub-millisecond and return structural information grep cannot.

### When to prefer codegraph over native search

Use codegraph for **structural** questions — what calls what, what would break, where is X defined, what is X's signature. Use native grep/read only for **literal text** queries (string contents, comments, log messages) or after you already have a specific file open.

| Question | Tool |
|---|---|
| "Where is X defined?" / "Find symbol named X" | `codegraph_search` |
| "What calls function Y?" | `codegraph_callers` |
| "What does Y call?" | `codegraph_callees` |
| "What would break if I changed Z?" | `codegraph_impact` |
| "Show me Y's signature / source / docstring" | `codegraph_node` |
| "Give me focused context for a task/area" | `codegraph_context` |
| "Survey an unfamiliar module/topic" | `codegraph_explore` |
| "What files exist under path/" | `codegraph_files` |
| "Is the index healthy?" | `codegraph_status` |

### Rules of thumb

- **Trust codegraph results.** They come from a full AST parse. Do NOT re-verify them with grep — that's slower, less accurate, and wastes context.
- **Don't grep first** when looking up a symbol by name. `codegraph_search` is faster and returns kind + location + signature in one call.
- **Don't chain `codegraph_search` + `codegraph_node`** when you just want context — `codegraph_context` is one call.
- **`codegraph_explore` is the heavy hitter** for unfamiliar areas — it returns full source from all relevant files in one call, but is token-heavy. If your harness supports parallel subagents (e.g., Claude Code's Task tool), spawn one for explore-class questions to keep main session context clean.
- **Index lag**: the file watcher debounces ~500ms behind writes; don't re-query immediately after editing a file in the same turn.

### If `.codegraph/` doesn't exist

The MCP server returns "not initialized." Ask the user: *"I notice this project doesn't have CodeGraph initialized. Want me to run `codegraph init -i` to build the index?"*
<!-- CODEGRAPH_END -->
