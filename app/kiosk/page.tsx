"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { primaryButton, secondaryButton } from "@/components/form/controls";

const notice = `The assistance counter collects your personal information only to prepare your Civil Service Commission Personal Data Sheet (CS Form No. 212) and, if you ask for it, the Work Experience Sheet. Your name, birthdate, and answers are stored so a later visit can update the same record. You may ask the staff to delete the stored record after printing. This notice is given under Republic Act No. 10173, the Data Privacy Act.`;

export default function KioskPage() {
  const router = useRouter();
  const [agreed, setAgreed] = useState(false);
  const [active, setActive] = useState("");

  useEffect(() => {
    setActive(sessionStorage.getItem("pds-active-ticket") || "");
  }, []);

  function go(path: string) {
    if (!agreed) return;
    sessionStorage.setItem("pds-consent", "1");
    router.push(path);
  }

  return (
    <main className="mx-auto max-w-xl px-4 py-8">
      <Link href="/" className="text-sm text-slate-500">Home</Link>
      <p className="mt-6 text-xs font-semibold uppercase tracking-[0.16em] text-amber-700">Self-service</p>
      <h1 className="mt-2 font-serif text-4xl text-[#0c2340]">Personal Data Sheet</h1>
      <p className="mt-3 text-sm leading-6 text-slate-700">{notice}</p>
      <label className="mt-4 flex items-start gap-2 text-sm leading-6">
        <input className="mt-1" type="checkbox" checked={agreed} onChange={(event) => setAgreed(event.target.checked)} />
        <span>I have read this notice and I consent to the collection and use of my information for my PDS.</span>
      </label>
      <div className="mt-6 grid gap-3">
        <button type="button" disabled={!agreed} className={primaryButton} onClick={() => go("/kiosk/new")}>New PDS</button>
        <button type="button" disabled={!agreed} className={secondaryButton} onClick={() => go("/kiosk/update")}>Update existing PDS</button>
        {active ? <Link href={`/kiosk/form?ticket=${active}`} className="text-center text-sm font-semibold text-[#0c2340]">Continue the form already on this device</Link> : null}
      </div>
    </main>
  );
}
