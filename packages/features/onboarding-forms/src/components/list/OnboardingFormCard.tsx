"use client";

import Link from "next/link";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import {
  activateOnboardingForm,
  deleteOnboardingForm,
  deactivateOnboardingForm,
  duplicateOnboardingForm,
  publishOnboardingForm,
  restoreOnboardingForm,
  retireOnboardingForm,
} from "../../services/onboarding-form.service";
import type { FormStatus, OnboardingFormListItem } from "../../types/onboarding-form.types";

function statusBadgeClass(status: FormStatus) {
  if (status === "draft" || status === "in_review") return "bg-[#f1f4f3] text-[#6b7f79]";
  return "bg-[#e8f6ee] text-[#16825b]";
}

function hasEnterpriseType(value?: string | null) {
  return Boolean(value && value.trim());
}

function formatDate(value?: string) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export default function OnboardingFormCard({
  form,
  apiBaseUrl,
  onRefresh,
  onBusyChange,
}: {
  form: OnboardingFormListItem;
  apiBaseUrl?: string;
  onRefresh: () => Promise<void>;
  onBusyChange: (busy: boolean) => void;
}) {
  const { t } = useTranslation("onboardingForms");
  const requestOptions = { apiBaseUrl };
  const [actionError, setActionError] = useState<string | null>(null);
  const [isWorking, setIsWorking] = useState(false);

  async function runAction(action: () => Promise<void | boolean>) {
    setActionError(null);
    setIsWorking(true);
    onBusyChange(true);

    try {
      const shouldRefresh = await action();
      if (shouldRefresh !== false) await onRefresh();
    } catch {
      setActionError(t("card.actionFailed"));
    } finally {
      setIsWorking(false);
      onBusyChange(false);
    }
  }

  return (
    <article className="flex h-full flex-col rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-[#bcd8cf] hover:shadow-[0_14px_30px_rgba(15,63,52,0.12)]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="min-w-0 min-h-[58px] overflow-hidden text-[16px] font-extrabold leading-[1.2] tracking-tight text-[#031d18] [display:-webkit-box] [-webkit-line-clamp:3] [-webkit-box-orient:vertical]">
            {form.name}
          </h3>
          <p className="mt-2 min-h-[48px] text-[14px] leading-[1.45] text-[#41675e] line-clamp-2">{form.description || "—"}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <span className={`rounded-full px-3 py-1 text-xs font-semibold ${hasEnterpriseType(form.enterprise_type) ? "bg-[#eef6f2] text-[#1f6a58]" : "bg-[#f1f4f3] text-[#6b7f79]"}`}>
              {hasEnterpriseType(form.enterprise_type) ? form.enterprise_type?.trim() : t("card.noEnterpriseType")}
            </span>
            <span className={`rounded-full px-3 py-1 text-xs font-semibold ${form.registration_type === "enterprise" || form.registration_type === "individual" ? "bg-[#eef6f2] text-[#1f6a58]" : "bg-[#f1f4f3] text-[#6b7f79]"}`}>
              {form.registration_type ? t(`list.${form.registration_type}`) : t("card.noRegistrationType")}
            </span>
            {form.scope ? <span className="rounded-full bg-[#eef4ff] px-3 py-1 text-xs font-semibold text-[#4c6ef5]">{form.scope}</span> : null}
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <span className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${statusBadgeClass(form.status)}`}>{t(`card.actions.${form.status}`)}</span>
          {form.lifecycle ? <span className="text-[11px] font-semibold text-[#52736a]">{t("card.actions.lifecycleLabel", { value: form.lifecycle })}</span> : null}
          <span className="text-[11px] font-semibold text-[#52736a]">{t("card.actions.activeLabel", { value: form.is_active ? t("card.yes") : t("card.no") })}</span>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 text-sm">
        {[
          { label: t("card.sections"), value: form.sections_count },
          { label: t("card.fields"), value: form.fields_count },
          { label: t("card.assigned"), value: form.assigned_count },
          { label: t("card.created"), value: formatDate(form.created_at) },
        ].map((item) => (
          <div key={item.label} className="rounded-xl bg-[#f9fcfa] px-3 py-3">
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">{item.label}</p>
            <p
              className={`mt-1 text-[#06201c] ${
                item.label === t("card.created") ? "text-xs font-semibold" : "font-bold"
              }`}
            >
              {item.value}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-3 rounded-xl bg-[#f9fcfa] px-3 py-3 text-xs text-[#52736a]"><span className="font-bold text-[#06201c]">{t("card.updated")}: </span>{formatDate(form.updated_at)}</div>
      {actionError ? <p className="mt-4 rounded-xl border border-[#f8d7da] bg-[#fff5f5] px-3 py-2 text-sm text-[#b42318]">{actionError}</p> : null}

      <div className="mt-5 flex flex-wrap gap-2">
        <Link href={`/onboarding-forms/${form.id}`} className="rounded-full border border-[#d7e5df] px-3 py-2 text-xs font-semibold text-[#1f6a58] hover:bg-[#f4faf7]">{t("card.preview")}</Link>
        <Link href={`/onboarding-forms/${form.id}/edit`} className="rounded-full border border-[#d7e5df] px-3 py-2 text-xs font-semibold text-[#1f6a58] hover:bg-[#f4faf7]">{t("card.edit")}</Link>
        {(form.status === "draft" || form.status === "in_review") ? <button type="button" disabled={isWorking} onClick={() => runAction(async () => { await publishOnboardingForm(form.id, requestOptions); })} className="rounded-full border border-[#d7e5df] px-3 py-2 text-xs font-semibold text-[#1f6a58] hover:bg-[#f4faf7] disabled:cursor-not-allowed disabled:opacity-60">{t("card.actions.publish")}</button> : null}
        {form.is_active ? <button type="button" disabled={isWorking} onClick={() => runAction(async () => { await deactivateOnboardingForm(form.id, requestOptions); })} className="rounded-full border border-[#d7e5df] px-3 py-2 text-xs font-semibold text-[#1f6a58] hover:bg-[#f4faf7] disabled:cursor-not-allowed disabled:opacity-60">{t("card.actions.deactivate")}</button> : null}
        {form.lifecycle === "inactive" ? <button type="button" disabled={isWorking} onClick={() => runAction(async () => { await activateOnboardingForm(form.id, requestOptions); })} className="rounded-full border border-[#d7e5df] px-3 py-2 text-xs font-semibold text-[#1f6a58] hover:bg-[#f4faf7] disabled:cursor-not-allowed disabled:opacity-60">{t("card.actions.activate")}</button> : null}
        {form.lifecycle === "retired" ? <button type="button" disabled={isWorking} onClick={() => runAction(async () => { await restoreOnboardingForm(form.id, requestOptions); })} className="rounded-full border border-[#d7e5df] px-3 py-2 text-xs font-semibold text-[#1f6a58] hover:bg-[#f4faf7] disabled:cursor-not-allowed disabled:opacity-60">{t("card.actions.restore")}</button> : null}
        {(form.lifecycle === "active" || form.lifecycle === "inactive") ? <button type="button" disabled={isWorking} onClick={() => runAction(async () => { if (!window.confirm(t("card.confirmRetire", { name: form.name }))) return false; await retireOnboardingForm(form.id, requestOptions); })} className="rounded-full border border-[#d7e5df] px-3 py-2 text-xs font-semibold text-[#1f6a58] hover:bg-[#f4faf7] disabled:cursor-not-allowed disabled:opacity-60">{t("card.actions.retire")}</button> : null}
        <button type="button" disabled={isWorking} onClick={() => runAction(async () => { await duplicateOnboardingForm(form.id, t("card.copyName", { name: form.name }), requestOptions); })} className="rounded-full border border-[#d7e5df] px-3 py-2 text-xs font-semibold text-[#1f6a58] hover:bg-[#f4faf7] disabled:cursor-not-allowed disabled:opacity-60">{t("card.actions.duplicate")}</button>
        <button type="button" disabled={isWorking} onClick={() => runAction(async () => { const confirmed = window.confirm(t("card.confirmDelete", { name: form.name })); if (!confirmed) return false; await deleteOnboardingForm(form.id, requestOptions); return true; })} className="rounded-full border border-[#efd4d1] px-3 py-2 text-xs font-semibold text-[#b42318] hover:bg-[#fff5f5] disabled:cursor-not-allowed disabled:opacity-60">{t("card.actions.delete")}</button>
      </div>
    </article>
  );
}
