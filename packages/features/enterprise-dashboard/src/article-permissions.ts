import { isInternalUserRole, type AuthRoles } from "@ihp/auth";

/** Allows article authoring only after auth is ready and the role is known to be non-Provider. */
export function canManageEnterpriseArticles(roles: AuthRoles | null | undefined, isLoading: boolean): boolean {
  return !isLoading && Boolean(roles) && !isInternalUserRole(roles?.tenantRole);
}
