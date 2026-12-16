import type { ConfiguredField } from "./form-configuration.types";
import type { TrainingFormFrontendSettings } from "./training-form-configuration-api.types";

/**
 * The Training Form API accepts arbitrary `composite_config.frontend_settings`
 * metadata, so builder-only affordances are persisted there instead of adding
 * new top-level fields to the shared form payload. `help_text` remains mapped
 * to the existing API property so Event and Training payloads stay compatible.
 */
export type TrainingFieldFrontendSettings = TrainingFormFrontendSettings;

const asSettings = (value: unknown): TrainingFieldFrontendSettings => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return { ...(value as TrainingFieldFrontendSettings) };
};

export function getTrainingFieldFrontendSettings(field: ConfiguredField): TrainingFieldFrontendSettings {
  return asSettings(field.compositeConfig?.frontend_settings);
}

/** Builder-side accessor for the optional field-level tooltip copy. */
export function getTrainingFieldTooltip(field: ConfiguredField): string {
  const tooltip = getTrainingFieldFrontendSettings(field).tooltip;
  return typeof tooltip === "string" ? tooltip : "";
}

/** Builder-side accessor for the step/increment affordance of date/number/time fields. */
export function getTrainingFieldStep(field: ConfiguredField): number | null {
  const step = getTrainingFieldFrontendSettings(field).step;
  return typeof step === "number" && Number.isFinite(step) && step > 0 ? step : null;
}

/** Returns a patched composite config that preserves all unknown frontend metadata. */
export function withTrainingFieldFrontendSettings(field: ConfiguredField, patch: TrainingFieldFrontendSettings): NonNullable<ConfiguredField["compositeConfig"]> {
  const composite = field.compositeConfig && typeof field.compositeConfig === "object" && !Array.isArray(field.compositeConfig)
    ? field.compositeConfig
    : {};
  return {
    ...composite,
    frontend_settings: {
      ...getTrainingFieldFrontendSettings(field),
      ...patch,
    },
  };
}

/** Stores empty tooltip text as `null` so a previously saved tooltip can be cleared. */
export function withTrainingFieldTooltip(field: ConfiguredField, tooltip: string): NonNullable<ConfiguredField["compositeConfig"]> {
  const trimmed = tooltip.trim();
  return withTrainingFieldFrontendSettings(field, { tooltip: trimmed || null });
}

/** Stores an invalid/empty step as `null` so a previously saved step can be cleared. */
export function withTrainingFieldStep(field: ConfiguredField, step: number | null): NonNullable<ConfiguredField["compositeConfig"]> {
  return withTrainingFieldFrontendSettings(field, { step: step !== null && Number.isFinite(step) && step > 0 ? step : null });
}

/** Reads a tooltip value directly from an API/frontend settings payload. */
export function getTooltipFromFrontendSettings(value: unknown): string {
  const tooltip = asSettings(value).tooltip;
  return typeof tooltip === "string" ? tooltip : "";
}

/** Reads a step value directly from an API/frontend settings payload. */
export function getStepFromFrontendSettings(value: unknown): number | null {
  const step = asSettings(value).step;
  return typeof step === "number" && Number.isFinite(step) && step > 0 ? step : null;
}
