"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getEnterpriseCurrencies, updateEnterpriseCurrencies, type CommerceJsonValue, type EnterpriseCurrencySettings } from "@ihp/commerce";
import { getPlatformEnterprises } from "@ihp/platform-enterprises";
import { useTranslation } from "react-i18next";
import { ConfirmationDialog } from "@ihp/ui";
import { platformCommerceRequest } from "@/lib/platform-commerce-client";
import SearchableSelectField, { type SearchableSelectOption } from "./SearchableSelectField";

const REQUEST_OPTIONS = platformCommerceRequest;

/** Edits enterprise selling and settlement currency permissions. */
export default function PlatformEnterpriseCurrencyPermissionsCard({
  currencyOptions,
  currencyCatalogLoading,
  currencyCatalogError,
  onRetryCurrencyCatalog,
}: {
  currencyOptions: readonly SearchableSelectOption[];
  currencyCatalogLoading: boolean;
  currencyCatalogError: string | null;
  onRetryCurrencyCatalog: () => void;
}) {
  const { t } = useTranslation("platform");
  const enterprisesQuery = useQuery({
    queryKey: ["platform-super-admin", "enterprises"],
    queryFn: () => getPlatformEnterprises(),
    retry: false,
    staleTime: 30_000,
  });
  const queryClient = useQueryClient();
  const [enterpriseId, setEnterpriseId] = useState("");
  const [allowed, setAllowed] = useState<string[]>([]);
  const [settlement, setSettlement] = useState("");
  const [nextAllowed, setNextAllowed] = useState("");
  const [allowAll, setAllowAll] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const allCodes = useMemo(() => currencyOptions.map((option) => option.value), [currencyOptions]);
  const settlementIsActive = allCodes.includes(settlement);
  const inactiveAllowed = allowAll ? [] : allowed.filter((code) => !allCodes.includes(code));
  const availableCurrencyOptions = useMemo(() => {
    const knownCodes = new Set(currencyOptions.map((option) => option.value));
    const retainedCodes = [settlement, ...allowed].filter((code) => code && !knownCodes.has(code));
    return [...currencyOptions, ...Array.from(new Set(retainedCodes), (code) => ({ value: code, label: code }))];
  }, [currencyOptions, settlement, allowed]);
  const enterpriseOptions = [
    { value: "", label: t("currencyForms.pickEnterprise") },
    ...(enterprisesQuery.data ?? []).map((enterprise) => ({
      value: enterprise.id,
      label: enterprise.business_legal_name || enterprise.business_short_name || enterprise.name || enterprise.id,
      keywords: [enterprise.id],
    })),
  ];
  const query = useQuery({
    queryKey: ["platform-commerce", "currencies", "enterprise", enterpriseId],
    queryFn: () => getEnterpriseCurrencies(enterpriseId, REQUEST_OPTIONS),
    enabled: Boolean(enterpriseId),
    retry: false,
    staleTime: 30_000,
  });
  useEffect(() => {
    if (!query.data) return;
    const config = readEnterpriseCurrencyConfig(query.data);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAllowed(config.allowedCurrencies);
    setSettlement(config.settlementCurrency);
    setAllowAll(config.allowAll || (allCodes.length > 0 && allCodes.every((code) => config.allowedCurrencies.includes(code))));
  }, [query.data, allCodes]);
  const mutation = useMutation({
    mutationFn: () => updateEnterpriseCurrencies(enterpriseId, {
      allowed_currencies: allowAll ? null : allowed,
      settlement_currency: settlement,
    }, REQUEST_OPTIONS),
    onSuccess: async () => {
      setConfirmOpen(false);
      await queryClient.invalidateQueries({ queryKey: ["platform-commerce", "currencies", "enterprise", enterpriseId] });
    },
  });

  const addCurrency = (code: string) => {
    mutation.reset();
    setConfirmOpen(false);
    setNextAllowed("");
    if (code && !allowed.includes(code)) setAllowed((current) => [...current, code]);
  };
  const toggleAllowAll = (checked: boolean) => {
    mutation.reset();
    setConfirmOpen(false);
    setAllowAll(checked);
    setAllowed(checked ? allCodes : []);
  };

  return (
    <section className="rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm" aria-labelledby="enterprise-currency-permissions-title">
      <h2 id="enterprise-currency-permissions-title" className="text-lg font-bold text-[#06201c]">{t("currencyForms.enterpriseCurrencyPermissions")}</h2>
      <label className="mt-4 block text-sm font-semibold text-[#31594d]">{t("currencyForms.enterprise")}
        <SearchableSelectField value={enterpriseId} options={enterpriseOptions} placeholder={t("currencyForms.pickEnterprise")} onChange={(value) => { setEnterpriseId(value); setAllowed([]); setSettlement(""); setAllowAll(false); setConfirmOpen(false); mutation.reset(); }} />
      </label>
      {enterprisesQuery.isPending ? <p role="status" className="mt-2 text-sm text-[#52736a]">Loading enterprises...</p> : null}
      {enterprisesQuery.isError ? <p role="alert" className="mt-2 text-sm text-[#b42318]">{t("currencyForms.enterprisesLoadFailed")}<button type="button" onClick={() => void enterprisesQuery.refetch()} className="ml-2 underline">{t("currencyForms.retry")}</button></p> : null}
      {enterpriseId && query.isPending ? <p role="status" className="mt-3 text-sm text-[#52736a]">Loading enterprise currency settings...</p> : null}
      {enterpriseId && query.isError ? <p role="alert" className="mt-3 text-sm text-[#b42318]">{t("currencyForms.enterpriseSettingsLoadFailed")}<button type="button" onClick={() => void query.refetch()} className="ml-2 underline">{t("currencyForms.retry")}</button></p> : null}
      {enterpriseId ? <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div>
          <label className="text-sm font-semibold text-[#31594d]">{t("currencyForms.allowedCurrencies")}
            <SearchableSelectField value={nextAllowed} options={availableCurrencyOptions} placeholder="Search currencies to add" onChange={addCurrency} />
          </label>
          <p className="mt-1 text-xs text-[#52736a]">{t("currencyForms.allowedCurrenciesHelper")}</p>
          <label className="mt-3 flex items-center gap-2 text-sm text-[#31594d]"><input type="checkbox" checked={allowAll} onChange={(event) => toggleAllowAll(event.target.checked)} />Allow all supported currencies</label>
          <div className="mt-2 flex flex-wrap gap-2">{allowed.map((code) => <span key={code} className="inline-flex items-center gap-1 rounded-full bg-[#f1f5f3] px-2.5 py-1 text-xs font-semibold">{code}<button type="button" aria-label={`Remove ${code}`} disabled={allowAll} onClick={() => { mutation.reset(); setConfirmOpen(false); setAllowed((current) => current.filter((value) => value !== code)); }} className="px-1 text-[#52736a] disabled:opacity-40">×</button></span>)}</div>
          {inactiveAllowed.length > 0 ? <p className="mt-2 text-xs text-[#b42318]" role="alert">{t("currencyForms.inactiveAllowedWarning", { currencies: inactiveAllowed.join(", ") })}</p> : null}
        </div>
        <label className="text-sm font-semibold text-[#31594d]">{t("currencyForms.settlementCurrency")}
          <SearchableSelectField value={settlement} options={availableCurrencyOptions} placeholder="Search settlement currency" onChange={(value) => { mutation.reset(); setConfirmOpen(false); setSettlement(value); }} />
          <span className="mt-1 block text-xs font-normal text-[#52736a]">{t("currencyForms.settlementCurrencyHelper")}</span>
          {!settlementIsActive ? <span className="mt-1 block text-xs font-normal text-[#b42318]" role="alert">{t("currencyForms.settlementCurrencyMustBeActive")}</span> : null}
        </label>
        <button type="button" disabled={mutation.isPending || currencyCatalogLoading || Boolean(currencyCatalogError) || !settlementIsActive || inactiveAllowed.length > 0 || (!allowAll && allowed.length === 0)} onClick={() => setConfirmOpen(true)} className="rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-bold text-white disabled:opacity-60">{mutation.isPending ? t("currencyForms.saving") : t("currencyForms.savePermissions")}</button>
      </div> : null}
      {enterpriseId && currencyCatalogLoading ? <p className="mt-3 text-sm text-[#52736a]" role="status">{t("currencyForms.currencyCatalogLoading")}</p> : null}
      {enterpriseId && currencyCatalogError ? <p className="mt-3 text-sm text-[#b42318]" role="alert">{currencyCatalogError} <button type="button" onClick={onRetryCurrencyCatalog} className="ml-1 font-semibold underline">{t("currencyForms.retry")}</button></p> : null}
      {mutation.isError && !confirmOpen ? <p role="alert" className="mt-3 text-sm text-[#b42318]">{t("currencyForms.saveFailed")}</p> : null}
      {mutation.isSuccess ? <p role="status" className="mt-3 text-sm font-medium text-[#167550]">{t("currencyForms.saved")}</p> : null}
      <ConfirmationDialog
        open={confirmOpen}
        title={t("currencyForms.confirmTitle")}
        description={t("currencyForms.confirmDescription", {
          enterprise: enterpriseOptions.find((option) => option.value === enterpriseId)?.label ?? t("currencyForms.pickEnterprise"),
          allowed: allowAll ? t("currencyForms.allowAllSupported") : allowed.join(", "),
          settlement,
        })}
        confirmLabel={t("currencyForms.savePermissions")}
        cancelLabel={t("currencyForms.cancel")}
        pending={mutation.isPending}
        error={mutation.isError ? t("currencyForms.saveFailed") : null}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => {
          if (!currencyCatalogLoading && !currencyCatalogError && settlementIsActive && inactiveAllowed.length === 0 && (allowAll || allowed.length > 0)) mutation.mutate();
        }}
      />
    </section>
  );
}

function readEnterpriseCurrencyConfig(value: EnterpriseCurrencySettings | CommerceJsonValue): { allowedCurrencies: string[]; settlementCurrency: string; allowAll: boolean } {
  if (!value || typeof value !== "object" || Array.isArray(value)) return { allowedCurrencies: [], settlementCurrency: "", allowAll: false };
  const config = value as Record<string, unknown>;
  const allowed = config.allowed_currencies;
  const settlementCode = config.settlement_currency;
  const allowedCurrencies = Array.isArray(allowed) ? allowed.filter((code): code is string => typeof code === "string") : [];
  return {
    allowedCurrencies,
    settlementCurrency: typeof settlementCode === "string" ? settlementCode : "",
    allowAll: allowed === null || allowed === undefined || (Array.isArray(allowed) && allowed.length === 0),
  };
}
