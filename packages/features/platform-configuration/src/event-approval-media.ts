export type ApprovalEventMediaKind = "image" | "video" | "document";

/** Identifies media configured fields from their renderer, label, key, or saved URL. */
export function getApprovalEventMediaKind(
  renderer: string | null | undefined,
  label: string,
  stableKey: string | null | undefined,
  value: unknown,
): ApprovalEventMediaKind | null {
  const normalizedRenderer = (renderer ?? "").trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (["video", "video_input", "video_uploader"].includes(normalizedRenderer)) return "video";
  if (["file_upload", "document_uploader", "supporting_document", "file", "document"].includes(normalizedRenderer)) return "document";
  if (["media_upload", "image_uploader", "additional_images", "image"].includes(normalizedRenderer)) return "image";

  const fieldName = `${stableKey ?? ""} ${label}`.toLowerCase();
  if (/(video|recording|film)/i.test(fieldName)) return "video";
  if (/(image|photo|photograph|picture|gallery|logo)/i.test(fieldName)) return "image";
  if (/(document|brochure|file|attachment|credential|certificate|resource|menu|map)/i.test(fieldName)) return "document";

  const values = typeof value === "string" ? value.split(",") : Array.isArray(value) ? value : [];
  for (const item of values) {
    if (typeof item !== "string") continue;
    const urlPath = item.trim().split(/[?#]/, 1)[0]?.toLowerCase() ?? "";
    if (/\.(mp4|webm|mov)$/.test(urlPath)) return "video";
    if (/\.(pdf|doc|docx|xls|xlsx|ppt|pptx|txt|rtf)$/.test(urlPath)) return "document";
    if (/\.(jpe?g|png|webp|gif)$/.test(urlPath)) return "image";
  }
  return null;
}

/** Splits configured media values while preserving the order entered in the form. */
export function approvalEventMediaUrls(value: unknown): string[] {
  const values = typeof value === "string" ? value.split(",") : Array.isArray(value) ? value : [];
  return values.flatMap((item) => typeof item === "string" && item.trim() ? [item.trim()] : []);
}
