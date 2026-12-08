import { NextResponse } from "next/server";
import { sessionCookie } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  const response = NextResponse.json({ ok: true });
  const cookie = sessionCookie("");
  response.cookies.set(cookie.name, "", { ...cookie.options, maxAge: 0 });
  return response;
}
