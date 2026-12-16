import { NextRequest, NextResponse } from "next/server";

import { proxyPlatformMeetingProviderList, rejectPlatformMeetingProviderMutation } from "../_provider-proxy";

export function GET(request: NextRequest): Promise<NextResponse> {
  return proxyPlatformMeetingProviderList(request);
}

export function POST(): NextResponse { return rejectPlatformMeetingProviderMutation(); }
export function PUT(): NextResponse { return rejectPlatformMeetingProviderMutation(); }
export function PATCH(): NextResponse { return rejectPlatformMeetingProviderMutation(); }
export function DELETE(): NextResponse { return rejectPlatformMeetingProviderMutation(); }
