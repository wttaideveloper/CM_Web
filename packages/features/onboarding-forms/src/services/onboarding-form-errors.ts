import { OnboardingFormApiError } from "./onboarding-form.service";

export function getOnboardingFormErrorMessage(
  error: unknown,
  translate: (key: string) => string,
): string {
  const key = error instanceof OnboardingFormApiError
    ? error.status === 403
      ? "errors.forbidden"
      : error.status === 404
        ? "errors.notFound"
        : error.status === 409
          ? "errors.conflict"
          : error.status === 422
            ? "errors.validation"
            : "errors.general"
    : "errors.general";
  return translate(key);
}
