import { NextResponse } from "next/server";
import { isStaffRequest } from "@/lib/auth";
import { errorResponse } from "@/lib/http";
import { lookupClient, searchClients, startUpdate } from "@/lib/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const preferredRegion = "sin1";

export async function GET(request: Request) {
  try {
    if (!(await isStaffRequest())) return NextResponse.json({ error: "Staff authentication is required." }, { status: 401 });
    const query = new URL(request.url).searchParams.get("q") || "";
    return NextResponse.json({ clients: await searchClients(query) });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      action?: string;
      firstName?: string;
      surname?: string;
      dateOfBirth?: string;
      referenceCode?: string;
      clientId?: string;
      fromTicketId?: string;
      consent?: boolean;
    };
    const staff = await isStaffRequest();
    if (body.action === "lookup") {
      return NextResponse.json(
        await lookupClient({
          firstName: body.firstName,
          surname: body.surname,
          dateOfBirth: body.dateOfBirth,
          referenceCode: body.referenceCode,
        }),
      );
    }
    if (body.action === "start-update") {
      return NextResponse.json(
        await startUpdate({
          firstName: body.firstName,
          surname: body.surname,
          dateOfBirth: body.dateOfBirth,
          referenceCode: body.referenceCode,
          clientId: body.clientId,
          fromTicketId: body.fromTicketId,
          consent: body.consent,
          staff,
        }),
      );
    }
    return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  } catch (error) {
    return errorResponse(error);
  }
}
