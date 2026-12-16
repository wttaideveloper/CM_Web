"use client";

/* eslint-disable @next/next/no-img-element -- The URL is backend-issued and resolver-approved by the loader. */

import React, { useState } from "react";

type EnterpriseServiceBannerProps = {
  /** Resolver-approved persisted banner URL from the Enterprise summary adapter. */
  url: string | null | undefined;
  serviceName: string;
};

function getInitials(serviceName: string) {
  const words = serviceName.trim().split(/\s+/).filter(Boolean);
  const initials = words.slice(0, 2).map((word) => word[0]).join("").toUpperCase();
  return initials || "S";
}

function BannerFallback({ serviceName }: { serviceName: string }) {
  return (
    <span
      className="flex h-[72px] w-[72px] shrink-0 items-center justify-center rounded-2xl bg-[#e8f6ee] text-sm font-bold text-[#1f6a58]"
      aria-label={`${serviceName || "Service"} initials`}
    >
      {getInitials(serviceName)}
    </span>
  );
}

/** Renders the compact Enterprise Service banner and falls back after an image error. */
export function EnterpriseServiceBanner({ url, serviceName }: EnterpriseServiceBannerProps) {
  const resolvedUrl = typeof url === "string" && url.trim() ? url.trim() : null;
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  if (!resolvedUrl || failedUrl === resolvedUrl) {
    return <BannerFallback serviceName={serviceName} />;
  }

  return (
    <img
      src={resolvedUrl}
      alt={`${serviceName || "Service"} banner`}
      className="h-[72px] w-[72px] shrink-0 rounded-2xl object-cover"
      onError={() => setFailedUrl(resolvedUrl)}
    />
  );
}
