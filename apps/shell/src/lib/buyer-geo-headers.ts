import type { NextRequest } from "next/server";

const GEO_HEADER_NAMES = ["CF-IPCountry", "CloudFront-Viewer-Country", "X-Country-Code"] as const;
const HEADER_NAME_PATTERN = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

export function getBuyerGeoHeaderNames(): string[] {
  const configuredHeader = process.env.GEO_COUNTRY_HEADER?.trim();
  const names: string[] = [...GEO_HEADER_NAMES];
  if (
    configuredHeader &&
    HEADER_NAME_PATTERN.test(configuredHeader) &&
    !names.some((name) => name.toLowerCase() === configuredHeader.toLowerCase())
  ) {
    names.push(configuredHeader);
  }
  return names;
}

export function forwardBuyerGeoHeaders(request: NextRequest, headers: Headers): string[] {
  const configuredNames = getBuyerGeoHeaderNames();
  for (const name of configuredNames) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  return configuredNames;
}

export function buyerGeoVaryValue(): string {
  return ["CF-IPCountry", "CloudFront-Viewer-Country", "X-Country-Code", ...getBuyerGeoHeaderNames()]
    .filter((name, index, names) => names.findIndex((value) => value.toLowerCase() === name.toLowerCase()) === index)
    .join(", ");
}
