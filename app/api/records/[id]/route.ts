import { NextResponse } from "next/server";
import { isStaffRequest } from "@/lib/auth";
import { errorResponse } from "@/lib/http";
import { getRecord } from "@/lib/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const preferredRegion = "sin1";

type Context = { params: Promise<{ id: string }> };

async function staffOnly() {
  if (!(await isStaffRequest())) return NextResponse.json({ error: "Staff authentication is required." }, { status: 401 });
  return null;
}

export async function GET(_request: Request, context: Context) {
  try {
    const denied = await staffOnly();
    if (denied) return denied;
    const { id } = await context.params;
    return NextResponse.json(await getRecord(id));
  } catch (error) {
    return errorResponse(error);
  }
}
