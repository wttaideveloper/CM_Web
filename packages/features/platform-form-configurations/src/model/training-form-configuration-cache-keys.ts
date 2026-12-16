/**
 * Shared prefix for the active Training form configuration query cached by the
 * Enterprise Trainings feature. Kept here so Platform Form Configurations can
 * invalidate it after lifecycle changes without importing Enterprise Trainings
 * (which would introduce a circular package dependency).
 */
export const TRAINING_ACTIVE_FORM_CONFIGURATION_QUERY_KEY = ["trainings", "form-configuration"] as const;
