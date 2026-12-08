"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { clockTime, formatDay } from "@/lib/dates";
import { primaryButton, secondaryButton } from "@/components/form/controls";

interface TicketCard {
  id: string;
  ticketNumber: string;
  intakeMode: string;
  status: string;
  createdAt: string;
  referenceCode: string;
  surname: string;
  firstName: string;
  pdsRecordId: string | null;
}

interface ClientHit {
  id: string;
  referenceCode: string;
  firstName: string;
  surname: string;
  dateOfBirth: string;
  latestRecordId: string | null;
  version: number;
}

const columns = [
  ["IN_PROGRESS", "In progress"],
  ["WAITING_REVIEW", "Waiting"],
  ["VERIFYING", "Verifying"],
  ["READY_TO_PRINT", "Ready to print"],
  ["COMPLETED", "Printed"],
] as const;

const tone: Record<string, string> = {
  S: "bg-sky-100 text-sky-900",
  A: "bg-emerald-100 text-emerald-900",
  U: "bg-amber-100 text-amber-950",
};

export function QueueBoard() {
  const router = useRouter();
  const [tickets, setTickets] = useState<TicketCard[]>([]);
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<ClientHit[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let stop = false;
    const load = async () => {
      const response = await fetch("/api/tickets", { cache: "no-store" });
      if (response.status === 401) {
        router.replace("/staff/login");
        return;
      }
      if (!response.ok) return;
      const body = await response.json();
      if (!stop) setTickets(body.tickets || []);
    };
    void load();
    const timer = setInterval(() => void load(), 2000);
    return () => {
      stop = true;
      clearInterval(timer);
    };
  }, [router]);

  async function search(value: string) {
    setQuery(value);
    if (value.trim().length < 2) {
      setHits([]);
      return;
    }
    const response = await fetch(`/api/clients?q=${encodeURIComponent(value)}`);
    if (!response.ok) return;
    const body = await response.json();
    setHits(body.clients || []);
  }

  async function startUpdate(clientId: string) {
    setError("");
    const response = await fetch("/api/clients", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "start-update", clientId, consent: true }),
    });
    const body = await response.json();
    if (!response.ok) {
      setError(body.error || "The update could not be started.");
      return;
    }
    router.push(`/staff/assisted?ticket=${body.ticket.id}`);
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-3xl text-[#0c2340]">Walk-in queue</h1>
          <p className="mt-1 text-sm text-slate-600">S self-service · A assisted · U update. The board refreshes every few seconds.</p>
        </div>
        <Link href="/staff/assisted" className={primaryButton}>New assisted ticket</Link>
      </div>
      <div className="mt-4 rounded-xl border border-stone-200 bg-white p-3 text-sm text-slate-700">
        The PDF is the official CS Form No. 212 workbook. Print C1–C4 in order. A continuation sheet is added only when a section runs past the main page.
      </div>
      <label className="mt-4 block">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Find a returning client</span>
        <input value={query} onChange={(event) => void search(event.target.value)} placeholder="Reference code, surname, or first name" className="mt-1 w-full rounded-md border border-stone-300 px-3 py-2 text-sm" />
      </label>
      {error ? <p className="mt-2 text-sm text-red-700">{error}</p> : null}
      {hits.length ? (
        <ul className="mt-3 divide-y rounded-xl border border-stone-200 bg-white">
          {hits.map((hit) => (
            <li key={hit.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
              <span>{hit.surname}, {hit.firstName} · {formatDay(hit.dateOfBirth)} · {hit.referenceCode} · v{hit.version}</span>
              <span className="flex gap-2">
                {hit.latestRecordId ? <Link className={secondaryButton} href={`/staff/print/${hit.latestRecordId}`}>Reprint</Link> : null}
                <button type="button" className={primaryButton} onClick={() => void startUpdate(hit.id)}>Update</button>
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="mt-5 grid gap-3 xl:grid-cols-5">
        {columns.map(([status, label]) => {
          const items = tickets.filter((ticket) => ticket.status === status);
          return (
            <section key={status} className="rounded-xl bg-white/70 p-2">
              <h2 className="px-1 text-sm font-semibold text-slate-700">{label} <span className="text-slate-400">{items.length}</span></h2>
              <div className="mt-2 space-y-2">
                {items.map((ticket) => {
                  const prefix = ticket.ticketNumber.slice(0, 1);
                  const name = ticket.surname || ticket.firstName ? `${ticket.surname}, ${ticket.firstName}` : "Name not entered yet";
                  return (
                    <article key={ticket.id} className="rounded-lg border border-stone-200 bg-white p-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-serif text-2xl text-[#0c2340]">{ticket.ticketNumber}</p>
                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${tone[prefix] || "bg-stone-100"}`}>{ticket.intakeMode === "SELF_SERVICE" ? "Self" : ticket.intakeMode === "ASSISTED" ? "Assisted" : "Update"}</span>
                      </div>
                      <p className="mt-1 text-sm font-medium text-slate-800">{name}</p>
                      <p className="text-xs text-slate-500">{ticket.referenceCode || "No reference yet"} · {clockTime(ticket.createdAt)}</p>
                      <div className="mt-3 flex gap-2">
                        <Link href={`/staff/assisted?ticket=${ticket.id}`} className={secondaryButton}>Edit</Link>
                        <Link href={`/staff/review/${ticket.id}`} className={primaryButton}>Preview</Link>
                      </div>
                    </article>
                  );
                })}
                {items.length === 0 ? <p className="px-1 py-4 text-xs text-slate-400">None</p> : null}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
