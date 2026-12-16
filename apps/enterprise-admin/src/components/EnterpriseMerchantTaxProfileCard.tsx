"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CommerceApiError, getMerchantTaxProfile, updateMerchantTaxProfile } from "@ihp/commerce";
import { getCountryJurisdictionOptions, getStateRegionOptions } from "@ihp/enterprises/jurisdiction-options";
import { ConfirmationDialog } from "@ihp/ui";
import { useTranslation } from "react-i18next";

import EnterpriseSearchableSelectField from "./EnterpriseSearchableSelectField";
import {
  enterpriseMerchantTaxProfileQueryKey,
  hasEnterpriseMerchantTaxProfileScope,
  isMissingEnterpriseMerchantTaxProfile,
  merchantTaxProfileSaveErrorKey,
  parseEnterpriseMerchantTaxProfile,
} from "../lib/enterprise-merchant-tax-profile";
import { FinanceRecordError } from "./EnterpriseFinanceRecordStates";

const REQUEST_OPTIONS = { baseUrl: "/api/enterprise-commerce" } as const;
const COUNTRY_OPTIONS = getCountryJurisdictionOptions();
const CUSTOM_STATE_VALUE = "__custom_state__";
type TaxIdType = "" | "gstin" | "vat" | "other";

/** Edits the merchant tax profile using account-, tenant-, and enterprise-scoped server state. */
export default function EnterpriseMerchantTaxProfileCard({ accountId, tenantId, enterpriseId }: {
  accountId: string;
  tenantId: string;
  enterpriseId: string;
}) {
  const { t } = useTranslation("enterpriseFinanceRecords");
  const queryClient = useQueryClient();
  const queryKey = enterpriseMerchantTaxProfileQueryKey(accountId, tenantId, enterpriseId);
  const query = useQuery({
    queryKey,
    queryFn: async () => parseEnterpriseMerchantTaxProfile(await getMerchantTaxProfile(REQUEST_OPTIONS), tenantId),
    enabled: hasEnterpriseMerchantTaxProfileScope(accountId, tenantId, enterpriseId),
    retry: (count, error) => !(error instanceof CommerceApiError && [401, 403, 404, 422].includes(error.status)) && count < 1,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });
  const [country, setCountry] = useState("");
  const [state, setState] = useState("");
  const [taxId, setTaxId] = useState("");
  const [taxIdType, setTaxIdType] = useState<TaxIdType>("");
  const [legalName, setLegalName] = useState("");
  const [address, setAddress] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [isTaxRegistered, setIsTaxRegistered] = useState(false);
  const [loadedScope, setLoadedScope] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isConfirmationOpen, setIsConfirmationOpen] = useState(false);
  const [isCustomState, setIsCustomState] = useState(false);
  const fieldId = useId();
  const scope = `${accountId}:${tenantId}:${enterpriseId}`;
  const stateOptions = useMemo(() => getStateRegionOptions(country), [country]);
  const stateSelectOptions = [
    { value: "", label: t("merchantStateSelectPlaceholder") },
    ...stateOptions,
    { value: CUSTOM_STATE_VALUE, label: t("merchantStateCustomOption") },
  ];

  useEffect(() => {
    if (!query.data || loadedScope === scope) return;
    const profileCountry = query.data.country.toUpperCase();
    const profileState = query.data.state ?? "";
    const profileStateOptions = getStateRegionOptions(profileCountry);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCountry(profileCountry);
    setState(profileState);
    setIsCustomState(Boolean(profileState) && profileStateOptions.length > 0 && !profileStateOptions.some(({ value }) => (
      value.toLocaleLowerCase() === profileState.trim().toLocaleLowerCase()
    )));
    setTaxId(query.data.tax_id ?? "");
    const rawType = query.data.tax_id_type?.toLowerCase();
    setTaxIdType(rawType === "gstin" || rawType === "vat" || rawType === "other" ? rawType : "");
    setLegalName(query.data.legal_name ?? "");
    setAddress(query.data.address ?? "");
    setPostalCode(query.data.postal_code ?? "");
    setIsTaxRegistered(query.data.is_tax_registered);
    setLoadedScope(scope);
  }, [query.data, loadedScope, scope]);

  const mutation = useMutation({
    mutationFn: async () => parseEnterpriseMerchantTaxProfile(await updateMerchantTaxProfile(
      {
        country: country.trim().toUpperCase(),
        state: state.trim() || null,
        tax_id: taxId.trim() || null,
        tax_id_type: isTaxRegistered && taxIdType ? taxIdType : null,
        legal_name: legalName.trim() || null,
        address: address.trim() || null,
        postal_code: postalCode.trim() || null,
        is_tax_registered: isTaxRegistered,
      },
      REQUEST_OPTIONS,
    ), tenantId),
    onSuccess: (profile) => {
      queryClient.setQueryData(queryKey, profile);
      setLoadedScope(scope);
      setIsConfirmationOpen(false);
    },
  });

  const handleSave = () => {
    if (!/^[A-Z]{2}$/.test(country.trim().toUpperCase())) {
      setValidationError(t("merchantTaxProfileCountryRequired"));
      return;
    }
    if (country.trim().toUpperCase() === "US" && !postalCode.trim()) {
      setValidationError(t("merchantTaxProfilePostalCodeRequired"));
      return;
    }
    if (postalCode.length > 20) {
      setValidationError(t("merchantTaxProfilePostalCodeTooLong"));
      return;
    }
    if (isTaxRegistered && !taxId.trim()) {
      setValidationError(t("merchantTaxProfileTaxIdRequired"));
      return;
    }
    if (isTaxRegistered && !taxIdType) {
      setValidationError(t("merchantTaxProfileTaxIdTypeRequired"));
      return;
    }
    setValidationError(null);
    mutation.reset();
    setIsConfirmationOpen(true);
  };

  const handleCountryChange = (nextCountry: string) => {
    setCountry(nextCountry);
    setState("");
    setPostalCode("");
    setIsCustomState(false);
  };
  const handleStateChange = (nextState: string) => {
    if (nextState === CUSTOM_STATE_VALUE) {
      setState("");
      setIsCustomState(true);
      return;
    }
    setState(nextState);
    setIsCustomState(false);
  };

  const isMissingProfile = query.isError && isMissingEnterpriseMerchantTaxProfile(query.error);
  const canEdit = Boolean((query.data && loadedScope === scope) || isMissingProfile);
  const taxIdPlaceholder = taxIdType === "gstin"
    ? t("merchantTaxIdPlaceholderGstin")
    : taxIdType === "vat"
      ? t("merchantTaxIdPlaceholderVat")
      : taxIdType === "other"
        ? t("merchantTaxIdPlaceholderOther")
        : t("merchantTaxIdPlaceholderDefault");
  const confirmationSummary = t("merchantTaxProfileConfirmSummary", {
    country: country.trim().toUpperCase(),
    state: state.trim() || t("merchantTaxProfileNotProvided"),
    postalCode: postalCode.trim() || t("merchantTaxProfileNotProvided"),
    legalName: legalName.trim() || t("merchantTaxProfileNotProvided"),
    address: address.trim() || t("merchantTaxProfileNotProvided"),
    registrationStatus: t(isTaxRegistered ? "registered" : "notRegistered"),
    taxIdType: isTaxRegistered
      ? t(taxIdType === "gstin" ? "merchantTaxIdTypeGstin" : taxIdType === "vat" ? "merchantTaxIdTypeVat" : "merchantTaxIdTypeOther")
      : t("merchantTaxProfileNotApplicable"),
    taxId: taxId.trim() || t("merchantTaxProfileNotProvided"),
  });
  const saveErrorMessage = t(merchantTaxProfileSaveErrorKey(mutation.error));

  return (
    <section className="rounded-2xl border border-[#e1ebe6] bg-white p-4 shadow-sm sm:p-5" aria-labelledby="merchant-tax-profile-title">
      <h2 id="merchant-tax-profile-title" className="text-base font-bold text-[#06201c]">{t("merchantTaxProfileTitle")}</h2>
      <p className="mt-1 text-sm text-[#52736a]">{t("merchantTaxProfileEditDescription")}</p>
      <p className="mt-2 rounded-xl border border-[#edf3f0] bg-[#f9fcfa] p-3 text-xs leading-5 text-[#52736a]" role="status">{t("merchantTaxProfilePlatformDependency")}</p>
      {query.isPending || (query.data !== undefined && loadedScope !== scope) ? <p className="mt-3 text-sm text-[#52736a]" role="status">{t("merchantTaxProfileLoading")}</p> : null}
      {isMissingProfile ? <p className="mt-3 rounded-xl border border-[#edf3f0] bg-[#f9fcfa] px-3.5 py-2.5 text-sm text-[#52736a]" role="status">{t("merchantTaxProfileMissing")}</p> : null}
      {query.isError && !isMissingProfile ? <div className="mt-3"><FinanceRecordError error={query.error} onRetry={() => void query.refetch()} /></div> : null}
      {canEdit ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-semibold text-[#31594d]">{t("merchantCountry")}
            <EnterpriseSearchableSelectField value={country} options={COUNTRY_OPTIONS} placeholder={t("merchantCountryPlaceholder")} onChange={handleCountryChange} descriptionId={`${fieldId}-country-help`} />
            <span id={`${fieldId}-country-help`} className="mt-1 block text-xs font-normal text-[#52736a]">{t("merchantCountryHelper")}</span>
          </label>
          <div className="text-sm font-semibold text-[#31594d]">
            <label>{t("merchantState")}
              {stateOptions.length > 0 && !isCustomState ? (
                <EnterpriseSearchableSelectField value={state} options={stateSelectOptions} placeholder={t("merchantStatePlaceholder")} onChange={handleStateChange} descriptionId={`${fieldId}-state-help`} />
              ) : (
                <input value={state} onChange={(event) => setState(event.target.value)} placeholder={t("merchantStatePlaceholder")} aria-describedby={`${fieldId}-state-help`} className="mt-1 h-10 w-full rounded-lg border border-[#d7e5df] px-3 text-sm" />
              )}
            </label>
            {stateOptions.length > 0 && isCustomState ? <button type="button" onClick={() => { setState(""); setIsCustomState(false); }} className="mt-1 text-xs font-semibold text-[#1f6a58] underline">{t("merchantStateUseList")}</button> : null}
            <span id={`${fieldId}-state-help`} className="mt-1 block text-xs font-normal text-[#52736a]">{t("merchantStateHelper")}</span>
          </div>
          <label className="text-sm font-semibold text-[#31594d]">{t("merchantPostalCode")}
            <input value={postalCode} onChange={(event) => setPostalCode(event.target.value)} placeholder={t("merchantPostalCodePlaceholder")} maxLength={20} aria-describedby={`${fieldId}-postal-code-help`} className="mt-1 h-10 w-full rounded-lg border border-[#d7e5df] px-3 text-sm" />
            <span id={`${fieldId}-postal-code-help`} className="mt-1 block text-xs font-normal text-[#52736a]">{t("merchantPostalCodeHelper")}</span>
          </label>
          <label className="text-sm font-semibold text-[#31594d]">{t("merchantLegalName")}
            <input value={legalName} onChange={(event) => setLegalName(event.target.value)} placeholder={t("merchantLegalNamePlaceholder")} aria-describedby={`${fieldId}-legal-name-help`} className="mt-1 h-10 w-full rounded-lg border border-[#d7e5df] px-3 text-sm" />
            <span id={`${fieldId}-legal-name-help`} className="mt-1 block text-xs font-normal text-[#52736a]">{t("merchantLegalNameHelper")}</span>
          </label>
          <label className="text-sm font-semibold text-[#31594d]">{t("merchantAddress")}
            <input value={address} onChange={(event) => setAddress(event.target.value)} placeholder={t("merchantAddressPlaceholder")} aria-describedby={`${fieldId}-address-help`} className="mt-1 h-10 w-full rounded-lg border border-[#d7e5df] px-3 text-sm" />
            <span id={`${fieldId}-address-help`} className="mt-1 block text-xs font-normal text-[#52736a]">{t("merchantAddressHelper")}</span>
          </label>
          <label className="text-sm font-semibold text-[#31594d]">{t("merchantTaxIdType")}
            <select value={taxIdType} onChange={(event) => setTaxIdType(event.target.value as TaxIdType)} disabled={!isTaxRegistered} aria-describedby={`${fieldId}-tax-id-type-help`} className="mt-1 h-10 w-full rounded-lg border border-[#d7e5df] bg-white px-3 text-sm disabled:bg-[#f4faf7]">
              <option value="" disabled>{t("merchantTaxIdTypePlaceholder")}</option>
              <option value="gstin">{t("merchantTaxIdTypeGstin")}</option>
              <option value="vat">{t("merchantTaxIdTypeVat")}</option>
              <option value="other">{t("merchantTaxIdTypeOther")}</option>
            </select>
            <span id={`${fieldId}-tax-id-type-help`} className="mt-1 block text-xs font-normal text-[#52736a]">{t("merchantTaxIdTypeHelper")}</span>
          </label>
          <label className="text-sm font-semibold text-[#31594d]">{t("merchantTaxId")}
            <input value={taxId} onChange={(event) => setTaxId(event.target.value)} placeholder={taxIdPlaceholder} aria-describedby={`${fieldId}-tax-id-help`} className="mt-1 h-10 w-full rounded-lg border border-[#d7e5df] px-3 text-sm" />
            <span id={`${fieldId}-tax-id-help`} className="mt-1 block text-xs font-normal text-[#52736a]">{t(isTaxRegistered ? "merchantTaxIdHelperRegistered" : "merchantTaxIdHelperUnregistered")}</span>
          </label>
          <label className="flex items-center gap-2 pt-1 text-sm text-[#31594d] sm:col-span-2"><input type="checkbox" checked={isTaxRegistered} onChange={(event) => setIsTaxRegistered(event.target.checked)} aria-describedby={`${fieldId}-registration-help`} /> {t("merchantTaxRegistered")}</label>
          <p id={`${fieldId}-registration-help`} className="-mt-2 text-xs text-[#52736a] sm:col-span-2">{t("merchantTaxRegisteredHelper")}</p>
          <div className="sm:col-span-2 flex flex-wrap items-center gap-3">
            <button type="button" disabled={mutation.isPending} onClick={handleSave} className="w-full rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-bold text-white disabled:opacity-60 sm:w-auto">{mutation.isPending ? t("merchantTaxProfileSaving") : t("merchantTaxProfileSave")}</button>
            {validationError ? <p className="text-sm text-[#b42318]" role="alert">{validationError}</p> : null}
            {mutation.isError && !isConfirmationOpen ? <p className="text-sm text-[#b42318]" role="alert">{saveErrorMessage}</p> : null}
            {mutation.isSuccess ? <p className="text-sm font-medium text-[#167550]" role="status">{t("merchantTaxProfileSaved")}</p> : null}
          </div>
        </div>
      ) : null}
      <ConfirmationDialog
        open={isConfirmationOpen}
        title={t("merchantTaxProfileConfirmTitle")}
        description={confirmationSummary}
        confirmLabel={t("merchantTaxProfileConfirmSave")}
        cancelLabel={t("cancelEdit")}
        pending={mutation.isPending}
        error={mutation.isError ? saveErrorMessage : null}
        onCancel={() => setIsConfirmationOpen(false)}
        onConfirm={() => mutation.mutate()}
      />
    </section>
  );
}
