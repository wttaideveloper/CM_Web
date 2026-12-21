"use client";

import { useTranslation } from "react-i18next";

/** Provides a consistent, retryable error state for setup queries. */
export function PhysicianSetupQueryError({
  onRetry,
}: {
  onRetry: () => void;
}) {
  const { t } = useTranslation("physicianOnboarding");

  return (
    <div
      role="alert"
      className="flex items-center justify-between rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
    >
      <span>{t("errors.generic")}</span>
      <button
        type="button"
        onClick={onRetry}
        className="rounded-xl border border-[#d8e4df] bg-white px-3 py-1.5 text-xs font-semibold text-[#06201c] transition hover:border-[#9cc9b6] hover:bg-[#f4faf7]"
      >
        {t("common.retry")}
      </button>
    </div>
  );
}
