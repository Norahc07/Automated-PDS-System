export function manilaDateISO(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function manilaYear(date = new Date()) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Manila",
    year: "numeric",
  }).format(date);
}

export function nowIso() {
  return new Date().toISOString();
}

function isRealDate(iso: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function fromExcelSerial(value: string) {
  if (!/^\d{5}(?:\.0+)?$/.test(value)) return null;
  const serial = Number(value);
  if (serial < 20000 || serial > 80000) return null;
  const utc = new Date(Date.UTC(1899, 11, 30) + Math.round(serial) * 86400000);
  const month = String(utc.getUTCMonth() + 1).padStart(2, "0");
  const day = String(utc.getUTCDate()).padStart(2, "0");
  const iso = `${utc.getUTCFullYear()}-${month}-${day}`;
  return isRealDate(iso) ? iso : null;
}

export function toIso(value: string): string | null {
  const v = value.trim();
  let iso: string | null = null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) iso = v;
  else {
    const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(v);
    if (match) iso = `${match[3]}-${match[2]}-${match[1]}`;
    else iso = fromExcelSerial(v);
  }
  if (!iso || !isRealDate(iso)) return null;
  return iso;
}

export function formatDay(value: string) {
  const raw = value.trim();
  if (!raw) return "";
  const upper = raw.toUpperCase();
  if (upper === "N/A" || upper === "NA") return "N/A";
  if (upper === "PRESENT") return "PRESENT";
  if (/^DON'?T KNOW$/.test(upper) || upper === "DONT KNOW") return "Don't know";
  const iso = toIso(raw);
  if (iso) {
    const [year, month, day] = iso.split("-");
    return `${day}/${month}/${year}`;
  }
  if (raw.includes("/")) {
    const parts = raw.split("/");
    const day = (parts[0] || "").replace(/\D/g, "").slice(0, 2);
    const month = (parts[1] || "").replace(/\D/g, "").slice(0, 2);
    const year = (parts[2] || "").replace(/\D/g, "").slice(0, 4);
    if (parts.length === 1) return day;
    if (parts.length === 2) return `${day}/${month}`;
    if (year.length === 4 && day && month) return `${day.padStart(2, "0")}/${month.padStart(2, "0")}/${year}`;
    return `${day}/${month}/${year}`;
  }
  const digits = raw.replace(/\D/g, "").slice(0, 8);
  if (!digits) return raw;
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

export function storeDay(value: string) {
  const shown = formatDay(value);
  if (!shown || shown === "N/A" || shown === "PRESENT" || shown === "Don't know") return shown;
  return toIso(shown) || shown;
}

export function formatPH(value: string) {
  const v = value.trim();
  if (!v) return "N/A";
  if (v.toUpperCase() === "PRESENT") return "PRESENT";
  if (v.toUpperCase() === "N/A" || v.toUpperCase() === "NA") return "N/A";
  const iso = toIso(v);
  if (!iso) return v.toLocaleUpperCase("en-PH");
  const [year, month, day] = iso.split("-");
  return `${day}/${month}/${year}`;
}

export function ageFromIso(iso: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [year, month, day] = iso.split("-").map(Number);
  const [ty, tm, td] = manilaDateISO().split("-").map(Number);
  let age = ty - year;
  if (tm < month || (tm === month && td < day)) age -= 1;
  if (age < 0 || age > 120) return null;
  return age;
}

export function clockTime(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-PH", {
    timeZone: "Asia/Manila",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function sortKey(from: string, to: string) {
  const present = to.trim().toUpperCase() === "PRESENT" ? "2" : "1";
  return `${present}-${toIso(from) || "0000-00-00"}`;
}
