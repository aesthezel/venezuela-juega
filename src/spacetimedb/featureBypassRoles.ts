/**
 * Permiso RBAC que habilita a cualquier rol o usuario (ej. QA, Beta Testers, Editores)
 * a ver secciones deshabilitadas o en mantenimiento en el frontend y alternar con Modo Visitante.
 */
export const FEATURE_BYPASS_PERMISSION = 'frontend_preview_disabled';

/**
 * Colección de roles que siempre pueden visualizar todas las secciones y funcionalidades
 * del sitio aunque estén deshabilitadas en `site_config` desde el Backoffice.
 *
 * Se aceptan tanto slugs de `rbac_role` / `my_roles` en SpacetimeDB como nombres
 * de rol provenientes de SpacetimeAuth. La comparación no distingue mayúsculas.
 */
export const FEATURE_BYPASS_ROLES: readonly string[] = [
    'superadmin',
    'super_admin',
    'super-admin',
    'super admin',
];

const NORMALIZED_BYPASS_ROLES = new Set(
    FEATURE_BYPASS_ROLES.map((role) => role.trim().toLowerCase()).filter(Boolean)
);

export function hasFeatureBypassRole(roles: Iterable<string> | null | undefined): boolean {
    if (!roles) return false;
    for (const role of roles) {
        if (NORMALIZED_BYPASS_ROLES.has(String(role).trim().toLowerCase())) {
            return true;
        }
    }
    return false;
}

export function hasFeatureBypassPermission(
    permissions: Iterable<string> | null | undefined
): boolean {
    if (!permissions) return false;
    if (permissions instanceof Set && permissions.has(FEATURE_BYPASS_PERMISSION)) {
        return true;
    }
    for (const perm of permissions) {
        if (String(perm).trim().toLowerCase() === FEATURE_BYPASS_PERMISSION) {
            return true;
        }
    }
    return false;
}

/**
 * Retorna `true` si el usuario puede previsualizar secciones deshabilitadas / en mantenimiento
 * ya sea por poseer el permiso `frontend_preview_disabled` (vía cualquier rol u override)
 * o por tener rol de Super Admin.
 */
export function hasFeatureBypassAccess(
    roles: Iterable<string> | null | undefined,
    permissions?: Iterable<string> | null | undefined
): boolean {
    return hasFeatureBypassPermission(permissions) || hasFeatureBypassRole(roles);
}
