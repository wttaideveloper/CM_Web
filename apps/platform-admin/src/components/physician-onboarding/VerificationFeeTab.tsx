"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { listCurrencies } from "@ihp/commerce";
import { ConfirmationDialog } from "@ihp/ui";
import {
  physicianQueryKeys,
  platformAdminPhysicianService,
  PhysicianServiceError,
} from "@ihp/physician-onboarding/service";
import type { VerificationFeeSettings } from "@ihp/physician-onboarding/types";
import { platformCommerceRequest } from "../../lib/platform-commerce-client";
import { VerificationFeeFields } from "./VerificationFeeFields";

const DEFAULT_FEE: VerificationFeeSettings = {
  enabled: false,
  amount: 0,
  currency: null,
  prices_include_tax: true,
  collect_before: "submit",
  waived_countries: [],
  waived_professions: [],
  description: "",
};

/** Configures the optional verification fee and its waiver rules. */
export function VerificationFeeTab() {
  const { t } = useTranslation("physicianOnboarding");
  const queryClient = useQueryClient();

  const [draft, setDraft] = useState<VerificationFeeSettings | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  const feeQuery = useQuery({
    queryKey: physicianQueryKeys.verificationFeeSettings,
    queryFn: () =>
      platformAdminPhysicianService.getVerificationFeeSettings(),
  });
  const countriesQuery = useQuery({
    queryKey: physicianQueryKeys.countries(true),
    queryFn: () => platformAdminPhysicianService.getCountries(true),
  });
  const professionsQuery = useQuery({
    queryKey: physicianQueryKeys.professions(true),
    queryFn: () => platformAdminPhysicianService.getProfessions(true),
  });
  const currenciesQuery = useQuery({
    queryKey: ["platform-commerce", "verification-fee-currencies"],
    queryFn: () => listCurrencies(platformCommerceRequest),
    retry: 1,
    staleTime: 30_000,
  });

  const serverForm = useMemo<VerificationFeeSettings>(() => {
    if (!feeQuery.data) return DEFAULT_FEE;
    return {
      ...feeQuery.data,
      amount: Number(feeQuery.data.amount) || 0,
    };
  }, [feeQuery.data]);
  const form = draft ?? serverForm;

  const updateForm = (patch: Partial<VerificationFeeSettings>) => {
    setDraft({ ...form, ...patch });
  };

  const mutation = useMutation({
    mutationFn: (payload: VerificationFeeSettings) =>
      platformAdminPhysicianService.updateVerificationFeeSettings(payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(
        physicianQueryKeys.verificationFeeSettings,
        updated,
      );
      setDraft(null);
      setDialogError(null);
      setConfirmOpen(false);
      setNoticeMsg(t("setup.feeSaved"));
    },
    onError: (error) => {
      const message =
        error instanceof PhysicianServiceError
          ? t(`errors.${error.code}`, {
              defaultValue: error.message || t("errors.generic"),
            })
          : t("errors.generic");
      setDialogError(message);
    },
  });

  const toggleListValue = (
    field: "waived_countries" | "waived_professions",
    value: string,
  ) => {
    const next = form[field].includes(value)
      ? form[field].filter((item) => item !== value)
      : [...form[field], value];
    updateForm({ [field]: next });
  };

  const handleRequestSave = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setNoticeMsg(null);
    if (
      form.enabled &&
      (!Number.isFinite(form.amount) || form.amount <= 0)
    ) {
      setValidationError(t("setup.feeAmountInvalid"));
      return;
    }
    setValidationError(null);
    setDialogError(null);
    setConfirmOpen(true);
  };

  if (feeQuery.isLoading) {
    return <div className="h-56 animate-pulse rounded-2xl bg-[#f0f5f2]" />;
  }
  if (feeQuery.isError) {
    return (
      <div
        role="alert"
        className="flex items-center justify-between rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
      >
        <span>{t("errors.generic")}</span>
        <button
          type="button"
          onClick={() => void feeQuery.refetch()}
          className="rounded-lg border border-red-300 px-3 py-1 font-medium"
        >
          {t("common.retry")}
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleRequestSave}
      className="space-y-5 rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm sm:p-6"
    >
      <div>
        <h2 className="text-lg font-semibold text-[#06201c]">
          {t("setup.feeTitle")}
        </h2>
        <p className="text-sm text-[#52736a]">{t("setup.feeDesc")}</p>
      </div>

      {validationError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          {validationError}
        </div>
      )}
      {noticeMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          {noticeMsg}
        </div>
      )}
      <VerificationFeeFields
        form={form}
        countries={countriesQuery.data ?? []}
        professions={professionsQuery.data ?? []}
        currencies={currenciesQuery.data?.items ?? []}
        countriesLoading={countriesQuery.isLoading}
        professionsLoading={professionsQuery.isLoading}
        currenciesLoading={currenciesQuery.isLoading}
        currenciesError={currenciesQuery.isError}
        listError={countriesQuery.isError || professionsQuery.isError}
        onUpdate={updateForm}
        onToggleListValue={toggleListValue}
        onRetryCurrencies={() => {
          void currenciesQuery.refetch();
        }}
        onRetryLists={() => {
          void countriesQuery.refetch();
          void professionsQuery.refetch();
        }}
      />

      <div className="space-y-1">
        <button
          type="submit"
          className="rounded-xl bg-[#1f6a58] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#175546] disabled:opacity-50"
        >
          {t("setup.saveFee")}
        </button>
        <p className="text-xs text-[#52736a]">{t("setup.help.saveFee")}</p>
      </div>

      <ConfirmationDialog
        open={confirmOpen}
        title={t("confirm.saveFee.title")}
        description={t("confirm.saveFee.description")}
        confirmLabel={t("confirm.saveFee.confirmLabel")}
        cancelLabel={t("common.cancel")}
        error={dialogError}
        pending={mutation.isPending}
        onCancel={() => {
          setDialogError(null);
          setConfirmOpen(false);
        }}
        onConfirm={() => mutation.mutate(form)}
      />
    </form>
  );
}
