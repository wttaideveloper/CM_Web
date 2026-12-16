"use client";

/* eslint-disable @next/next/no-img-element -- Backend paths and same-origin URLs are runtime-selected. */

import React, { useState } from "react";

import { resolveServiceBannerImageUrl } from "../service-media";

export interface ServiceBannerImageProps {
  /** Backend-issued Service banner URL. */
  url: string | null | undefined;
  /** Accessible alternative text for the banner. */
  alt: string;
  /** Placeholder rendered when there is no usable image or loading fails. */
  fallback: React.ReactNode;
  className?: string;
}

/** Renders a Service banner with a stable fallback and no arbitrary media proxy. */
export function ServiceBannerImage({ url, alt, fallback, className = "" }: ServiceBannerImageProps) {
  const resolvedUrl = resolveServiceBannerImageUrl(url);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  if (!resolvedUrl || failedUrl === resolvedUrl) {
    return <>{fallback}</>;
  }

  return <img src={resolvedUrl} alt={alt} className={className} onError={() => setFailedUrl(resolvedUrl)} />;
}
