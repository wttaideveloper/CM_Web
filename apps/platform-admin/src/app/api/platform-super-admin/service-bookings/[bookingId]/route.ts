import { NextRequest, NextResponse } from "next/server";

import { proxySuperAdminBookingRead, rejectSuperAdminBookingMutation } from "./_read-proxy";

type RouteContext = { params: Promise<{ bookingId: string }> };

export async function GET(request: NextRequest, context: RouteContext): Promise<NextResponse> {
  return proxySuperAdminBookingRead(request, (await context.params).bookingId, false);
}

export function POST(): NextResponse { return rejectSuperAdminBookingMutation(); }
export function PUT(): NextResponse { return rejectSuperAdminBookingMutation(); }
export function PATCH(): NextResponse { return rejectSuperAdminBookingMutation(); }
export function DELETE(): NextResponse { return rejectSuperAdminBookingMutation(); }
