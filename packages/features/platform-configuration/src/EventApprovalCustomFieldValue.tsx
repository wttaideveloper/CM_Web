"use client";

import { useState } from "react";
import Image from "next/image";
import { SafeRichText } from "@ihp/enterprise-dashboard";
import {
  formatEventFieldValue,
  protectedMediaPreviewUrl,
  type EventFieldDisplayOption,
} from "@ihp/shared";
import { useTranslation } from "react-i18next";
import {
  approvalEventMediaUrls,
  getApprovalEventMediaKind,
  type ApprovalEventMediaKind,
} from "./event-approval-media";
import type { HistoricalEventFormFieldOption } from "./event-approval-review.types";

type Props = {
  label: string;
  stableKey?: string | null;
  renderer?: string | null;
  valueType?: string;
  options?: HistoricalEventFormFieldOption[] | null;
  mediaProxyPath?: string;
  value: unknown;
};

/** Displays one saved approval value using historical field metadata. */
export default function EventApprovalCustomFieldValue({
  label,
  stableKey,
  renderer,
  valueType,
  options,
  mediaProxyPath = "/api/platform-super-admin/event-media",
  value,
}: Props) {
  const { t, i18n } = useTranslation("platformConfiguration");
  const labels = {
    missing: t("eventDetails.fieldDisplay.notProvided"),
    yes: t("eventDetails.fieldDisplay.yes"),
    no: t("eventDetails.fieldDisplay.no"),
    unavailable: t("eventDetails.fieldDisplay.unavailable"),
    linkAvailable: t("eventDetails.fieldDisplay.linkAvailable"),
    openLink: t("eventDetails.fieldDisplay.openLink"),
    sendEmail: t("eventDetails.fieldDisplay.sendEmail"),
    callPhone: t("eventDetails.fieldDisplay.callPhone"),
  };
  const mediaKind = getApprovalEventMediaKind(renderer, label, stableKey, value);
  if (mediaKind) {
    return (
      <CustomEventMediaValue
        label={label}
        kind={mediaKind}
        mediaProxyPath={mediaProxyPath}
        value={value}
      />
    );
  }

  const valueString = typeof value === "string" ? value : "";
  const normalizedType = `${renderer ?? ""} ${valueType ?? ""}`.toLowerCase();
  const isRichText =
    /rich.?text|wysiwyg|formatted.?text|html/.test(normalizedType) ||
    (valueString.includes("<") &&
      /<\/?[a-z][\s\S]*>/i.test(valueString) &&
      !/url|email/i.test(normalizedType));
  if (isRichText) {
    return (
      <SafeRichText
        html={valueString || null}
        className="prose prose-sm mt-1 max-w-none break-words font-normal text-[#284940]"
        fallback={labels.missing}
      />
    );
  }

  const linkType = getLinkType(renderer, valueType);
  if (linkType) {
    return <EventFieldLink value={value} kind={linkType} labels={labels} />;
  }

  const displayOptions = options?.map((option): EventFieldDisplayOption =>
    typeof option === "string"
      ? option
      : { value: option.value, label: option.label },
  );
  const displayValue = formatEventFieldValue(
    value,
    { renderer, value_type: valueType, options: displayOptions },
    labels,
    i18n.resolvedLanguage,
  );
  return (
    <p className="mt-1 whitespace-pre-wrap break-words font-semibold text-[#284940]">
      {displayValue}
    </p>
  );
}

function getLinkType(
  renderer?: string | null,
  valueType?: string,
): "url" | "email" | "phone" | null {
  const type = `${renderer ?? ""} ${valueType ?? ""}`.toLowerCase();
  if (/\b(email|e_mail)\b/.test(type)) return "email";
  if (/\b(phone|telephone|tel)\b/.test(type)) return "phone";
  return /\b(url|website|link|hyperlink)\b/.test(type) ? "url" : null;
}

function EventFieldLink({
  value,
  kind,
  labels,
}: {
  value: unknown;
  kind: "url" | "email" | "phone";
  labels: {
    missing: string;
    unavailable: string;
    openLink: string;
    sendEmail: string;
    callPhone: string;
  };
}) {
  if (typeof value !== "string" || !value.trim()) {
    return <p className="mt-1">{labels.missing}</p>;
  }
  const text = value.trim();
  const href =
    kind === "email" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)
      ? `mailto:${text}`
      : kind === "phone" && /^[+\d().\-\s]+$/.test(text)
        ? `tel:${text.replace(/[^\d+]/g, "")}`
        : kind === "url"
          ? safeHttpUrl(text)
          : null;
  if (!href) return <p className="mt-1">{labels.unavailable}</p>;
  const linkLabel =
    kind === "email"
      ? labels.sendEmail
      : kind === "phone"
        ? labels.callPhone
        : labels.openLink;
  return (
    <a
      href={href}
      target={kind === "url" ? "_blank" : undefined}
      rel={kind === "url" ? "noreferrer" : undefined}
      className="mt-1 inline-block font-semibold text-[#1f6a58] underline"
    >
      {linkLabel}
    </a>
  );
}

function CustomEventMediaValue({
  label,
  kind,
  mediaProxyPath,
  value,
}: {
  label: string;
  kind: ApprovalEventMediaKind;
  mediaProxyPath: string;
  value: unknown;
}) {
  const { t } = useTranslation("platformConfiguration");
  const urls = approvalEventMediaUrls(value);
  if (!urls.length) {
    return (
      <p className="mt-1 font-semibold text-[#284940]">
        {t("eventDetails.fieldDisplay.notProvided")}
      </p>
    );
  }
  return (
    <div className="mt-2 space-y-3">
      {urls.map((rawUrl, index) => {
        const url = mediaPreviewUrl(rawUrl, mediaProxyPath);
        if (!url) {
          return (
            <p
              key={`${index}-${label}`}
              className="text-sm text-[#52736a]"
            >
              {t("eventDetails.fieldDisplay.mediaPreviewUnavailable")}
            </p>
          );
        }
        if (kind === "image") {
          return (
            <ApprovalImage
              key={`${url}-${index}`}
              src={url}
              alt={`${label} ${index + 1}`}
            />
          );
        }
        if (kind === "video") {
          return (
            <video
              key={`${url}-${index}`}
              controls
              preload="metadata"
              src={url}
              className="max-h-60 w-full rounded-xl border border-[#e1ebe6]"
            />
          );
        }
        return (
          <a
            key={`${url}-${index}`}
            href={url}
            target="_blank"
            rel="noreferrer"
            className="block break-all font-semibold text-[#1f6a58] underline"
          >
            {mediaFileName(rawUrl)}
          </a>
        );
      })}
    </div>
  );
}

function ApprovalImage({ src, alt }: { src: string; alt: string }) {
  const { t } = useTranslation("platformConfiguration");
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <p className="text-sm text-[#52736a]">
        {t("eventDetails.fieldDisplay.imagePreviewFailed")}
      </p>
    );
  }
  return (
    <Image
      src={src}
      alt={alt}
      width={1200}
      height={800}
      unoptimized
      onError={() => setFailed(true)}
      className="max-h-72 max-w-full rounded-xl border border-[#e1ebe6] object-contain"
    />
  );
}

function safeHttpUrl(value: string): string | null {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:"
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}

function mediaPreviewUrl(value: string, proxyPath: string): string | null {
  const url = safeHttpUrl(value);
  return url
    ? protectedMediaPreviewUrl(url, proxyPath)
    : null;
}

function mediaFileName(value: string): string {
  try {
    return (
      decodeURIComponent(new URL(value).pathname.split("/").filter(Boolean).pop() ?? "") ||
      "Open document"
    );
  } catch {
    return "Open document";
  }
}
