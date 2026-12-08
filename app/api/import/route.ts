import { NextResponse } from "next/server";
import { isStaffRequest } from "@/lib/auth";
import { readOfficialPds } from "@/lib/import-form";
import { errorResponse, HttpError } from "@/lib/http";
import { importFilledPds } from "@/lib/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const preferredRegion = "sin1";

export async function POST(request: Request) {
  try {
    if (!(await isStaffRequest())) return NextResponse.json({ error: "Staff authentication is required." }, { status: 401 });
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw new HttpError(400, "Choose the CS Form No. 212 Excel file.");
    const name = file.name.toLowerCase();
    if (!name.endsWith(".xlsx")) throw new HttpError(400, "The file must be the .xlsx workbook.");
    let data;
    try {
      data = await readOfficialPds(Buffer.from(await file.arrayBuffer()));
    } catch (error) {
      throw new HttpError(400, error instanceof Error ? error.message : "The workbook could not be read.");
    }
    return NextResponse.json(await importFilledPds(data));
  } catch (error) {
    return errorResponse(error);
  }
}
