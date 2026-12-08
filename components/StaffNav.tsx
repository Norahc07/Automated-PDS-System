"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

const links = [
  ["/staff/import", "Bring in a PDS"],
];

export function StaffNav() {
  const pathname = usePathname();
  const router = useRouter();
  return (
    <header className="border-b border-[#0c2340] bg-[#0c2340] text-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <Link href="/staff/queue" className="font-serif text-lg">PDS counter</Link>
        <nav className="flex flex-wrap items-center gap-2 text-sm">
          {links.map(([href, label]) => (
            <Link key={href} href={href} className={`rounded-md px-3 py-1.5 ${pathname.startsWith(href) ? "bg-white text-[#0c2340]" : "text-white/80 hover:bg-white/10"}`}>{label}</Link>
          ))}
          <button
            type="button"
            className="rounded-md px-3 py-1.5 text-white/80 hover:bg-white/10"
            onClick={async () => {
              await fetch("/api/auth/logout", { method: "POST" });
              router.replace("/staff/login");
            }}
          >
            Log out
          </button>
        </nav>
      </div>
    </header>
  );
}
