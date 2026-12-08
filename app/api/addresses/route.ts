import { NextResponse } from "next/server";
import { resolveAddress, searchPlaces, type PlaceKind } from "@/lib/addresses";
import type { Address } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  if (url.searchParams.get("mode") === "resolve") {
    const address: Address = {
      house: "",
      street: "",
      subdivision: "",
      barangay: url.searchParams.get("barangay") || "",
      city: url.searchParams.get("city") || "",
      province: url.searchParams.get("province") || "",
      zip: "",
    };
    const resolved = resolveAddress(address);
    return NextResponse.json({ barangay: resolved.barangay, city: resolved.city, province: resolved.province });
  }
  const kind = url.searchParams.get("kind");
  const placeKind: PlaceKind = kind === "province" || kind === "city" || kind === "barangay" ? kind : "barangay";
  return NextResponse.json({
    places: searchPlaces({
      q: url.searchParams.get("q") || "",
      kind: placeKind,
      province: url.searchParams.get("province") || "",
      city: url.searchParams.get("city") || "",
    }),
  });
}
