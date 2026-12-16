import { NextRequest, NextResponse } from "next/server";

import { rejectCalendarSyncMutation, proxyCalendarSyncRead } from "../_read-proxy";
import { validateCalendarSyncInvitesQuery } from "../_contract";

const INVITES_PATH = "/api/v1/calendar-sync/invites";

export function GET(request: NextRequest): Promise<NextResponse> {
  return proxyCalendarSyncRead(request, INVITES_PATH, validateCalendarSyncInvitesQuery);
}

export function POST(): NextResponse { return rejectCalendarSyncMutation(); }
export function PUT(): NextResponse { return rejectCalendarSyncMutation(); }
export function PATCH(): NextResponse { return rejectCalendarSyncMutation(); }
export function DELETE(): NextResponse { return rejectCalendarSyncMutation(); }
