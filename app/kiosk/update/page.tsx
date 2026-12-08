"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { primaryButton, secondaryButton } from "@/components/form/controls";
import { formatDay, storeDay } from "@/lib/dates";

export default function UpdateKioskPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"name" | "code">("name");
  const [firstName, setFirstName] = useState("");
  const [surname, setSurname] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [referenceCode, setReferenceCode] = useState("");
  const [error, setError] = useState("");
  const [found, setFound] = useState<{ referenceCode: string; version: number } | null>(null);

  async function lookup(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setFound(null);
    const response = await fetch("/api/clients", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "lookup",
        firstName,
        surname,
        dateOfBirth,
        referenceCode,
      }),
    });
    const body = await response.json();
    if (!response.ok) {
      setError(body.error || "No record matched those details.");
      return;
    }
    setFound({ referenceCode: body.client.referenceCode, version: body.version });
  }

  async function start() {
    setError("");
    const response = await fetch("/api/clients", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "start-update",
        firstName,
        surname,
        dateOfBirth,
        referenceCode,
        fromTicketId: sessionStorage.getItem("pds-active-ticket") || undefined,
        consent: true,
      }),
    });
    const body = await response.json();
    if (!response.ok) {
      setError(body.error || "The update could not be started.");
      return;
    }
    sessionStorage.setItem("pds-consent", "1");
    sessionStorage.setItem("pds-active-ticket", body.ticket.id);
    router.push(`/kiosk/form?ticket=${body.ticket.id}`);
  }

  return (
    <main className="mx-auto max-w-xl px-4 py-8">
      <h1 className="font-serif text-4xl text-[#0c2340]">Update an existing PDS</h1>
      <p className="mt-2 text-sm leading-6 text-slate-600">Use the same first name, surname, and birthdate, or the reference code from the previous visit. The old version stays on file. You edit a new draft.</p>
      <div className="mt-4 flex gap-2">
        <button type="button" className={mode === "name" ? primaryButton : secondaryButton} onClick={() => setMode("name")}>Name and birthdate</button>
        <button type="button" className={mode === "code" ? primaryButton : secondaryButton} onClick={() => setMode("code")}>Reference code</button>
      </div>
      <form onSubmit={(event) => void lookup(event)} className="mt-4 space-y-3 rounded-xl bg-white p-4">
        {mode === "name" ? (
          <>
            <label className="block text-sm">First name<input className="mt-1 w-full rounded-md border px-3 py-2 uppercase" value={firstName} onChange={(event) => setFirstName(event.target.value)} required /></label>
            <label className="block text-sm">Surname<input className="mt-1 w-full rounded-md border px-3 py-2 uppercase" value={surname} onChange={(event) => setSurname(event.target.value)} required /></label>
            <label className="block text-sm">Birthdate<input className="mt-1 w-full rounded-md border px-3 py-2" type="date" value={dateOfBirth} onChange={(event) => setDateOfBirth(event.target.value)} required /></label>
          </>
        ) : (
          <label className="block text-sm">Reference code<input className="mt-1 w-full rounded-md border px-3 py-2 uppercase" placeholder="PDS-2026-0000" value={referenceCode} onChange={(event) => setReferenceCode(event.target.value)} required /></label>
        )}
        {error ? <p className="text-sm text-red-700">{error}</p> : null}
        {found ? <p className="text-sm text-slate-700">Found {found.referenceCode}, version {found.version}. The next draft will be version {found.version + 1}.</p> : null}
        <div className="flex gap-2">
          <button className={secondaryButton} type="submit">Look up</button>
          {found ? <button className={primaryButton} type="button" onClick={() => void start()}>Update record</button> : null}
        </div>
      </form>
    </main>
  );
}
