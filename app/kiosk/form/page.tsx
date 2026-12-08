"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { TicketWorkspace } from "@/components/TicketWorkspace";

function FormGate() {
  const params = useSearchParams();
  const ticket = params.get("ticket") || "";
  if (!ticket) return <p className="p-6 text-sm">The queue ticket is missing. Start again from the kiosk welcome.</p>;
  return <TicketWorkspace ticketId={ticket} variant="wizard" />;
}

export default function KioskFormPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm">Opening the form…</p>}>
      <FormGate />
    </Suspense>
  );
}
