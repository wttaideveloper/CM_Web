import { NextRequest, NextResponse } from "next/server";

import { proxyPlatformMeetingProviderUpdate, rejectPlatformMeetingProviderMutation } from "../../_provider-proxy";

type RouteContext = { params: Promise<{ provider: string }> };

export async function PUT(request: NextRequest, context: RouteContext): Promise<NextResponse> {
  const { provider } = await context.params;
  return proxyPlatformMeetingProviderUpdate(request, provider);
}

export function GET(): NextResponse { return rejectPlatformMeetingProviderMutation(); }
export function POST(): NextResponse { return rejectPlatformMeetingProviderMutation(); }
export function PATCH(): NextResponse { return rejectPlatformMeetingProviderMutation(); }
export function DELETE(): NextResponse { return rejectPlatformMeetingProviderMutation(); }
