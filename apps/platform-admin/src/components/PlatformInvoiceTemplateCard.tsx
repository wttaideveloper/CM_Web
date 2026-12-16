"use client";

/* eslint-disable @next/next/no-img-element */

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { getInvoiceTemplates, updateInvoiceTemplate, uploadCommerceFile } from "@ihp/commerce";
import { ConfirmationDialog } from "@ihp/ui";
import { platformCommerceRequest } from "@/lib/platform-commerce-client";

const card = "rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm";

function validPrefix(value: string): boolean {
  return /^[A-Z0-9]{2,6}$/.test(value) && !["CN", "DN", "SET"].includes(value);
}

function validHex(value: string): boolean {
  return /^#[0-9A-Fa-f]{6}$/.test(value);
}

function logoPreviewUrl(value: string): string {
  const uploadedLogo = value.match(/^\/api\/v1\/uploads\/invoice-logos\/([a-f0-9]{32}(?:\.[a-z0-9]{1,10})?)$/i);
  if (uploadedLogo) return `/api/platform-super-admin/commerce/uploads/invoice-logos/${encodeURIComponent(uploadedLogo[1])}`;
  return "";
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

export default function PlatformInvoiceTemplateCard() {
  const { t } = useTranslation("platform");
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["platform-commerce", "invoices", "templates", "platform"],
    queryFn: () => getInvoiceTemplates({}, platformCommerceRequest),
    retry: false,
    staleTime: 30_000,
  });
  const [form, setForm] = useState({
    display_name: "",
    logo_url: "",
    address: "",
    number_prefix: "",
    locale: "",
    accent_color: "#1f6a58",
    footer_text: "",
    terms: "",
    show_exchange_rate: false,
  });
  const [loaded, setLoaded] = useState(false);
  const [confirmSave, setConfirmSave] = useState(false);
  const [logoValidationError, setLogoValidationError] = useState(false);
  useEffect(() => {
    if (query.data && !loaded) {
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
      setLoaded(true);
    }
  }, [query.data, loaded]);

  const mutation = useMutation({
    mutationFn: () => updateInvoiceTemplate(form, platformCommerceRequest),
    onSuccess: () => {
      setConfirmSave(false);
      queryClient.invalidateQueries({ queryKey: ["platform-commerce", "invoices", "templates"] });
    },
  });
  const uploadMutation = useMutation({
    mutationFn: (file: File) => uploadCommerceFile(file, "invoice-logos", platformCommerceRequest),
    onSuccess: (upload) => {
      setLogoValidationError(false);
      setForm((current) => ({ ...current, logo_url: upload.url }));
    },
  });

  const canSave =
    (!form.number_prefix || validPrefix(form.number_prefix)) &&
    validHex(form.accent_color);
  const requestSave = () => {
    if (!mutation.isPending && canSave) setConfirmSave(true);
  };

  return (
    <section className={card} aria-labelledby="invoice-template-card-title">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 id="invoice-template-card-title" className="text-lg font-bold text-[#06201c]">{t("invoiceTemplate.title")}</h2>
          <p className="mt-1 text-sm text-[#52736a]">{t("invoiceTemplate.description")}</p>
          <p className="mt-2 text-xs text-[#8a5300]" role="note">{t("invoiceTemplate.pdfTemplateWarning")}</p>
        </div>
        {query.data ? <button type="button" disabled={mutation.isPending || !canSave} onClick={requestSave} className="w-full shrink-0 rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-bold text-white disabled:opacity-60 sm:w-auto">{mutation.isPending ? t("invoiceTemplate.saving") : t("invoiceTemplate.save")}</button> : null}
      </div>
      {query.isPending ? <p className="mt-4 text-sm text-[#52736a]" role="status">{t("invoiceTemplate.loading")}</p> : null}
      {query.isError ? <div className="mt-4" role="alert"><p className="text-sm text-[#b42318]">{query.error instanceof Error ? query.error.message : t("invoiceTemplate.loadFailed")}</p><button type="button" onClick={() => void query.refetch()} className="mt-2 text-sm font-semibold text-[#b42318] underline">{t("invoiceTemplate.retry")}</button></div> : null}
      {query.data ? (
        <div className="mt-4 space-y-5">
          <div role="group" aria-labelledby="invoice-template-business-heading">
            <h3 id="invoice-template-business-heading" className="text-sm font-bold text-[#31594d]">{t("invoiceTemplate.businessDetails")}</h3>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <div className="min-w-0">
                <label htmlFor="invoice-template-display-name" className="text-sm font-semibold text-[#31594d]">{t("invoiceTemplate.displayName")}</label>
                <input id="invoice-template-display-name" aria-describedby="invoice-template-display-name-help" value={form.display_name} onChange={(e) => setForm((c) => ({ ...c, display_name: e.target.value }))} placeholder={t("invoiceTemplate.displayNamePlaceholder")} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm placeholder:text-[#52736a]" />
                <p id="invoice-template-display-name-help" className="mt-1 text-xs leading-5 text-[#52736a]">{t("invoiceTemplate.displayNameHelp")}</p>
              </div>
              <div className="min-w-0">
                <label htmlFor="invoice-template-address" className="text-sm font-semibold text-[#31594d]">{t("invoiceTemplate.address")}</label>
                <textarea id="invoice-template-address" aria-describedby="invoice-template-address-help" value={form.address} onChange={(e) => setForm((c) => ({ ...c, address: e.target.value }))} placeholder={t("invoiceTemplate.addressPlaceholder")} className="mt-1 w-full rounded-xl border border-[#d7e5df] px-3 py-2 text-sm placeholder:text-[#52736a]" rows={2} />
                <p id="invoice-template-address-help" className="mt-1 text-xs leading-5 text-[#52736a]">{t("invoiceTemplate.addressHelp")}</p>
              </div>
            </div>
          </div>
          <div role="group" aria-labelledby="invoice-template-branding-heading" className="border-t border-[#e1ebe6] pt-4">
            <h3 id="invoice-template-branding-heading" className="text-sm font-bold text-[#31594d]">{t("invoiceTemplate.branding")}</h3>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <div className="min-w-0">
                  <label htmlFor="invoice-template-logo-url" className="text-sm font-semibold text-[#31594d]">{t("invoiceTemplate.logoUrl")}</label>
                  <input id="invoice-template-logo-url" aria-describedby="invoice-template-logo-url-help" value={form.logo_url} onChange={(e) => setForm((c) => ({ ...c, logo_url: e.target.value }))} placeholder={t("invoiceTemplate.logoUrlPlaceholder")} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm placeholder:text-[#52736a]" />
                  <p id="invoice-template-logo-url-help" className="mt-1 text-xs leading-5 text-[#52736a]">{t("invoiceTemplate.logoUrlHelp")}</p>
                  {logoPreviewUrl(form.logo_url) ? <img src={logoPreviewUrl(form.logo_url)} alt={t("invoiceTemplate.logoUrl")} className="mt-2 h-12 max-w-40 rounded border border-[#e1ebe6] object-contain" /> : null}
                  {form.logo_url && !logoPreviewUrl(form.logo_url) ? <p className="mt-1 text-xs text-[#8a5300]" role="note">{t("invoiceTemplate.logoNotPreviewable")}</p> : null}
              </div>
              <div className="min-w-0 text-sm font-semibold text-[#31594d]">
                  <label htmlFor="invoice-template-logo-upload">{t("invoiceTemplate.uploadLogo")}</label>
                  <input
                    id="invoice-template-logo-upload"
                    aria-describedby="invoice-template-logo-upload-help"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    disabled={uploadMutation.isPending}
                    onChange={(event) => {
                      const file = event.currentTarget.files?.[0];
                      event.currentTarget.value = "";
                      if (!file) return;
                      if (!["image/png", "image/jpeg", "image/webp"].includes(file.type.toLowerCase()) || file.size === 0 || file.size > 2 * 1024 * 1024) {
                        setLogoValidationError(true);
                        uploadMutation.reset();
                        return;
                      }
                      setLogoValidationError(false);
                      uploadMutation.mutate(file);
                    }}
                    className="mt-1 block w-full text-sm font-normal"
                  />
                  <p id="invoice-template-logo-upload-help" className="mt-1 text-xs font-normal leading-5 text-[#52736a]">{t("invoiceTemplate.uploadLogoHint")}</p>
                  <p className="mt-1 text-xs font-normal text-[#52736a]" role="note">{t("invoiceTemplate.savedLogoStatus")} {t(`invoiceTemplate.${logoStatusKey(query.data.logo_status)}`)}</p>
                  {logoValidationError ? <p className="mt-1 text-xs text-[#b42318]" role="alert">{t("invoiceTemplate.logoUploadValidation")}</p> : null}
                  {uploadMutation.isPending ? <p className="mt-1 text-xs text-[#52736a]" role="status">{t("invoiceTemplate.uploadingLogo")}</p> : null}
                  {uploadMutation.isError ? <p className="mt-1 text-xs text-[#b42318]" role="alert">{uploadMutation.error instanceof Error ? uploadMutation.error.message : t("invoiceTemplate.uploadLogoFailed")}</p> : null}
                  {uploadMutation.isSuccess ? <p className="mt-1 text-xs text-[#167550]" role="status">{t("invoiceTemplate.logoUploaded")}</p> : null}
              </div>
            </div>
          </div>
          <div role="group" aria-labelledby="invoice-template-format-heading" className="border-t border-[#e1ebe6] pt-4">
            <h3 id="invoice-template-format-heading" className="text-sm font-bold text-[#31594d]">{t("invoiceTemplate.numberingAndFormat")}</h3>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <div className="min-w-0">
                  <label htmlFor="invoice-template-number-prefix" className="text-sm font-semibold text-[#31594d]">{t("invoiceTemplate.numberPrefix")}</label>
                  <input id="invoice-template-number-prefix" aria-invalid={Boolean(form.number_prefix) && !validPrefix(form.number_prefix)} aria-describedby={form.number_prefix && !validPrefix(form.number_prefix) ? "invoice-template-number-prefix-help invoice-template-number-prefix-error" : "invoice-template-number-prefix-help"} value={form.number_prefix} onChange={(e) => setForm((c) => ({ ...c, number_prefix: e.target.value.toUpperCase() }))} maxLength={6} placeholder={t("invoiceTemplate.numberPrefixPlaceholder")} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm uppercase placeholder:normal-case placeholder:text-[#52736a]" />
                  <p id="invoice-template-number-prefix-help" className="mt-1 text-xs leading-5 text-[#52736a]">{t("invoiceTemplate.numberPrefixHelp")}</p>
                  {!validPrefix(form.number_prefix) && form.number_prefix ? <p id="invoice-template-number-prefix-error" className="mt-1 text-xs text-[#b42318]" role="alert">{t("invoiceTemplate.prefixError")}</p> : null}
              </div>
              <div className="min-w-0">
                  <label htmlFor="invoice-template-locale" className="text-sm font-semibold text-[#31594d]">{t("invoiceTemplate.locale")}</label>
                  <input id="invoice-template-locale" aria-describedby="invoice-template-locale-help" value={form.locale} onChange={(e) => setForm((c) => ({ ...c, locale: e.target.value }))} placeholder={t("invoiceTemplate.localePlaceholder")} className="mt-1 h-10 w-full rounded-xl border border-[#d7e5df] px-3 text-sm placeholder:text-[#52736a]" />
                  <p id="invoice-template-locale-help" className="mt-1 text-xs leading-5 text-[#52736a]">{t("invoiceTemplate.localeHelp")}</p>
              </div>
              <div className="min-w-0">
                  <label htmlFor="invoice-template-accent-color" className="text-sm font-semibold text-[#31594d]">{t("invoiceTemplate.accentColor")}</label>
                  <div className="mt-1 flex max-w-lg gap-2">
                    <input id="invoice-template-accent-color" type="color" aria-invalid={!validHex(form.accent_color)} aria-describedby="invoice-template-accent-color-help" value={form.accent_color} onChange={(e) => setForm((c) => ({ ...c, accent_color: e.target.value }))} className="h-10 w-12 rounded border border-[#d7e5df]" />
                    <label htmlFor="invoice-template-accent-color-hex" className="sr-only">{t("invoiceTemplate.accentColorHex")}</label>
                    <input id="invoice-template-accent-color-hex" aria-invalid={!validHex(form.accent_color)} aria-describedby="invoice-template-accent-color-help" value={form.accent_color} onChange={(e) => setForm((c) => ({ ...c, accent_color: e.target.value }))} placeholder={t("invoiceTemplate.accentColorPlaceholder")} className="h-10 min-w-0 flex-1 rounded-xl border border-[#d7e5df] px-3 text-sm placeholder:text-[#52736a]" />
                  </div>
                  <p id="invoice-template-accent-color-help" className="mt-1 text-xs leading-5 text-[#52736a]">{t("invoiceTemplate.accentColorHelp")}</p>
                  {!validHex(form.accent_color) && form.accent_color ? <p className="mt-1 text-xs text-[#b42318]" role="alert">{t("invoiceTemplate.accentError")}</p> : null}
              </div>
              <div className="min-w-0">
                  <label htmlFor="invoice-template-show-exchange-rate" className="flex items-center gap-2 text-sm text-[#31594d]">
                    <input id="invoice-template-show-exchange-rate" type="checkbox" aria-describedby="invoice-template-show-exchange-rate-help" checked={form.show_exchange_rate} onChange={(e) => setForm((c) => ({ ...c, show_exchange_rate: e.target.checked }))} /> {t("invoiceTemplate.showExchangeRate")}
                  </label>
                  <p id="invoice-template-show-exchange-rate-help" className="mt-1 text-xs leading-5 text-[#52736a]">{t("invoiceTemplate.showExchangeRateHelp")}</p>
              </div>
            </div>
          </div>
          <div role="group" aria-labelledby="invoice-template-copy-heading" className="border-t border-[#e1ebe6] pt-4">
            <h3 id="invoice-template-copy-heading" className="text-sm font-bold text-[#31594d]">{t("invoiceTemplate.footerAndTerms")}</h3>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <div className="min-w-0">
                  <label htmlFor="invoice-template-footer" className="text-sm font-semibold text-[#31594d]">{t("invoiceTemplate.footer")}</label>
                  <textarea id="invoice-template-footer" aria-describedby="invoice-template-footer-help" value={form.footer_text} onChange={(e) => setForm((c) => ({ ...c, footer_text: e.target.value }))} placeholder={t("invoiceTemplate.footerPlaceholder")} className="mt-1 w-full rounded-xl border border-[#d7e5df] px-3 py-2 text-sm placeholder:text-[#52736a]" rows={2} />
                  <p id="invoice-template-footer-help" className="mt-1 text-xs leading-5 text-[#52736a]">{t("invoiceTemplate.footerHelp")}</p>
              </div>
              <div className="min-w-0">
                  <label htmlFor="invoice-template-terms" className="text-sm font-semibold text-[#31594d]">{t("invoiceTemplate.terms")}</label>
                  <textarea id="invoice-template-terms" aria-describedby="invoice-template-terms-help" value={form.terms} onChange={(e) => setForm((c) => ({ ...c, terms: e.target.value }))} placeholder={t("invoiceTemplate.termsPlaceholder")} className="mt-1 w-full rounded-xl border border-[#d7e5df] px-3 py-2 text-sm placeholder:text-[#52736a]" rows={2} />
                  <p id="invoice-template-terms-help" className="mt-1 text-xs leading-5 text-[#52736a]">{t("invoiceTemplate.termsHelp")}</p>
              </div>
            </div>
          </div>
          <div className="flex flex-col gap-3 border-t border-[#e1ebe6] pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 flex-1">
              {mutation.isError ? <p className="text-sm text-[#b42318]" role="alert">{mutation.error instanceof Error ? mutation.error.message : t("invoiceTemplate.saveFailed")}</p> : null}
              {mutation.isSuccess ? <p className="text-sm font-medium text-[#167550]" role="status">{t("invoiceTemplate.saved")}</p> : null}
            </div>
            <button type="button" disabled={mutation.isPending || !canSave} onClick={requestSave} className="w-full rounded-full bg-[#1f6a58] px-4 py-2 text-sm font-bold text-white disabled:opacity-60 sm:w-auto">{mutation.isPending ? t("invoiceTemplate.saving") : t("invoiceTemplate.save")}</button>
          </div>
        </div>
      ) : null}
      <ConfirmationDialog
        open={confirmSave}
        title={t("invoiceTemplate.confirmTitle")}
        description={t("invoiceTemplate.confirmDescription", {
          name: form.display_name.trim() || t("invoiceTemplate.displayName"),
          prefix: form.number_prefix || t("invoiceTemplate.defaultPrefix"),
        })}
        confirmLabel={t("invoiceTemplate.confirmSave")}
        cancelLabel={t("currencyForms.cancel")}
        pending={mutation.isPending}
        error={mutation.isError ? mutation.error instanceof Error ? mutation.error.message : t("invoiceTemplate.saveFailed") : null}
        onCancel={() => { setConfirmSave(false); mutation.reset(); }}
        onConfirm={() => { if (!mutation.isPending && canSave) mutation.mutate(); }}
      />
    </section>
  );
}