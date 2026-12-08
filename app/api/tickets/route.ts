import { NextResponse } from "next/server";
import { isStaffRequest } from "@/lib/auth";
import { errorResponse } from "@/lib/http";
import { createTicket, listTickets } from "@/lib/service";
import type { IntakeMode } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const preferredRegion = "sin1";

export async function GET() {
  try {
    if (!(await isStaffRequest())) return NextResponse.json({ error: "Staff authentication is required." }, { status: 401 });
    return NextResponse.json({ tickets: await listTickets() });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { intakeMode?: IntakeMode; consent?: boolean };
    const ticket = await createTicket(body, await isStaffRequest());
    return NextResponse.json(ticket);
  } catch (error) {
    return errorResponse(error);
  }
}
