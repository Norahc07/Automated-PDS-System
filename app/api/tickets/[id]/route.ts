import { NextResponse } from "next/server";
import { isStaffRequest } from "@/lib/auth";
import { errorResponse } from "@/lib/http";
import { discardTicket, ensureBundle, getTicket, saveDraft, setTicketStatus, submitTicket } from "@/lib/service";
import type { TicketStatus } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const preferredRegion = "sin1";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: Context) {
  try {
    const { id } = await context.params;
    return NextResponse.json(await getTicket(id));
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PUT(request: Request, context: Context) {
  try {
    const { id } = await context.params;
    const body = (await request.json()) as { data?: unknown };
    return NextResponse.json(await saveDraft(id, body.data, await isStaffRequest()));
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request, context: Context) {
  try {
    const { id } = await context.params;
    const body = (await request.json()) as { action?: string; status?: TicketStatus; bundle?: unknown };
    const staff = await isStaffRequest();
    if (body.action === "ensure") return NextResponse.json(await ensureBundle(body.bundle, staff));
    if (body.action === "submit") return NextResponse.json(await submitTicket(id));
    if (body.action === "discard") return NextResponse.json(await discardTicket(id, staff));
    if (body.action === "status") {
      if (!staff) return NextResponse.json({ error: "Staff authentication is required." }, { status: 401 });
      if (!body.status) return NextResponse.json({ error: "Choose a queue status." }, { status: 400 });
      return NextResponse.json(await setTicketStatus(id, body.status));
    }
    return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  } catch (error) {
    return errorResponse(error);
  }
}
