import { NextRequest, NextResponse } from "next/server";

import { rejectCalendarSyncMutation, proxyCalendarSyncRead } from "../../_read-proxy";
import { validateCalendarSyncOverviewQuery } from "../../_contract";

const OVERVIEW_PATH = "/api/v1/calendar-sync/admin/overview";

export function GET(request: NextRequest): Promise<NextResponse> {
  return proxyCalendarSyncRead(request, OVERVIEW_PATH, validateCalendarSyncOverviewQuery);
}

export function POST(): NextResponse { return rejectCalendarSyncMutation(); }
export function PUT(): NextResponse { return rejectCalendarSyncMutation(); }
export function PATCH(): NextResponse { return rejectCalendarSyncMutation(); }
export function DELETE(): NextResponse { return rejectCalendarSyncMutation(); }
