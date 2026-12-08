import { NextResponse } from "next/server";
import { isStaffRequest, pinMatches, sessionCookie, signSession } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { pin?: string } | null;
  if (!body?.pin || !pinMatches(body.pin)) {
    return NextResponse.json({ error: "Incorrect counter PIN." }, { status: 401 });
  }
  const cookie = sessionCookie(signSession());
  const response = NextResponse.json({ ok: true });
  response.cookies.set(cookie.name, cookie.value, cookie.options);
  return response;
}

export async function GET() {
  return NextResponse.json({ staff: await isStaffRequest() });
}
