"use client";

/* eslint-disable @next/next/no-img-element */

import { useEffect, useState, type ChangeEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getInvoiceTemplates, updateInvoiceTemplate, uploadCommerceFile } from "@ihp/commerce";
import { useTranslation } from "react-i18next";
import { ConfirmationDialog } from "@ihp/ui";

import { assertEnterpriseInvoiceTemplateTenant, enterpriseRefundsInvoicesQueryKeys } from "@/lib/enterprise-refunds-invoices";
import { FinanceRecordError } from "./EnterpriseFinanceRecordStates";
import EnterpriseSearchableSelectField from "./EnterpriseSearchableSelectField";

const REQUEST_OPTIONS = { baseUrl: "/api/enterprise-commerce" } as const;
const ACCEPTED_LOGO_TYPES = ["image/png", "image/jpeg", "image/webp"];
const MAX_LOGO_BYTES = 2 * 1024 * 1024;
const LOCALE_OPTIONS = ["en-IN", "en-US", "en-GB", "de-DE", "fr-FR", "en-AE", "en-SG", "en-AU", "en-CA"].map((value) => ({ value, label: value }));

function validPrefix(value: string): boolean {
  return /^[A-Z0-9]{2,6}$/.test(value) && !["CN", "DN", "SET"].includes(value);
}

function validHex(value: string): boolean {
  return /^#[0-9A-Fa-f]{6}$/.test(value);
}

function logoStatusKey(status: string | null | undefined): string {
  switch (status) {
    case "none": return "logoStatusNone";
    case "ok": return "logoStatusOk";
    case "external_url_not_rendered": return "logoStatusExternal";
    case "file_not_found": return "logoStatusMissing";
    case "unsupported_format": return "logoStatusUnsupported";
    case "too_large": return "logoStatusTooLarge";
    default: return "logoStatusUnknown";
  }
}

function validLogoUrl(value: string): boolean {
  if (!value) return true;
  if (value.length > 500 || /[\u0000-\u001f]/.test(value)) return false;
  try {
    if (value.startsWith("/")) {
      if (value.startsWith("//")) return false;
      return new URL(value, window.location.origin).origin === window.location.origin;
    }
    if (!/^https?:\/\//i.test(value)) return false;
    const url = new URL(value);
    return (url.protocol === "http:" || url.protocol === "https:") && !url.username && !url.password;
  } catch {
    return false;
  }
}

function logoPreviewUrl(value: string): string {
  if (!validLogoUrl(value)) return "";
  try {
    const url = new URL(value, window.location.origin);
    const uploadedLogo = url.origin === window.location.origin
      ? url.pathname.match(/^\/(?:api\/v1\/)?uploads\/invoice-logos\/([a-f0-9]{32}(?:\.[a-z0-9]{1,10})?)$/i)
      : null;
    if (uploadedLogo) return `/api/enterprise-commerce/uploads/invoice-logos/${encodeURIComponent(uploadedLogo[1])}`;
  } catch {
    return "";
  }
  return "";
}

/** Provides tenant-validated invoice-template editing and authenticated logo upload/preview. */
export default function EnterpriseInvoiceTemplateCard({ accountId, tenantId, enterpriseId }: { accountId: string; tenantId: string; enterpriseId: string }) {
  const { t } = useTranslation("enterpriseFinanceRecords");
  const queryClient = useQueryClient();
  const keys = enterpriseRefundsInvoicesQueryKeys(accountId, tenantId, enterpriseId);
  const query = useQuery({
    queryKey: keys.invoiceTemplates,
    queryFn: async () => assertEnterpriseInvoiceTemplateTenant(await getInvoiceTemplates({}, REQUEST_OPTIONS), tenantId),
    enabled: Boolean(tenantId),
    retry: false,
    staleTime: 30_000,
  });
  const [form, setForm] = useState({
    display_name: "", logo_url: "", address: "", number_prefix: "", locale: "",
    accent_color: "#1f6a58", footer_text: "", terms: "", show_exchange_rate: false,
  });
  const [loadedScope, setLoadedScope] = useState<string | null>(null);
  const [logoUploadError, setLogoUploadError] = useState("");
  const [confirmSave, setConfirmSave] = useState(false);
  const scope = `${accountId}:${tenantId}:${enterpriseId}`;

  useEffect(() => {
    if (query.data && loadedScope !== scope) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setForm({
        display_name: query.data.display_name ?? "",
        logo_url: query.data.logo_url ?? "",
        address: query.data.address ?? "",
        number_prefix: query.data.number_prefix ?? "",
        locale: query.data.locale ?? "",
        accent_color: query.data.accent_color ?? "#1f6a58",
        footer_text: query.data.footer_text ?? "",
        terms: query.data.terms ?? "",
        show_exchange_rate: Boolean(query.data.show_exchange_rate),
      });
      setLoadedScope(scope);
    }
  }, [query.data, loadedScope, scope]);

  const mutation = useMutation({
    mutationFn: () => updateInvoiceTemplate(form, REQUEST_OPTIONS),
    onSuccess: () => {
      setConfirmSave(false);
      void queryClient.invalidateQueries({ queryKey: keys.invoiceTemplates });
    },
  });
  const uploadMutation = useMutation({
    mutationFn: (file: File) => uploadCommerceFile(file, "invoice-logos", REQUEST_OPTIONS),
    onSuccess: (upload) => {
      if (!validLogoUrl(upload.url)) {
        setLogoUploadError(t("logoUploadInvalidResponse"));
        return;
      }
      setForm((current) => ({ ...current, logo_url: upload.url }));
      setLogoUploadError("");
    },
  });

  const canSave = (!form.number_prefix || validPrefix(form.number_prefix))
    && validHex(form.accent_color)
    && validLogoUrl(form.logo_url);

  const handleLogoFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    if (!ACCEPTED_LOGO_TYPES.includes(file.type) || file.size === 0 || file.size > MAX_LOGO_BYTES) {
      setLogoUploadError(t("logoUploadValidation"));
      uploadMutation.reset();
      return;
    }
    setLogoUploadError("");
    uploadMutation.mutate(file);
  };

  return (
    <section className="rounded-2xl border border-[#e1ebe6] bg-white p-4 shadow-sm sm:p-5" aria-labelledby="enterprise-invoice-template-title">
      <h2 id="enterprise-invoice-template-title" className="text-base font-bold text-[#06201c]">{t("templateInfo")}</h2>
      <p className="mt-1 text-sm text-[#52736a]">{t("templateInfoDescription")}</p>
      <p className="mt-1 text-xs text-[#8a5300]" role="note">{t("invoicePdfTemplateWarning")}</p>
      {query.isPending ? <p role="status" className="mt-3 text-sm text-[#52736a]">{t("templateLoading")}</p> : null}
      {query.isError ? <FinanceRecordError error={query.error} onRetry={() => void query.refetch()} /> : null}
      {query.data && loadedScope === scope ? (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="enterprise-invoice-display-name" className="text-sm font-semibold text-[#31594d]">{t("displayName")}</label>
            <input id="enterprise-invoice-display-name" aria-describedby="enterprise-invoice-display-name-help" value={form.display_name} onChange={(event) => setForm((current) => ({ ...current, display_name: event.target.value }))} placeholder={t("displayNamePlaceholder")} className="mt-1 h-10 w-full rounded-lg border border-[#d7e5df] px-3 text-sm placeholder:text-[#52736a]" />
            <p id="enterprise-invoice-display-name-help" className="mt-1 text-xs leading-5 text-[#52736a]">{t("displayNameHelp")}</p>
          </div>
          <div className="text-sm font-semibold text-[#31594d]">
            <label htmlFor="enterprise-invoice-logo-url">{t("logoUrl")}</label>
            <input id="enterprise-invoice-logo-url" aria-describedby="enterprise-invoice-logo-url-help" value={form.logo_url} onChange={(event) => setForm((current) => ({ ...current, logo_url: event.target.value }))} maxLength={500} placeholder={t("logoUrlPlaceholder")} className="mt-1 h-10 w-full rounded-lg border border-[#d7e5df] px-3 text-sm placeholder:text-[#52736a]" />
            <p id="enterprise-invoice-logo-url-help" className="mt-1 text-xs font-normal leading-5 text-[#52736a]">{t("logoUrlHelp")}</p>
            <label className="mt-2 block" htmlFor="enterprise-invoice-logo-upload">{t("logoUpload")}</label>
            <input id="enterprise-invoice-logo-upload" aria-describedby="enterprise-invoice-logo-upload-help" type="file" accept={ACCEPTED_LOGO_TYPES.join(",")} disabled={uploadMutation.isPending} onChange={handleLogoFile} className="mt-1 block w-full text-xs" />
            <p id="enterprise-invoice-logo-upload-help" className="mt-1 text-xs font-normal leading-5 text-[#52736a]">{t("logoUploadHint")}</p>
            {uploadMutation.isPending ? <p role="status" className="mt-1 text-xs text-[#52736a]">{t("logoUploading")}</p> : null}
            {uploadMutation.isError ? <p role="alert" className="mt-1 text-xs text-[#b42318]">{uploadMutation.error instanceof Error ? uploadMutation.error.message : t("logoUploadFailed")}</p> : null}
            {logoUploadError ? <p role="alert" className="mt-1 text-xs text-[#b42318]">{logoUploadError}</p> : null}
            {form.logo_url && !validLogoUrl(form.logo_url) ? <p role="alert" className="mt-1 text-xs text-[#b42318]">{t("logoUrlInvalid")}</p> : null}
            <div className="mt-2 flex min-h-16 items-center justify-center rounded-lg border border-[#e1ebe6] bg-[#f9fcfa] p-2">
              {logoPreviewUrl(form.logo_url) ? <img src={logoPreviewUrl(form.logo_url)} alt={t("logo")} className="h-12 max-w-40 object-contain" /> : <span className="text-xs font-normal text-[#52736a]">{form.logo_url ? t("logoNotPreviewable") : t("logoNotProvided")}</span>}
            </div>
            <p className="mt-1 text-xs font-normal text-[#52736a]" role="note">{t("logoSavedStatus")} {t(logoStatusKey(query.data.logo_status))}</p>
            {form.logo_url ? <button type="button" onClick={() => setForm((current) => ({ ...current, logo_url: "" }))} className="mt-2 text-xs font-semibold text-[#b42318]">{t("clearLogo")}</button> : null}
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="enterprise-invoice-address" className="text-sm font-semibold text-[#31594d]">{t("address")}</label>
            <textarea id="enterprise-invoice-address" aria-describedby="enterprise-invoice-address-help" value={form.address} onChange={(event) => setForm((current) => ({ ...current, address: event.target.value }))} placeholder={t("addressPlaceholder")} className="mt-1 w-full rounded-lg border border-[#d7e5df] px-3 py-2 text-sm placeholder:text-[#52736a]" rows={2} />
            <p id="enterprise-invoice-address-help" className="mt-1 text-xs leading-5 text-[#52736a]">{t("addressHelp")}</p>
          </div>
          <div>
            <label htmlFor="enterprise-invoice-number-prefix" className="text-sm font-semibold text-[#31594d]">{t("numberPrefix")}</label>
            <input id="enterprise-invoice-number-prefix" aria-invalid={Boolean(form.number_prefix) && !validPrefix(form.number_prefix)} aria-describedby={!validPrefix(form.number_prefix) && form.number_prefix ? "enterprise-invoice-number-prefix-help enterprise-invoice-number-prefix-error" : "enterprise-invoice-number-prefix-help"} value={form.number_prefix} onChange={(event) => setForm((current) => ({ ...current, number_prefix: event.target.value.toUpperCase() }))} maxLength={6} placeholder={t("numberPrefixPlaceholder")} className="mt-1 h-10 w-full rounded-lg border border-[#d7e5df] px-3 text-sm uppercase placeholder:normal-case placeholder:text-[#52736a]" />
            <p id="enterprise-invoice-number-prefix-help" className="mt-1 text-xs leading-5 text-[#52736a]">{t("numberPrefixHelp")}</p>
            {!validPrefix(form.number_prefix) && form.number_prefix ? <p id="enterprise-invoice-number-prefix-error" role="alert" className="mt-1 text-xs text-[#b42318]">{t("prefixInvalid")}</p> : null}
          </div>
          <div>
            <label className="text-sm font-semibold text-[#31594d]">{t("locale")}<EnterpriseSearchableSelectField value={form.locale} options={LOCALE_OPTIONS} placeholder={t("localeSearch")} descriptionId="enterprise-invoice-locale-help" onChange={(value) => setForm((current) => ({ ...current, locale: value }))} /></label>
            <p id="enterprise-invoice-locale-help" className="mt-1 text-xs leading-5 text-[#52736a]">{t("localeHelp")}</p>
          </div>
          <div>
            <span className="text-sm font-semibold text-[#31594d]">{t("accentColor")}</span>
            <div className="mt-1 flex gap-2">
              <input id="enterprise-invoice-accent-color" type="color" aria-label={t("accentColor")} aria-invalid={!validHex(form.accent_color)} aria-describedby="enterprise-invoice-accent-color-help" value={form.accent_color} onChange={(event) => setForm((current) => ({ ...current, accent_color: event.target.value }))} className="h-10 w-12 rounded border border-[#d7e5df]" />
              <label htmlFor="enterprise-invoice-accent-color-hex" className="sr-only">{t("accentColorHex")}</label>
              <input id="enterprise-invoice-accent-color-hex" aria-invalid={!validHex(form.accent_color)} aria-describedby={!validHex(form.accent_color) ? "enterprise-invoice-accent-color-help enterprise-invoice-accent-color-error" : "enterprise-invoice-accent-color-help"} value={form.accent_color} onChange={(event) => setForm((current) => ({ ...current, accent_color: event.target.value }))} placeholder={t("accentColorPlaceholder")} className="h-10 min-w-0 flex-1 rounded-lg border border-[#d7e5df] px-3 text-sm placeholder:text-[#52736a]" />
            </div>
            <p id="enterprise-invoice-accent-color-help" className="mt-1 text-xs leading-5 text-[#52736a]">{t("accentColorHelp")}</p>
            {!validHex(form.accent_color) && form.accent_color ? <p id="enterprise-invoice-accent-color-error" role="alert" className="mt-1 text-xs text-[#b42318]">{t("accentColorInvalid")}</p> : null}
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="enterprise-invoice-footer" className="text-sm font-semibold text-[#31594d]">{t("footer")}</label>
            <textarea id="enterprise-invoice-footer" aria-describedby="enterprise-invoice-footer-help" value={form.footer_text} onChange={(event) => setForm((current) => ({ ...current, footer_text: event.target.value }))} placeholder={t("footerPlaceholder")} className="mt-1 w-full rounded-lg border border-[#d7e5df] px-3 py-2 text-sm placeholder:text-[#52736a]" rows={2} />
            <p id="enterprise-invoice-footer-help" className="mt-1 text-xs leading-5 text-[#52736a]">{t("footerHelp")}</p>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="enterprise-invoice-terms" className="text-sm font-semibold text-[#31594d]">{t("terms")}</label>
            <textarea id="enterprise-invoice-terms" aria-describedby="enterprise-invoice-terms-help" value={form.terms} onChange={(event) => setForm((current) => ({ ...current, terms: event.target.value }))} placeholder={t("termsPlaceholder")} className="mt-1 w-full rounded-lg border border-[#d7e5df] px-3 py-2 text-sm placeholder:text-[#52736a]" rows={2} />
            <p id="enterprise-invoice-terms-help" className="mt-1 text-xs leading-5 text-[#52736a]">{t("termsHelp")}</p>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="enterprise-invoice-show-exchange-rate" className="flex items-center gap-2 text-sm text-[#31594d]"><input id="enterprise-invoice-show-exchange-rate" type="checkbox" aria-describedby="enterprise-invoice-show-exchange-rate-help" checked={form.show_exchange_rate} onChange={(event) => setForm((current) => ({ ...current, show_exchange_rate: event.target.checked }))} /> {t("showExchangeRate")}</label>
            <p id="enterprise-invoice-show-exchange-rate-help" className="mt-1 text-xs leading-5 text-[#52736a]">{t("showExchangeRateHelp")}</p>
          </div>
          <button type="button" disabled={mutation.isPending || !canSave} onClick={() => setConfirmSave(true)} className="rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-bold text-white disabled:opacity-60">{mutation.isPending ? t("saving") : t("saveTemplate")}</button>
          {mutation.isError ? <p className="text-sm text-[#b42318]" role="alert">{mutation.error instanceof Error ? mutation.error.message : t("saveFailed")}</p> : null}
          {mutation.isSuccess ? <p className="text-sm font-medium text-[#167550]" role="status">{t("saved")}</p> : null}
        </div>
      ) : null}
      <ConfirmationDialog
        open={confirmSave}
        title={t("templateConfirmTitle")}
        description={t("templateConfirmDescription", {
          name: form.display_name.trim() || t("displayName"),
          prefix: form.number_prefix || t("defaultInvoicePrefix"),
        })}
        confirmLabel={t("templateConfirmSave")}
        cancelLabel={t("cancelEdit")}
        pending={mutation.isPending}
        error={mutation.isError ? mutation.error instanceof Error ? mutation.error.message : t("saveFailed") : null}
        onCancel={() => { setConfirmSave(false); mutation.reset(); }}
        onConfirm={() => { if (!mutation.isPending && canSave) mutation.mutate(); }}
      />
    </section>
  );
}
