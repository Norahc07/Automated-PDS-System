import crypto from "crypto";
import { cookies } from "next/headers";

function secret() {
  return process.env.STAFF_SECRET || "pds-local-counter-secret";
}

export function pinMatches(pin: string) {
  const expected = process.env.STAFF_PIN || "2468";
  const left = Buffer.from(pin);
  const right = Buffer.from(expected);
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

export function signSession() {
  const exp = Date.now() + 12 * 60 * 60 * 1000;
  const payload = `v1.${exp}`;
  const sig = crypto.createHmac("sha256", secret()).update(payload).digest("hex");
  return `${payload}.${sig}`;
}

export function verifySession(token: string | undefined) {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [version, exp, sig] = parts;
  const payload = `${version}.${exp}`;
  const expected = crypto.createHmac("sha256", secret()).update(payload).digest("hex");
  const left = Buffer.from(sig);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !crypto.timingSafeEqual(left, right)) return false;
  return version === "v1" && Number(exp) > Date.now();
}

export async function isStaffRequest() {
  const jar = await cookies();
  return verifySession(jar.get("pds_staff")?.value);
}

export function sessionCookie(token: string) {
  return {
    name: "pds_staff",
    value: token,
    options: {
      httpOnly: true,
      sameSite: "lax" as const,
      path: "/",
      maxAge: token ? 60 * 60 * 12 : 0,
    },
  };
}
