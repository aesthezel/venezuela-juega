/**
 * Colección de roles que pueden visualizar todas las secciones y funcionalidades
 * del sitio aunque estén deshabilitadas en `site_config` desde el Backoffice.
 *
 * Se aceptan tanto slugs de `rbac_role` / `my_roles` en SpacetimeDB como nombres
 * de rol provenientes de SpacetimeAuth. La comparación no distingue mayúsculas.
 *
 * Agrega o quita entradas aquí para controlar qué roles tienen acceso completo
 * (y acceso al banner superior de vista previa en Modo Visitante).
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
