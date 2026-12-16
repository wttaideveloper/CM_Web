import { NextRequest, NextResponse } from "next/server";

import { proxyAdminServiceBookingRead, rejectAdminServiceBookingMutation } from "../_read-proxy";
import { validateAdminServiceCountsQuery } from "../admin-read.contract";

const SERVICE_COUNTS_PATH = "/api/v1/service-bookings/admin/service-counts";

export function GET(request: NextRequest): Promise<NextResponse> {
  return proxyAdminServiceBookingRead(request, SERVICE_COUNTS_PATH, validateAdminServiceCountsQuery);
}

export function POST(): NextResponse { return rejectAdminServiceBookingMutation(); }
export function PUT(): NextResponse { return rejectAdminServiceBookingMutation(); }
export function PATCH(): NextResponse { return rejectAdminServiceBookingMutation(); }
export function DELETE(): NextResponse { return rejectAdminServiceBookingMutation(); }
