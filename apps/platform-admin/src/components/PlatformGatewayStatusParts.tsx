"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";

import { getGatewayProviderNameKey, isAbsoluteHttpUrl, type GatewayProviderView } from "./platform-gateway-status";

export function StatusBadge({ label, active }: { label: string; active: boolean }) {
  return (
    <span
      className={
        active
          ? "inline-flex items-center rounded-full bg-[#e8f6ee] px-2.5 py-0.5 text-xs font-bold text-[#167550]"
          : "inline-flex items-center rounded-full bg-[#f1f5f3] px-2.5 py-0.5 text-xs font-semibold text-[#52736a]"
      }
    >
      {label}
    </span>
  );
}

export function ProviderCard({
  provider,
  isSelected,
  onOpen,
}: {
  provider: GatewayProviderView;
  isSelected: boolean;
  onOpen: (id: string) => void;
}) {
  const { t } = useTranslation("platform");
  const providerName = t(getGatewayProviderNameKey(provider.id));
  const isPlatformDefault = provider.isPlatformDefault === true;
  const providerDefaultLabel = provider.isPlatformDefault === null
    ? t("gateway.notSupplied")
    : t(isPlatformDefault ? "gateway.platformDefault" : "gateway.notPlatformDefault");
  const configuredLabel = provider.isConfigured === null
    ? t("gateway.notSupplied")
    : t(provider.isConfigured ? "gateway.configured" : "gateway.notConfigured");
  const verificationLabel = provider.webhookVerificationConfigured === null
    ? t("gateway.notSupplied")
    : t(provider.webhookVerificationConfigured ? "gateway.verificationAvailable" : "gateway.notConfigured");
  const publishableLabel = provider.publishableKeySet === null
    ? t("gateway.notApplicable")
    : t(provider.publishableKeySet ? "gateway.publishableKeySet" : "gateway.publishableKeyMissing");
  return (
    <article
      className={`flex h-full flex-col rounded-2xl border bg-white p-5 shadow-sm transition ${
        isSelected ? "border-[#1f6a58] ring-1 ring-[#1f6a58]" : "border-[#e1ebe6]"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-lg font-bold text-[#06201c]">{providerName}</h3>
            <StatusBadge label={providerDefaultLabel} active={isPlatformDefault} />
          </div>
        </div>
        <span
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#e8f6ee] text-lg font-bold text-[#1f6a58]"
          aria-hidden="true"
        >
          {providerName.charAt(0)}
        </span>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className="text-xs font-semibold text-[#52736a]">{t("gateway.configuration")}</dt>
          <dd className="mt-1 font-semibold text-[#06201c]">{configuredLabel}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold text-[#52736a]">{t("gateway.environment")}</dt>
          <dd className="mt-1 font-semibold capitalize text-[#06201c]">{provider.mode ?? t("gateway.notSupplied")}</dd>
        </div>
        <div className="col-span-2">
          <dt className="text-xs font-semibold text-[#52736a]">{t("gateway.webhookVerification")}</dt>
          <dd className="mt-1 font-semibold text-[#06201c]">{verificationLabel}</dd>
        </div>
        <div className="col-span-2">
          <dt className="text-xs font-semibold text-[#52736a]">{t("gateway.enterpriseAssignments")}</dt>
          <dd className="mt-1 font-semibold text-[#06201c]">
            {provider.assignedBusinesses === null ? t("gateway.notSupplied") : provider.assignedBusinesses}
          </dd>
        </div>
        <div className="col-span-2">
          <dt className="text-xs font-semibold text-[#52736a]">{t("gateway.publishableKey")}</dt>
          <dd className="mt-1 font-semibold text-[#06201c]">{publishableLabel}</dd>
        </div>
      </dl>

      <div className="mt-auto pt-5">
        <button
          type="button"
          onClick={() => onOpen(provider.id)}
          className={`rounded-full border px-4 py-2 text-sm font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f6a58] ${
            isSelected
              ? "border-[#1f6a58] bg-[#e8f6ee] text-[#1f6a58]"
              : "border-[#d7e5df] text-[#1f6a58] hover:bg-[#f4faf7]"
          }`}
        >
          {isSelected ? t("gateway.viewingDetails") : t("gateway.viewDetails")}
        </button>
      </div>
    </article>
  );
}

export function ProviderDetails({ provider, onClose }: { provider: GatewayProviderView; onClose: () => void }) {
  const { t } = useTranslation("platform");
  const providerName = t(getGatewayProviderNameKey(provider.id));
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const webhookUrl = provider.webhookUrl;
  const canCopyWebhook = isAbsoluteHttpUrl(webhookUrl);
  const isPlatformDefault = provider.isPlatformDefault === true;
  const providerDefaultLabel = provider.isPlatformDefault === null
    ? t("gateway.notSupplied")
    : t(isPlatformDefault ? "gateway.platformDefault" : "gateway.notPlatformDefault");
  const configuredLabel = provider.isConfigured === null
    ? t("gateway.notSupplied")
    : t(provider.isConfigured ? "gateway.configured" : "gateway.notConfigured");
  const verificationLabel = provider.webhookVerificationConfigured === null
    ? t("gateway.notSupplied")
    : t(provider.webhookVerificationConfigured ? "gateway.verificationAvailable" : "gateway.notConfigured");
  const publishableLabel = provider.publishableKeySet === null
    ? t("gateway.notApplicable")
    : t(provider.publishableKeySet ? "gateway.publishableKeySet" : "gateway.publishableKeyMissing");
  const copyWebhookUrl = async () => {
    if (webhookUrl === null) return;
    if (typeof navigator === "undefined" || !navigator.clipboard) {
      setCopyError(true);
      return;
    }
    try {
      await navigator.clipboard.writeText(webhookUrl);
      setCopied(true);
      setCopyError(false);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
      setCopyError(true);
    }
  };

  return (
    <section
      className="rounded-2xl border border-[#b9d8ce] bg-white p-5 shadow-sm sm:p-6"
      aria-labelledby="gateway-status-details-title"
    >
      <div className="flex flex-col gap-3 border-b border-[#edf3f0] pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#52736a]">{t("gateway.gatewayDetails")}</p>
          <div className="mt-1 flex items-center gap-2.5">
            <h2 id="gateway-status-details-title" className="text-xl font-bold text-[#06201c]">{providerName}</h2>
            <StatusBadge label={providerDefaultLabel} active={isPlatformDefault} />
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="self-start rounded-full border border-[#d7e5df] px-4 py-2 text-sm font-semibold text-[#52736a] hover:bg-[#f4faf7]"
        >
          {t("gateway.closeDetails")}
        </button>
      </div>

      <dl className="mt-5 grid gap-4 md:grid-cols-2">
        <div>
          <dt className="text-sm font-semibold text-[#31594d]">{t("gateway.configuration")}</dt>
          <dd className="mt-1 text-sm text-[#06201c]">{configuredLabel}</dd>
        </div>
        <div>
          <dt className="text-sm font-semibold text-[#31594d]">{t("gateway.environment")}</dt>
          <dd className="mt-1 text-sm capitalize text-[#06201c]">{provider.mode ?? t("gateway.notSupplied")}</dd>
        </div>
        <div>
          <dt className="text-sm font-semibold text-[#31594d]">{t("gateway.webhookVerification")}</dt>
          <dd className="mt-1 text-sm text-[#06201c]">{verificationLabel}</dd>
          <p className="mt-1 text-xs text-[#52736a]">{t("gateway.webhookVerificationHelper")}</p>
        </div>
        <div>
          <dt className="text-sm font-semibold text-[#31594d]">{t("gateway.publishableKey")}</dt>
          <dd className="mt-1 text-sm text-[#06201c]">{publishableLabel}</dd>
        </div>
        <div>
          <dt className="text-sm font-semibold text-[#31594d]">{t("gateway.enterpriseAssignments")}</dt>
          <dd className="mt-1 text-sm text-[#06201c]">
            {provider.assignedBusinesses === null ? t("gateway.notSupplied") : provider.assignedBusinesses}
          </dd>
        </div>
        <div>
          <dt className="text-sm font-semibold text-[#31594d]">{t("gateway.requiredWebhookEvents")}</dt>
          <dd className="mt-1 flex flex-wrap gap-2">
            {provider.webhookEvents.length
              ? provider.webhookEvents.map((event) => (
                <code key={event} className="break-all rounded-lg bg-[#f1f5f3] px-2.5 py-1 text-xs font-medium text-[#31594d]">
                  {event}
                </code>
              ))
              : <span className="text-sm text-[#06201c]">{t("gateway.noWebhookEvents")}</span>}
          </dd>
          <p className="mt-2 text-xs text-[#52736a]">{t("gateway.webhookEventsHelper")}</p>
        </div>
        <div className="md:col-span-2">
          <dt className="text-sm font-semibold text-[#31594d]">{t("gateway.webhookUrl")}</dt>
          <dd className="mt-1 flex flex-wrap items-center gap-2">
            <code className="break-all rounded-lg bg-[#f4faf7] px-2.5 py-1 text-xs text-[#06201c]">
              {provider.webhookUrl ?? t("gateway.notSupplied")}
            </code>
            {canCopyWebhook ? (
              <button
                type="button"
                onClick={() => { setCopyError(false); void copyWebhookUrl(); }}
                className="rounded-full border border-[#d7e5df] px-3 py-1 text-xs font-semibold text-[#1f6a58] hover:bg-[#f4faf7]"
              >
                {copied ? t("gateway.copied") : t("gateway.copyUrl")}
              </button>
            ) : null}
            {webhookUrl !== null && !canCopyWebhook ? (
              <span className="text-xs text-[#7f2f28]">{t("gateway.copyRequiresAbsoluteUrl")}</span>
            ) : null}
            {copyError ? <span role="alert" className="text-xs font-medium text-[#b42318]">{t("gateway.copyFailed")}</span> : null}
          </dd>
        </div>
      </dl>
    </section>
  );
}

export function GatewayStatusSkeleton() {
  const { t } = useTranslation("platform");
  return (
    <div className="space-y-5" role="status" aria-label={t("gateway.loading")}>
      <div className="h-24 animate-pulse rounded-2xl border border-[#e1ebe6] bg-[#f4faf7]" />
      <div className="grid gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((item) => (
          <div key={item} className="h-24 animate-pulse rounded-2xl border border-[#e1ebe6] bg-[#f4faf7]" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        {[0, 1, 2].map((item) => (
          <div key={item} className="h-52 animate-pulse rounded-2xl border border-[#e1ebe6] bg-[#f4faf7]" />
        ))}
      </div>
    </div>
  );
}

export function GatewayStatusError({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation("platform");
  return (
    <section className="rounded-2xl border border-[#f3d5d1] bg-[#fff7f6] p-6 shadow-sm" role="alert">
      <p className="font-semibold text-[#b42318]">{t("gateway.loadFailed")}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-4 rounded-full border border-[#dba8a2] px-4 py-2 text-sm font-semibold text-[#9c2f24]"
      >
        {t("gateway.retry")}
      </button>
    </section>
  );
}