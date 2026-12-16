import type { BlogForm, BlogKind } from "./blogs-api";

/** Options that make form resolution identical for tenant and platform authors. */
export interface ResolveActiveBlogFormOptions {
  /** Enterprise tenant whose assigned form should outrank global forms. */
  readonly enterpriseId?: string | null;
  /** Historical form attached to a post, used only when it still fits the selected post type. */
  readonly preferredFormId?: string | null;
  /** Statuses eligible for authoring. Defaults to active and published. */
  readonly acceptedStatuses?: readonly BlogForm["status"][];
}

/** Returns true when a form type can author the requested post kind. */
export function isBlogFormTypeCompatible(formType: BlogForm["type"], kind: BlogKind): boolean {
  if (formType === kind) return true;
  if (formType === "both") return true;
  return kind === "both" && (formType === "blog" || formType === "news");
}

function scopeRank(form: BlogForm, enterpriseId: string | null | undefined): number {
  if (enterpriseId && form.scope === "selected" && form.tenant_ids?.includes(enterpriseId)) return 0;
  if (form.scope === "global") return 1;
  if (!enterpriseId && form.scope === "selected") return 2;
  return 3;
}

function typeRank(formType: BlogForm["type"], kind: BlogKind): number | null {
  if (formType === kind) return 0;
  if (formType === "both") return 1;
  if (kind === "both" && formType === "blog") return 2;
  if (kind === "both" && formType === "news") return 3;
  return null;
}

/**
 * Resolves one active form from a candidate list using the same precedence in
 * every portal: historical compatibility, tenant assignment, global scope,
 * exact post type, shared "both" form, then the deterministic fallback type.
 */
export function resolveActiveBlogForm(
  forms: readonly BlogForm[] | null | undefined,
  kind: BlogKind,
  options: ResolveActiveBlogFormOptions = {},
): BlogForm | null {
  const accepted = new Set(options.acceptedStatuses ?? ["active", "published"]);
  const eligible = (forms ?? []).filter((form) => accepted.has(form.status));

  if (options.preferredFormId) {
    const preferred = eligible.find(
      (form) =>
        form.id === options.preferredFormId &&
        isBlogFormTypeCompatible(form.type, kind),
    );
    if (preferred) return preferred;
  }

  const ranked = eligible
    .map((form) => ({
      form,
      type: typeRank(form.type, kind),
      scope: scopeRank(form, options.enterpriseId),
    }))
    .filter((candidate): candidate is { form: BlogForm; type: number; scope: number } =>
      candidate.type !== null,
    )
    .sort((left, right) =>
      left.scope - right.scope ||
      left.type - right.type ||
      (right.form.version ?? 0) - (left.form.version ?? 0) ||
      left.form.id.localeCompare(right.form.id),
    );

  return ranked[0]?.form ?? null;
}
