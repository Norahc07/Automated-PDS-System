"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { primaryButton, secondaryButton } from "@/components/form/controls";
import { formatDay } from "@/lib/dates";

interface ClientHit {
  id: string;
  referenceCode: string;
  firstName: string;
  surname: string;
  dateOfBirth: string;
  version: number;
}

function showDate(value: string) {
  return formatDay(value) || value;
}

export function ImportDesk() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<ClientHit[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function search(value: string) {
    setQuery(value);
    setError("");
    if (value.trim().length < 2) {
      setHits([]);
      return;
    }
    const response = await fetch(`/api/clients?q=${encodeURIComponent(value)}`);
    if (!response.ok) {
      setError("The client list could not be searched.");
      return;
    }
    const body = await response.json();
    setHits(body.clients || []);
  }

  async function openPrevious(clientId: string) {
    setBusy(true);
    setError("");
    const response = await fetch("/api/clients", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "start-update", clientId, consent: true }),
    });
    const payload = await response.json();
    setBusy(false);
    if (!response.ok) {
      setError(payload.error || "The previous PDS could not be opened.");
      return;
    }
    sessionStorage.setItem(`pds-bundle-${payload.ticket.id}`, JSON.stringify(payload));
    router.push(`/staff/assisted?ticket=${payload.ticket.id}`);
  }

  async function submitFile() {
    if (!file) {
      setError("Choose the Excel file first.");
      return;
    }
    setBusy(true);
    setError("");
    const body = new FormData();
    body.set("file", file);
    const response = await fetch("/api/import", { method: "POST", body });
    const payload = await response.json();
    setBusy(false);
    if (!response.ok) {
      setError(payload.error || "The workbook could not be read.");
      return;
    }
    sessionStorage.setItem(`pds-bundle-${payload.ticket.id}`, JSON.stringify(payload));
    router.push(`/staff/assisted?ticket=${payload.ticket.id}`);
  }

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="font-serif text-3xl text-[#0c2340]">Bring in a previous PDS</h1>
      <p className="mt-2 text-sm leading-6 text-slate-600">
        Search a client already on file, or choose their filled CS Form No. 212 workbook. The previous answers open in the editor so you can change what they need and print.
      </p>
      <label className="mt-6 block">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Client already on file</span>
        <input
          value={query}
          onChange={(event) => void search(event.target.value)}
          placeholder="Reference code, surname, or first name"
          className="mt-1 w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm"
        />
      </label>
      {hits.length ? (
        <ul className="mt-3 divide-y rounded-xl border border-stone-200 bg-white">
          {hits.map((hit) => (
            <li key={hit.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-3 text-sm">
              <span>{hit.surname}, {hit.firstName} · {showDate(hit.dateOfBirth)} · {hit.referenceCode} · version {hit.version}</span>
              <button type="button" className={primaryButton} disabled={busy} onClick={() => void openPrevious(hit.id)}>Open previous PDS</button>
            </li>
          ))}
        </ul>
      ) : query.trim().length >= 2 ? <p className="mt-3 text-sm text-slate-600">No client matches that search.</p> : null}
      <div className="my-6 border-t border-stone-200" />
      <h2 className="font-serif text-2xl text-[#0c2340]">Excel workbook</h2>
      <p className="mt-2 text-sm leading-6 text-slate-600">
        Use this when the previous PDS is a filled workbook and is not yet in the counter. The same name and birthdate open as the next version.
      </p>
      <label className="mt-4 block rounded-xl border border-dashed border-stone-300 bg-white p-6">
        <span className="text-sm font-semibold text-[#0c2340]">Excel workbook (.xlsx)</span>
        <input
          type="file"
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          className="mt-3 block w-full text-sm"
          onChange={(event) => setFile(event.target.files?.[0] || null)}
        />
      </label>
      {error ? <p className="mt-3 text-sm text-red-700">{error}</p> : null}
      <button type="button" className={`${secondaryButton} mt-4`} disabled={busy} onClick={() => void submitFile()}>
        {busy ? "Reading the workbook…" : "Save the workbook and open"}
      </button>
    </div>
  );
}
