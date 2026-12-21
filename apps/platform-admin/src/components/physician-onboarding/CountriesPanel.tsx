"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ConfirmationDialog, StatusPill } from "@ihp/ui";
import {
  physicianQueryKeys,
  platformAdminPhysicianService,
  PhysicianServiceError,
} from "@ihp/physician-onboarding/service";
import type {
  CountryRule,
  CountryRuleInput,
} from "@ihp/physician-onboarding/types";
import { CountryRuleEditor } from "./CountryRuleEditor";
import { PhysicianSetupQueryError } from "./PhysicianSetupQueryError";

/** Configures the country rules used by individual provider applications. */
export function CountriesPanel() {
  const { t } = useTranslation("physicianOnboarding");
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<CountryRule | "new" | null>(null);
  const [pendingSave, setPendingSave] = useState<{
    iso2: string;
    payload: CountryRuleInput;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const query = useQuery({
    queryKey: physicianQueryKeys.countries(true),
    queryFn: () => platformAdminPhysicianService.getCountries(true),
  });
  const mutation = useMutation({
    mutationFn: ({ iso2, payload }: { iso2: string; payload: CountryRuleInput }) =>
      platformAdminPhysicianService.upsertCountry(iso2, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["physician-countries"] });
      setPendingSave(null);
      setEditing(null);
      setError(null);
      setNotice(t("setup.countrySaved"));
    },
    onError: (caught) => {
      setError(
        caught instanceof PhysicianServiceError
          ? caught.message
          : t("errors.generic"),
      );
    },
  });

  if (query.isLoading) {
    return <div className="h-48 animate-pulse rounded-2xl bg-[#f0f5f2]" />;
  }
  if (query.isError) {
    return (
      <PhysicianSetupQueryError onRetry={() => void query.refetch()} />
    );
  }

  const startEditing = (country: CountryRule | "new") => {
    setError(null);
    setNotice(null);
    setEditing(country);
  };
  const requestSave = (iso2: string, payload: CountryRuleInput) => {
    setError(null);
    setNotice(null);
    setPendingSave({ iso2, payload });
  };

  return (
    <section className="space-y-4 rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-[#06201c]">
            {t("setup.countriesTitle")}
          </h2>
          <p className="text-xs text-[#52736a]">
            {t("setup.help.addCountry")}
          </p>
        </div>
        <button
          type="button"
          disabled={mutation.isPending}
          onClick={() => startEditing("new")}
          className="rounded-xl bg-[#1f6a58] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#175546] disabled:opacity-50"
        >
          + {t("setup.addCountry")}
        </button>
      </div>
      {notice ? (
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          {notice}
        </p>
      ) : null}
      {editing ? (
        <CountryRuleEditor
          key={editing === "new" ? "new-country" : editing.country}
          initial={editing === "new" ? undefined : editing}
          onCancel={() => setEditing(null)}
          onRequestSave={requestSave}
        />
      ) : null}
      {(query.data ?? []).length === 0 ? (
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm">
          {t("setup.noCountries")}
        </p>
      ) : (
        <div className="space-y-2">
          {(query.data ?? []).map((country) => (
            <div
              key={country.country}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e1ebe6] p-4"
            >
              <div>
                <div className="font-medium">
                  {country.country_name} ({country.country})
                </div>
                <div className="text-xs text-[#52736a]">
                  {country.authority_label}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <StatusPill
                  status={country.active ? "active" : "inactive"}
                  label={
                    country.active
                      ? t("common.active")
                      : t("common.inactive")
                  }
                />
                <button
                  type="button"
                  disabled={mutation.isPending}
                  onClick={() => startEditing(country)}
                  className="rounded-xl border border-[#d8e4df] bg-white px-3 py-1.5 text-xs font-semibold text-[#06201c] transition hover:border-[#9cc9b6] hover:bg-[#f4faf7] disabled:opacity-50"
                >
                  {t("common.edit")}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
      <ConfirmationDialog
        open={Boolean(pendingSave)}
        title={t("confirm.saveCountry.title")}
        description={t("confirm.saveCountry.description")}
        confirmLabel={t("confirm.saveCountry.confirmLabel")}
        cancelLabel={t("common.cancel")}
        error={error}
        pending={mutation.isPending}
        onCancel={() => {
          setPendingSave(null);
          setError(null);
        }}
        onConfirm={() => pendingSave && mutation.mutate(pendingSave)}
      />
    </section>
  );
}
