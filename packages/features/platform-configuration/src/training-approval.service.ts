import { useQuery } from "@tanstack/react-query";
import {
  isTrainingApprovalReview,
  type TrainingApprovalReview,
} from "./training-approval-review.types";

export class TrainingApprovalError extends Error {
  constructor(message = "Unable to approve this Training. Please try again.") {
    super(message);
  }
}

/** Supported Super Admin Training approval decisions. */
export type TrainingApprovalDecision = "approve" | "request_changes" | "reject";

/** All Super Admin dossier reads and mutations go through this bearer-token BFF. */
export const trainingApprovalsBffBasePath = "/api/platform-super-admin/training-approvals";

/** Base path for the admin approval endpoints. Platform Admin passes its bearer-token BFF
 * (`/api/platform-super-admin/training-approvals`); the cookie rewrite is the default. */
export const trainingsAdminBasePath = "/api/v1/admin/trainings";

async function parseTraining(response: Response): Promise<TrainingApprovalReview> {
  if (!response.ok) throw new TrainingApprovalError();
  const value = await response.json();
  if (!isTrainingApprovalReview(value)) throw new TrainingApprovalError();
  return value;
}

/** Loads the validated Training dossier used by the Platform Admin approval review. */
export async function getTrainingApprovalReview(
  trainingId: string,
  basePath: string = trainingApprovalsBffBasePath,
): Promise<TrainingApprovalReview> {
  const response = await fetch(
    `${basePath}/${encodeURIComponent(trainingId)}`,
    { credentials: "include", cache: "no-store" },
  );
  return parseTraining(response);
}

/** Approves one pending Training. The list queues reflect the persisted state via invalidation. */
export async function approveTrainingReview(trainingId: string, adminBasePath: string = trainingsAdminBasePath): Promise<void> {
  const response = await fetch(
    `${adminBasePath}/${encodeURIComponent(trainingId)}/approve`,
    {
      method: "POST",
      credentials: "include",
    },
  );
  if (!response.ok) throw new TrainingApprovalError();
}

/** Sends a Training back for revision with a required admin note — `POST /admin/trainings/{id}/request-changes`. */
export async function requestTrainingChanges(trainingId: string, reason: string, adminBasePath: string = trainingsAdminBasePath): Promise<void> {
  const response = await fetch(`${adminBasePath}/${encodeURIComponent(trainingId)}/request-changes`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    // Request-changes requires `payload.reason` (backend rejects a missing reason).
    body: JSON.stringify({ reason: reason.trim() }),
  });
  if (!response.ok) throw new TrainingApprovalError();
}

/** Rejects a Training, optionally recording an admin reason. The list queues reflect the persisted state via invalidation. */
export async function rejectTrainingReview(trainingId: string, reason?: string, adminBasePath: string = trainingsAdminBasePath): Promise<void> {
  const response = await fetch(`${adminBasePath}/${encodeURIComponent(trainingId)}/reject`, {
    method: "POST",
    credentials: "include",
    // Reject accepts { reason } (optional) or no body (null) — never {} (422).
    ...(reason?.trim() ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reason: reason.trim() }) } : {}),
  });
  if (!response.ok) throw new TrainingApprovalError();
  const persistedTraining = await getTrainingApprovalReview(trainingId);
  if (persistedTraining.status !== "rejected") {
    throw new TrainingApprovalError("The Training was not persisted as rejected. Refresh the approval queue and try again.");
  }
}

/** A single moderation-history record (undocumented response shape — guard with runtime checks). */
export interface ModerationHistoryEntry {
  id?: string;
  action?: string;
  from_status?: string | null;
  to_status?: string | null;
  status?: string | null;
  reason?: string | null;
  performed_by?: string | null;
  created_at?: string | null;
  timestamp?: string | null;
  [key: string]: unknown;
}

/** Loads moderation / approval history for a Training. Response schema is undocumented; returns whatever the backend sends. */
export async function getTrainingModerationHistory(
  trainingId: string,
  basePath: string = trainingApprovalsBffBasePath,
): Promise<ModerationHistoryEntry[]> {
  const response = await fetch(
    `${basePath}/${encodeURIComponent(trainingId)}/moderation-history`,
    { credentials: "include", cache: "no-store" },
  );
  if (!response.ok) return [];
  const body = await response.json().catch(() => null);
  if (Array.isArray(body)) return body as ModerationHistoryEntry[];
  if (body && typeof body === "object" && Array.isArray(body.history)) return body.history as ModerationHistoryEntry[];
  if (body && typeof body === "object" && Array.isArray(body.items)) return body.items as ModerationHistoryEntry[];
  return [];
}

/** Provides non-blocking historical metadata for one Training approval review. */
export function useHistoricalTrainingFormConfigurationVersion(
  configurationId: string | null | undefined,
  versionId: string | null | undefined,
  trainingId?: string,
  basePath: string = trainingApprovalsBffBasePath,
) {
  return useQuery({
    queryKey: ["platform", "training-approval", "form-version", basePath, configurationId ?? "", versionId ?? "", trainingId ?? ""],
    queryFn: async () => {
      // 1. Direct version lookup if both configurationId and versionId are known
      if (configurationId && versionId) {
        try {
          const res = await fetch(`/api/platform-super-admin/training-form-configurations/${encodeURIComponent(configurationId)}/versions/${encodeURIComponent(versionId)}`, { credentials: "include", cache: "no-store" });
          if (res.ok) {
            const data = await res.json().catch(() => null);
            if (data && typeof data === "object") return data as Record<string, unknown>;
          }
        } catch {
          // continue fallback
        }
      }

      // 2. Training-specific historical endpoints through BFF
      if (trainingId) {
        for (const suffix of ["form/common", "form-configuration"]) {
          try {
            const res = await fetch(`${basePath}/${encodeURIComponent(trainingId)}/${suffix}`, { credentials: "include", cache: "no-store" });
            if (res.ok) {
              const data = await res.json().catch(() => null);
              if (data && typeof data === "object") return data as Record<string, unknown>;
            }
          } catch {
            // continue fallback
          }
        }
      }

      // 3. Look up via platform training form configurations (resolves versionId or active configuration)
      try {
        const listRes = await fetch("/api/platform-super-admin/training-form-configurations", { credentials: "include", cache: "no-store" });
        if (listRes.ok) {
          const configs = (await listRes.json().catch(() => null)) as Array<Record<string, unknown>> | null;
          if (Array.isArray(configs) && configs.length > 0) {
            if (versionId) {
              for (const cfg of configs) {
                const cfgId = typeof cfg.id === "string" ? cfg.id : null;
                if (!cfgId) continue;
                try {
                  const verRes = await fetch(`/api/platform-super-admin/training-form-configurations/${encodeURIComponent(cfgId)}/versions/${encodeURIComponent(versionId)}`, { credentials: "include", cache: "no-store" });
                  if (verRes.ok) {
                    const verData = await verRes.json().catch(() => null);
                    if (verData && typeof verData === "object") return verData as Record<string, unknown>;
                  }
                } catch {
                  // continue
                }
              }
            }
            const activeConfig = configs.find((c) => c.is_active === true) ?? configs.find((c) => c.scope === "global") ?? configs[0];
            if (activeConfig && typeof activeConfig.id === "string") {
              const detailRes = await fetch(`/api/platform-super-admin/training-form-configurations/${encodeURIComponent(activeConfig.id)}`, { credentials: "include", cache: "no-store" });
              if (detailRes.ok) {
                const detailData = await detailRes.json().catch(() => null);
                if (detailData && typeof detailData === "object") return detailData as Record<string, unknown>;
              }
            }
          }
        }
      } catch {
        // continue fallback
      }

      // 4. Try public/rewritten active endpoints as final fallback
      for (const activePath of ["/api/v1/trainings/form/common", "/api/v1/trainings/form-configuration/active", "/api/v1/training-form-configurations/active"]) {
        try {
          const res = await fetch(activePath, { credentials: "include", cache: "no-store" });
          if (res.ok) {
            const data = await res.json().catch(() => null);
            if (data && typeof data === "object") return data as Record<string, unknown>;
          }
        } catch {
          // continue
        }
      }

      return null;
    },
    enabled: Boolean(configurationId || versionId || trainingId),
    retry: 1,
    staleTime: 5 * 60 * 1000,
  });
}
