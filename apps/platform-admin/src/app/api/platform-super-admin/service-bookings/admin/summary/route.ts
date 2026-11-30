import { NextRequest, NextResponse } from "next/server";

import { proxyAdminServiceBookingRead, rejectAdminServiceBookingMutation } from "../_read-proxy";
import { validateAdminServiceBookingSummaryQuery } from "../admin-read.contract";

const SUMMARY_PATH = "/api/v1/service-bookings/admin/summary";

export function GET(request: NextRequest): Promise<NextResponse> {
  return proxyAdminServiceBookingRead(request, SUMMARY_PATH, validateAdminServiceBookingSummaryQuery);
}

export function POST(): NextResponse { return rejectAdminServiceBookingMutation(); }
export function PUT(): NextResponse { return rejectAdminServiceBookingMutation(); }
export function PATCH(): NextResponse { return rejectAdminServiceBookingMutation(); }
export function DELETE(): NextResponse { return rejectAdminServiceBookingMutation(); }
