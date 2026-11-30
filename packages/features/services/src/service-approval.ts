import type { ServiceMode } from "./types/service-screen-config.types";

export const serviceApprovalCopy = {
  label: "Booking Approval Required",
  description: "When enabled, customer-created bookings require Enterprise Admin approval before confirmation. This setting does not apply to manual bookings created by Enterprise Admin.",
  editNote: "Changes to booking approval apply only to new booking requests. Existing bookings remain unchanged.",
  unavailable: "Current approval setting is unavailable until Booking Settings load successfully.",
} as const;

/** Formats the authoritative booking approval setting for Service details. */
export function formatServiceApprovalState(requiresApproval: boolean | null): string {
  if (requiresApproval === true) return "Approval Required";
  if (requiresApproval === false) return "Automatic Confirmation";
  return "Unavailable";
}

/** Keeps the Edit control disabled until Booking Settings provides an authoritative value. */
export function canEditServiceApproval(
  requiresApproval: boolean | null,
  bookingSettingsLoaded: boolean,
): boolean {
  return bookingSettingsLoaded && requiresApproval !== null;
}

/** Serializes approval only when the current Booking Settings value is authoritative. */
export function buildServiceApprovalUpdatePayload(
  requiresApproval: boolean | null,
  bookingSettingsLoaded: boolean,
): { requires_approval?: boolean } {
  if (!canEditServiceApproval(requiresApproval, bookingSettingsLoaded) || requiresApproval === null) {
    return {};
  }

  return { requires_approval: requiresApproval };
}
/** Omits the retired approval setting from Enterprise-created Services while preserving Super Admin compatibility. */
export function buildServiceCreationApprovalPayload(
  mode: ServiceMode | undefined,
  requiresApproval: boolean,
): { requires_approval?: boolean } {
  return mode === "enterprise-admin" ? {} : { requires_approval: requiresApproval };
}
