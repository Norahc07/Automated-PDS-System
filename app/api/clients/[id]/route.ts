import { NextResponse } from "next/server";
import { isStaffRequest } from "@/lib/auth";
import { errorResponse } from "@/lib/http";
import { purgeClient } from "@/lib/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const preferredRegion = "sin1";

type Context = { params: Promise<{ id: string }> };

export async function DELETE(_request: Request, context: Context) {
  try {
    if (!(await isStaffRequest())) return NextResponse.json({ error: "Staff authentication is required." }, { status: 401 });
    const { id } = await context.params;
    return NextResponse.json(await purgeClient(id));
  } catch (error) {
    return errorResponse(error);
  }
}
