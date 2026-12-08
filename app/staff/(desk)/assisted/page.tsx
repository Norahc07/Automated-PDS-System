"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { TicketWorkspace } from "@/components/TicketWorkspace";
import { primaryButton } from "@/components/form/controls";

function AssistedGate() {
  const params = useSearchParams();
  const router = useRouter();
  const ticket = params.get("ticket") || "";
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState("");

  async function start() {
    setError("");
    const response = await fetch("/api/tickets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ intakeMode: "ASSISTED", consent: true }),
    });
    const body = await response.json();
    if (!response.ok) {
      setError(body.error || "The assisted ticket could not be created.");
      return;
    }
    router.replace(`/staff/assisted?ticket=${body.ticket.id}`);
  }

  if (ticket) return <TicketWorkspace ticketId={ticket} variant="rapid" />;

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="font-serif text-3xl text-[#0c2340]">Assisted intake</h1>
      <p className="mt-2 text-sm leading-6 text-slate-600">Read the Data Privacy Act notice to the client before encoding. The counter stores the PDS so the client can update it on a later visit, and staff can delete it after printing.</p>
      <label className="mt-4 flex items-start gap-2 text-sm leading-6">
        <input className="mt-1" type="checkbox" checked={agreed} onChange={(event) => setAgreed(event.target.checked)} />
        <span>The client was informed under Republic Act No. 10173 and consents to this PDS being encoded and stored.</span>
      </label>
      {error ? <p className="mt-2 text-sm text-red-700">{error}</p> : null}
      <button type="button" className={`${primaryButton} mt-4`} disabled={!agreed} onClick={() => void start()}>Start ticket</button>
    </div>
  );
}

export default function AssistedPage() {
  return (
    <Suspense fallback={<p className="text-sm text-slate-600">Loading the counter form…</p>}>
      <AssistedGate />
    </Suspense>
  );
}
