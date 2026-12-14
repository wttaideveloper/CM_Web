import { NextRequest, NextResponse } from "next/server";

import { rejectCalendarSyncMutation, proxyCalendarSyncRead } from "../_read-proxy";
import { validateCalendarSyncStatusQuery } from "../_contract";

const STATUS_PATH = "/api/v1/calendar-sync/status";

export function GET(request: NextRequest): Promise<NextResponse> {
  return proxyCalendarSyncRead(request, STATUS_PATH, validateCalendarSyncStatusQuery);
}

export function POST(): NextResponse { return rejectCalendarSyncMutation(); }
export function PUT(): NextResponse { return rejectCalendarSyncMutation(); }
export function PATCH(): NextResponse { return rejectCalendarSyncMutation(); }
export function DELETE(): NextResponse { return rejectCalendarSyncMutation(); }
