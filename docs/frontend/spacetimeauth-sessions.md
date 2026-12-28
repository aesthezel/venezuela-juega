# SpacetimeAuth: Persistencia de Sesión, Silent Login y Recuperación

Este documento detalla la arquitectura de autenticación OIDC (**SpacetimeAuth**) en el frontend de **Venezuela Juega**, diseñada para retener la sesión del usuario en el navegador por **al menos 7 días** y autenticar automáticamente desde caché salvo que el usuario limpie el almacenamiento o cierre sesión explícitamente.

> Reglas obligatorias para cambios de código y agentes: [.agents/rules/spacetimeauth-session.md](../../.agents/rules/spacetimeauth-session.md).

---

## 1. Archivos clave

| Archivo | Responsabilidad |
|---|---|
| `src/spacetimedb/config.ts` | Constantes OIDC (`SPACETIMEAUTH_*`) y retención mínima (`AUTH_SESSION_MIN_RETENTION_DAYS = 7`). |
| `src/spacetimedb/auth.ts` | Singleton `UserManager`, renovación serializada (`renewAuthSession`), auto-login desde caché (`getStoredAuthUser`), manejo de bandera de logout explícito y callback idempotente. |
| `src/spacetimedb/connectionRetry.ts` | Política de backoff exponencial y detector de rechazo JWT `401` (`isSpacetimeDBTokenAuthError`). |
| `src/spacetimedb/SpacetimeDBProvider.tsx` | Integración del ciclo de vida OIDC con el socket de SpacetimeDB, reanudación de pestaña, sincronización entre pestañas y recuperación ante `401`. |
| `src/pages/AuthCallbackPage.tsx` | Ruta `/auth/callback` para completar el intercambio PKCE. |
| `src/pages/AuthSilentCallbackPage.tsx` | Ruta `/auth/silent-callback` consumida por el iframe silencioso de `oidc-client-ts`. |

---

## 2. Almacenamiento en `localStorage` y `sessionStorage`

| Clave | Storage | Propósito |
|---|---|---|
| `oidc.user:<authority>:<client_id>` | `localStorage` | Objeto `User` de `oidc-client-ts` (`id_token`, `access_token`, `refresh_token`, `profile`, `expires_at`). |
| `oidc.<state>` | `localStorage` | Estado temporal PKCE (`stateStore` en `localStorage` para sobrevivir restauraciones de pestaña). |
| `vj_auth_session_meta` | `localStorage` | Metadatos deslizantes `{ sub, startedAt, lastActiveAt }` para retención mínima de 7 días. |
| `vj_auth_explicit_logout` | `localStorage` | Vale `'1'` solo si el usuario cerró sesión explícitamente. Bloquea el auto-login hasta un nuevo login manual. |
| `spacetimedb_auth_token` | `localStorage` | Token anónimo de invitado para SpacetimeDB (nunca almacena el `id_token` OIDC). |
| `vj_pending_guest_claim` | `sessionStorage` | Secreto efímero para migrar progreso de invitado al iniciar sesión. |

---

## 3. Flujos del ciclo de vida

### 3.1 Carga inicial y auto-login por caché (`getStoredAuthUser`)

```mermaid
flowchart TD
    A["Inicio de app / recarga"] --> B{"¿vj_auth_explicit_logout === '1'?"}
    B -- "Sí" --> C["Permanece como invitado (sin auto-login)"]
    B -- "No" --> D["manager.getUser()"]
    D --> E{"¿Usuario en localStorage?"}
    E -- "Sí, vigente" --> F["Actualiza lastActiveAt y retorna User"]
    F --> G{"¿expires_in <= 180s?"}
    G -- "Sí" --> H["Dispara renewAuthSession() en segundo plano"]
    E -- "Sí, expirado" --> I["renewAuthSession(allowIframeFallback: true)"]
    E -- "No" --> J{"¿vj_auth_session_meta < 7 días?"}
    J -- "Sí" --> I
    J -- "No" --> C
```

### 3.2 Renovación silenciosa serializada (`renewAuthSession`)

SpacetimeAuth usa **rotación de `refresh_token`** (cada token es de un solo uso). Para impedir colisiones que cierren la sesión:

```mermaid
sequenceDiagram
    participant TabA as Pestaña A
    participant TabB as Pestaña B
    participant Lock as navigator.locks
    participant Store as localStorage
    participant IdP as SpacetimeAuth OIDC

    TabA->>Lock: request('vj_oidc_silent_renew')
    TabB->>Lock: request('vj_oidc_silent_renew') (espera)
    TabA->>Store: re-lee manager.getUser()
    TabA->>IdP: POST /oidc/token (grant_type=refresh_token)
    IdP-->>TabA: nuevo id_token + nuevo refresh_token
    TabA->>Store: guarda nuevo User y lastActiveAt
    TabA-->>Lock: libera lock
    Lock-->>TabB: entra al lock
    TabB->>Store: re-lee manager.getUser()
    Note over TabB: Token ya está vigente (>180s) -> NO llama al IdP
    TabB-->>TabB: usa el token fresco de TabA
```

### 3.3 Manejo de errores (Transitorio vs. Terminal)

| Tipo de error | Ejemplos | Acción |
|---|---|---|
| **Transitorio** | `Failed to fetch`, sin internet, timeout de red/iframe, HTTP 5xx | **No borra** `User` ni `refresh_token`, ni desloguea la UI. Reintenta automáticamente al volver la pestaña (`visibilitychange` / `focus`) o al volver la conexión (`online`). |
| **Terminal en `refresh_token` o ausencia de `refresh_token`** | `invalid_grant` o sesión sin `refresh_token` | Elimina el `User` obsoleto de `oidc-client-ts` pero **conserva** `vj_auth_session_meta` (ventana de 7 días) y devuelve `needsTopLevelSso: true`. En arranque en frío o ante `401` (fuera de rutas de edición), ejecuta un redirect top-level `prompt=none` hacia `/auth/callback` (protegido contra bucles con `vj_auth_silent_sso_attempted` en `sessionStorage`), que **sí envía cookies `SameSite=Lax`** de SpacetimeAuth y recupera la sesión automáticamente sin clicks. |
| **Terminal definitivo (top-level `prompt=none`)** | `login_required`, `interaction_required`, `consent_required` devueltos en `/auth/callback` para un intento `silentSso` | Confirma de forma autoritativa con cookies first-party que no hay sesión activa en SpacetimeAuth: limpia `manager.removeUser()` y `vj_auth_session_meta`, y retorna silenciosamente a `returnTo` sin mostrar pantalla de error ni entrar en bucle. |

### 3.4 Recuperación ante `401` del WebSocket de SpacetimeDB

- El WebSocket depende de `authSessionSub` (`authUser?.sub`), **nunca** del `id_token` crudo. Así una renovación silenciosa actualiza `authTokenRef.current` sin desconectar el socket ni desmontar vistas/formularios.
- Si al reconectar el socket Maincloud responde `401 Unauthorized`:
  - **Con sesión OIDC:** ejecuta `renewAuthSession({ allowIframeFallback: true, force: true })` (una vez por ciclo) y reconecta con el nuevo `id_token`. Solo vuelve a invitado si el IdP confirma rechazo terminal.
  - **Como invitado:** borra el `spacetimedb_auth_token` obsoleto de `localStorage` una vez y reconecta con identidad nueva (evitando bucles infinitos de `401`).

---

## 4. Causas históricas resueltas (Antipatrones a evitar)

1. **Llamar `manager.signinSilent()` directamente (o dejar `automaticSilentRenew: true`):** `SilentRenewService` dentro de `oidc-client-ts` invoca `manager.signinSilent()` directamente, saltándose `renewAuthSession()` y `navigator.locks`, lo que provoca carreras entre pestañas/arranque que queman el `refresh_token` rotativo (`invalid_grant`). Se desactiva `automaticSilentRenew: false` y se enlaza `manager.events.addAccessTokenExpiring` a `renewAuthSession()`.
2. **Depender de iframe oculto cross-site (`venezuelajuega.com` → `auth.spacetimedb.com`):** SpacetimeAuth emite cookies `SameSite=Lax` (y los navegadores modernos bloquean cookies de terceros en iframes) y `/auth/silent-callback` devuelve `400 invalid_redirect_uri` si no está registrado. El fallback confiable usa `prompt=none` top-level hacia `/auth/callback` (protegido contra bucles).
3. **Desloguear en `.catch(() => applyOidcUser(null))` o ignorar `exp` del `id_token`:** cualquier suspensión del navegador o corte breve de red destruía la sesión, y `user.expired` solo valida `access_token`, no el claim `exp` del `id_token` usado por SpacetimeDB.
4. **Retornar temprano en `/auth/callback` antes de registrar listeners:** al volver del login y navegar por SPA con `route('/')`, la pestaña quedaba sin listeners de expiración, `visibilitychange` ni `storage`.
5. **`monitorSession: true` o `stateStore` en `sessionStorage`:** el bloqueo de cookies de terceros disparaba falsos `userSignedOut` y el estado PKCE se perdía al restaurar pestañas.
6. **No limpiar `spacetimedb_auth_token` en `401`:** un token invitado de otra base o entorno bloqueaba toda la carga de SpacetimeDB en un bucle de reintentos infinito.

---

## 5. Requisitos de configuración (`.env.local` y SpacetimeAuth)

En `.env.local` (desarrollo) y en el entorno de producción deben estar alineados:

```env
VITE_SPACETIMEDB_URI="wss://maincloud.spacetimedb.com"
VITE_SPACETIMEDB_MODULE_NAME="venezuela-juega"
VITE_SPACETIMEAUTH_AUTHORITY="https://auth.spacetimedb.com/oidc"
VITE_SPACETIMEAUTH_CLIENT_ID="<client_id>"
VITE_SPACETIMEAUTH_REDIRECT_URI="http://localhost:5173/auth/callback"
VITE_SPACETIMEAUTH_SILENT_REDIRECT_URI="http://localhost:5173/auth/silent-callback"
VITE_SPACETIMEAUTH_POST_LOGOUT_REDIRECT_URI="http://localhost:5173/"
```

En el panel de **SpacetimeAuth**, verificar que estén registrados **ambos** Redirect URIs por entorno:
- `<origen>/auth/callback`
- `<origen>/auth/silent-callback`

Y que el cliente OIDC tenga habilitado el scope `offline_access` y la duración de `refresh_token` configurada en **≥ 7 días**.

---

## 6. Pruebas y depuración

- **Suite de regresión obligatoria:**
  ```bash
  pnpm exec vitest run test/spacetimeAuthSession.test.ts test/spacetimeAuth.test.tsx test/spacetimeConnectionRetry.test.ts
  ```
- **Inspección en vivo:** abrir cualquier ruta con `?sdbdebug=1` activa el overlay de trazas de SpacetimeDB (`window.__SDB_TRACE__`).
