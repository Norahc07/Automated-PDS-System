"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

export default function NewKioskPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const started = useRef(false);

  useEffect(() => {
    if (sessionStorage.getItem("pds-consent") !== "1") {
      router.replace("/kiosk");
      return;
    }
    const existing = sessionStorage.getItem("pds-active-ticket");
    if (existing) {
      router.replace(`/kiosk/form?ticket=${existing}`);
      return;
    }
    if (started.current || sessionStorage.getItem("pds-creating-ticket") === "1") return;
    started.current = true;
    sessionStorage.setItem("pds-creating-ticket", "1");
    (async () => {
      const response = await fetch("/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ intakeMode: "SELF_SERVICE", consent: true }),
      });
      const body = await response.json();
      sessionStorage.removeItem("pds-creating-ticket");
      if (!response.ok) {
        setError(body.error || "The queue ticket could not be created.");
        return;
      }
      sessionStorage.setItem("pds-active-ticket", body.ticket.id);
      router.replace(`/kiosk/form?ticket=${body.ticket.id}`);
    })();
  }, [router]);

  return <p className="p-6 text-sm text-slate-600">{error || "Preparing your queue number…"}</p>;
}
