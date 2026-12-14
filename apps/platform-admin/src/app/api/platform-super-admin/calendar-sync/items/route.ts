import { NextRequest, NextResponse } from "next/server";

import { rejectCalendarSyncMutation, proxyCalendarSyncRead } from "../_read-proxy";
import { validateCalendarSyncItemsQuery } from "../_contract";

const ITEMS_PATH = "/api/v1/calendar-sync/items";

export function GET(request: NextRequest): Promise<NextResponse> {
  return proxyCalendarSyncRead(request, ITEMS_PATH, validateCalendarSyncItemsQuery);
}

export function POST(): NextResponse { return rejectCalendarSyncMutation(); }
export function PUT(): NextResponse { return rejectCalendarSyncMutation(); }
export function PATCH(): NextResponse { return rejectCalendarSyncMutation(); }
export function DELETE(): NextResponse { return rejectCalendarSyncMutation(); }
