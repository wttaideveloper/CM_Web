/** Shared progress math for Training media uploads. */

/** Reports upload completion as a bounded whole-number percentage. */
export function toTrainingUploadPercent(loaded: number, total: number): number {
  if (!Number.isFinite(loaded) || !Number.isFinite(total) || total <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((loaded / total) * 100)));
}
