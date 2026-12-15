/** Returns whether a route can remain available while Enterprise setup is incomplete. */
export function isEnterpriseOnboardingExemptRoute(pathname: string): boolean {
  return pathname === "/admin/profile";
}
