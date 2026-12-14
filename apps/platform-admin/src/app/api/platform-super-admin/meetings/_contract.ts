import { NextResponse } from "next/server";

export const PLATFORM_MEETING_PROVIDERS = ["zoom", "google_meet", "teams"] as const;
export type PlatformMeetingProvider = (typeof PLATFORM_MEETING_PROVIDERS)[number];

const NO_STORE = { "Cache-Control": "no-store" } as const;

/** Validates the exact provider identifiers documented for platform controls. */
export function isPlatformMeetingProvider(value: string): value is PlatformMeetingProvider {
  return PLATFORM_MEETING_PROVIDERS.includes(value as PlatformMeetingProvider);
}

/** Rejects query parameters on the platform provider collection endpoint. */
export function validatePlatformMeetingProviderQuery(searchParams: URLSearchParams): string | null {
  const first = searchParams.keys().next();
  return first.done ? null : `Unsupported Meeting Provider query parameter: ${first.value}.`;
}

/** Reads the exact documented PUT body and rejects additional properties. */
export async function readPlatformMeetingProviderUpdate(request: Request): Promise<{ enabled: boolean } | NextResponse> {
  let value: unknown;
  try {
    value = await request.json();
  } catch {
    return NextResponse.json({ detail: "The Meeting Provider update body must be valid JSON." }, { status: 400, headers: NO_STORE });
  }
  if (typeof value !== "object" || value === null || Array.isArray(value)) return NextResponse.json({ detail: "The Meeting Provider update body must be an object." }, { status: 400, headers: NO_STORE });
  const keys = Object.keys(value);
  if (keys.length !== 1 || keys[0] !== "enabled" || typeof (value as { enabled?: unknown }).enabled !== "boolean") {
    return NextResponse.json({ detail: "The Meeting Provider update body may contain only a boolean enabled field." }, { status: 400, headers: NO_STORE });
  }
  return { enabled: (value as { enabled: boolean }).enabled };
}
