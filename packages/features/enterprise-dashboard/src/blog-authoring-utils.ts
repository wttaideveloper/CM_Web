const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Maximum accepted size for a Blog cover image upload (5MB). */
export const BLOG_COVER_IMAGE_MAX_BYTES = 5 * 1024 * 1024;

/** Returns true only for a canonical v1-v5 UUID; human-readable category names are rejected. */
export function isUuid(value: string | null | undefined): boolean {
  return typeof value === "string" && UUID_REGEX.test(value.trim());
}

/**
 * Finds the Blog category that corresponds to a linked module's category label or UUID.
 * The comparison is case-insensitive and trims surrounding whitespace on both sides.
 */
export function findLinkedBlogCategory<T extends { id: string; name: string }>(
  entityCategory: string | null | undefined,
  categories: readonly T[],
): T | null {
  const candidate = entityCategory?.trim();
  if (!candidate) return null;
  const normalizedCandidate = candidate.toLocaleLowerCase();
  return categories.find(
    (category) =>
      category.id === candidate || category.name.trim().toLocaleLowerCase() === normalizedCandidate,
  ) ?? null;
}

/**
 * Resolves a linked category to a selectable Blog category UUID.
 * Returns an empty string when nothing matches so the author must pick a real category
 * instead of submitting a raw category name that the API rejects as an invalid UUID.
 */
export function resolveLinkedCategoryId(
  entityCategory: string | null | undefined,
  categories: readonly { id: string; name: string }[],
): string {
  const matched = findLinkedBlogCategory(entityCategory, categories);
  return matched && isUuid(matched.id) ? matched.id : "";
}

/** Maps each Blog authoring module to the singular linked-entity type the API expects. */
export const BLOG_MODULE_ENTITY_TYPES = {
  events: "event",
  trainings: "training",
  products: "product",
  services: "service",
} as const;

export type BlogAuthoringModule = keyof typeof BLOG_MODULE_ENTITY_TYPES;

const ENTITY_TYPE_MODULES: Record<string, BlogAuthoringModule> = {
  event: "events",
  events: "events",
  training: "trainings",
  trainings: "trainings",
  course: "trainings",
  product: "products",
  products: "products",
  service: "services",
  services: "services",
};

function readTrimmedString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
}

function readRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

/** Normalises a plural module key, singular entity type, or label to a Blog authoring module. */
export function blogAuthoringModuleFor(value: unknown): BlogAuthoringModule | null {
  const normalized = readTrimmedString(value)?.toLocaleLowerCase();
  return normalized ? ENTITY_TYPE_MODULES[normalized] ?? null : null;
}

/** Shape accepted by the linked-entity helpers; matches both list and detail Blog payloads. */
export interface BlogLinkedEntityCarrier {
  module?: string | null;
  custom_fields?: unknown;
  custom_values?: unknown;
  linked_entity?: { type?: string | null; id?: string | null } | null;
}

/** Reads the linked-entity metadata from custom fields, then the root `linked_entity` object. */
export function linkedEntityMetadata(post: BlogLinkedEntityCarrier): {
  id: string | null;
  type: string | null;
  title: string | null;
  module: BlogAuthoringModule | null;
} {
  const custom = { ...readRecord(post.custom_values), ...readRecord(post.custom_fields) };
  const id = readTrimmedString(post.linked_entity?.id) ?? readTrimmedString(custom.linked_entity_id);
  const type = readTrimmedString(post.linked_entity?.type) ?? readTrimmedString(custom.linked_entity_type);
  const module = blogAuthoringModuleFor(post.module)
    ?? blogAuthoringModuleFor(type)
    ?? blogAuthoringModuleFor(custom.contextual_module);
  return {
    id,
    type,
    title: readTrimmedString(custom.linked_entity_title),
    module,
  };
}

/**
 * Returns true when a post is associated with a specific entity (training, event, product, service).
 * A stored entity UUID is authoritative even when the backend persists `module: "general"`,
 * because the UUID itself identifies the exact listing the post was created from.
 */
export function isPostLinkedToEntity(
  post: BlogLinkedEntityCarrier,
  module: BlogAuthoringModule,
  entityId: string,
): boolean {
  const linked = linkedEntityMetadata(post);
  const targetId = entityId.trim().toLocaleLowerCase();
  if (!targetId) return false;

  const linkedId = readTrimmedString(linked.id)?.toLocaleLowerCase();
  const custom = { ...readRecord(post.custom_values), ...readRecord(post.custom_fields) };
  const directId = readTrimmedString(custom.linked_entity_id)?.toLocaleLowerCase();
  const matchedId = linkedId === targetId ? linkedId : directId === targetId ? directId : null;
  if (!matchedId) {
    // If post has no specific entity ID saved anywhere, but post.module explicitly equals module,
    // and custom has no conflicting linked_entity_id, allow module-level linking so posts created
    // in this module's context are not completely lost when custom_fields.linked_entity_id was stripped by backend form rules.
    const postModule = blogAuthoringModuleFor(post.module) ?? linked.module;
    if (postModule === module && !linkedId && !directId) {
      return true;
    }
    return false;
  }

  // A conflicting explicit type still means the link belongs to a different module.
  const linkedType = linked.type ?? readTrimmedString(custom.linked_entity_type);
  if (linkedType) {
    const typeModule = blogAuthoringModuleFor(linkedType);
    if (typeModule && typeModule !== module) return false;
  }

  return true;
}

/** Resolves the authoring context (module + entity) for editing a linked post. */
export function resolveLinkedAuthoringContext(post: BlogLinkedEntityCarrier): {
  module: BlogAuthoringModule;
  entityId: string;
  entityTitle: string | null;
} | null {
  const linked = linkedEntityMetadata(post);
  if (!linked.id || !linked.module) return null;
  return { module: linked.module, entityId: linked.id, entityTitle: linked.title };
}

/**
 * Routes a stored Blog file URL through the app-local `/api/v1` proxy so the published
 * asset loads with the portal's own origin. Data URLs and unrelated hosts are returned as-is.
 */
export function resolveBlogCoverImageUrl(url: string | null | undefined): string {
  if (!url) return "";
  const trimmed = url.trim();
  if (!trimmed || trimmed.startsWith("data:") || trimmed.startsWith("blob:")) return trimmed;
  const match = /^(?:https?:\/\/[^/?#]+)?(?:\/api\/v1)?\/(cms\/blogs\/files\/[0-9a-fA-F-]{36}(?:[?#].*)?)$/i.exec(trimmed);
  return match?.[1] ? `/api/v1/${match[1]}` : trimmed;
}

/**
 * Resolves true only when the browser can actually render the supplied image URL.
 * Local dev uploads often return relative or unreachable bucket URLs, so the caller keeps
 * the guaranteed local data-URL preview unless the hosted asset really loads.
 */
export function canLoadImageUrl(url: string): Promise<boolean> {
  if (typeof window === "undefined" || typeof window.Image !== "function") return Promise.resolve(false);
  const candidate = url.trim();
  if (!candidate) return Promise.resolve(false);
  return new Promise((resolve) => {
    let settled = false;
    let timeoutId: number | undefined;
    const finish = (loaded: boolean) => {
      if (settled) return;
      settled = true;
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
      resolve(loaded);
    };
    const image = new window.Image();
    image.onload = () => finish(true);
    image.onerror = () => finish(false);
    timeoutId = window.setTimeout(() => finish(false), 5000);
    image.src = candidate;
  });
}

/** Reads an image file into a data URL so its cover preview can render before the upload finishes. */
export function readImageAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Unable to read the selected image."));
    };
    reader.onerror = () => reject(new Error("Unable to read the selected image."));
    reader.readAsDataURL(file);
  });
}
