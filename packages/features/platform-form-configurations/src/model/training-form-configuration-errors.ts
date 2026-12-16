import { trainingFormConfigurationCopy as copy } from "../constants/training-form-configuration-copy";
import { TrainingFormConfigurationsApiError } from "../services/training-form-configurations.service";

export type TrainingFormConfigurationAction =
  | "load"
  | "save"
  | "publish"
  | "activate"
  | "deactivate"
  | "retire"
  | "delete"
  | "assignments";

const ACTION_FALLBACKS: Record<TrainingFormConfigurationAction, string> = {
  load: copy.loadError,
  save: copy.saveError,
  publish: copy.publishError,
  activate: copy.activateError,
  deactivate: copy.deactivateError,
  retire: copy.retireError,
  delete: copy.deleteError,
  assignments: copy.assignmentError,
};

const duplicateNameMessage = (message: string) => /already exists|duplicate|conflict/i.test(message);
const referencedMessage = (message: string) => /referenced by|in use/i.test(message);

/**
 * Converts transport/backend errors into stable, user-facing copy. Raw response
 * bodies are never shown in the builder UI.
 */
export function friendlyTrainingFormConfigurationError(error: unknown, action: TrainingFormConfigurationAction): string {
  const fallback = ACTION_FALLBACKS[action];
  const message = error instanceof Error ? error.message : "";
  if (error instanceof TrainingFormConfigurationsApiError && (error.status === 401 || error.status === 403)) return copy.forbidden;
  if (error instanceof TrainingFormConfigurationsApiError && error.status === 404) return copy.notFound;
  if (duplicateNameMessage(message)) return copy.duplicateConfigurationName;
  if (referencedMessage(message)) return copy.referencedConfiguration;
  if (/network|fetch|failed to fetch/i.test(message)) return copy.networkError;
  return fallback;
}

/** True when a delete failure is the expected "configuration is referenced" case. */
export function isReferencedConfigurationError(error: unknown): boolean {
  return referencedMessage(error instanceof Error ? error.message : "");
}
