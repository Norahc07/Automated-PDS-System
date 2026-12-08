"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";

function DoneTicket() {
  const params = useSearchParams();
  const ticketId = params.get("ticket") || "";
  const [ticket, setTicket] = useState<{ ticketNumber: string; status: string } | null>(null);
  const [reference, setReference] = useState("");

  useEffect(() => {
    sessionStorage.removeItem("pds-active-ticket");
    if (!ticketId) return;
    (async () => {
      const response = await fetch(`/api/tickets/${ticketId}`, { cache: "no-store" });
      if (!response.ok) return;
      const body = await response.json();
      setTicket(body.ticket);
      setReference(body.client?.referenceCode || "");
    })();
  }, [ticketId]);

  return (
    <main className="mx-auto max-w-lg px-4 py-12 text-center">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-amber-700">Please wait at the counter</p>
      <p className="mt-4 font-serif text-7xl text-[#0c2340]">{ticket?.ticketNumber || "…"}</p>
      <p className="mt-3 text-sm text-slate-600">Your number is in the queue for checking and printing.</p>
      {reference ? <p className="mt-6 rounded-xl bg-white px-4 py-3 text-sm">Keep this reference for your next visit: <strong>{reference}</strong></p> : null}
      <Link href="/kiosk" className="mt-8 inline-block text-sm font-semibold text-[#0c2340]">Done</Link>
    </main>
  );
}

export default function DonePage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm">Loading your number…</p>}>
      <DoneTicket />
    </Suspense>
  );
}
