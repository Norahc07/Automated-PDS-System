import { isStaffRequest } from "@/lib/auth";
import { fileResponse, renderRecord } from "@/lib/files";
import { errorResponse } from "@/lib/http";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const preferredRegion = "sin1";

type Context = { params: Promise<{ id: string }> };

async function send(kind: "pdf" | "wes" | "xlsx", request: Request, context: Context) {
  try {
    if (!(await isStaffRequest())) return NextResponse.json({ error: "Staff authentication is required." }, { status: 401 });
    const { id } = await context.params;
    const download = new URL(request.url).searchParams.get("download") === "1";
    return fileResponse(await renderRecord(id, kind), download);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function GET(request: Request, context: Context) {
  return send("pdf", request, context);
}
