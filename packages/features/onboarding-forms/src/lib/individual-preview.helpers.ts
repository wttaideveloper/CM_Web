import type { BuilderField } from "../types/builder.types";
import type { FieldVisibility } from "../types/onboarding-form.types";

export type PreviewAnswer = string | boolean | string[];
export type PreviewPerspective = "applicant" | "admin";

function answerMatches(answer: PreviewAnswer | undefined, expected: FieldVisibility["value"]): boolean {
  if (Array.isArray(answer)) {
    if (Array.isArray(expected)) return answer.length === expected.length && answer.every((value) => expected.includes(value));
    return answer.includes(String(expected));
  }
  if (Array.isArray(expected)) return expected.includes(String(answer ?? ""));
  return String(answer ?? "") === String(expected);
}

/** Evaluates the supported field-visibility rules against local preview answers. */
export function isPreviewConditionMet(
  field: BuilderField,
  answers: Readonly<Record<string, PreviewAnswer>>,
): boolean {
  const visibility = field.composite_config?.frontend_settings?.visibility;
  if (!visibility) return true;

  const answer = answers[visibility.field_key];
  const isEmpty = answer === undefined || answer === "" || (Array.isArray(answer) && answer.length === 0);
  switch (visibility.operator) {
    case "equals":
      return answerMatches(answer, visibility.value);
    case "not_equals":
      return !answerMatches(answer, visibility.value);
    case "contains":
      return Array.isArray(answer)
        ? answer.includes(String(visibility.value))
        : typeof answer === "string" && answer.includes(String(visibility.value));
    case "not_contains":
      return !(Array.isArray(answer)
        ? answer.includes(String(visibility.value))
        : typeof answer === "string" && answer.includes(String(visibility.value)));
    case "is_empty":
      return isEmpty;
    case "is_not_empty":
      return !isEmpty;
    default:
      return false;
  }
}

/** Determines whether a field belongs in the selected local preview perspective. */
export function isPreviewFieldVisible(
  field: BuilderField,
  answers: Readonly<Record<string, PreviewAnswer>>,
  perspective: PreviewPerspective,
): boolean {
  const settings = field.composite_config?.frontend_settings;
  if (perspective === "admin") return true;
  if (field.visible === false || settings?.admin_only === true || settings?.content_visibility === "admin_only") {
    return false;
  }
  return isPreviewConditionMet(field, answers);
}
