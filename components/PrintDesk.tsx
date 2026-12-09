"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { primaryButton, secondaryButton } from "@/components/form/controls";
import type { Client, PdsRecord, QueueTicket } from "@/lib/types";
import { validateReady } from "@/lib/validate";

type Loaded = { record: PdsRecord; client: Client | null; ticket: QueueTicket | null };
type SaveKind = "pdf" | "xlsx";

function fileStem(loaded: Loaded) {
  const code = loaded.client?.referenceCode || loaded.ticket?.ticketNumber || "pds";
  return `${code.replace(/[^A-Za-z0-9-]+/g, "")}-v${loaded.record.version || 1}`;
}

function savePicker() {
  const picker = (window as Window & { showSaveFilePicker?: (options: {
    suggestedName?: string;
    types?: { description?: string; accept: Record<string, string[]> }[];
  }) => Promise<FileSystemFileHandle> }).showSaveFilePicker;
  return typeof picker === "function" ? picker : null;
}

export function PrintDesk({ ticketId, recordId }: { ticketId?: string; recordId?: string }) {
  const router = useRouter();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [preview, setPreview] = useState("");
  const [pageCount, setPageCount] = useState(0);
  const [errors, setErrors] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [previewError, setPreviewError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState<SaveKind | "">("");
  const frameRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    let cancel = false;
    let objectUrl = "";
    (async () => {
      const response = await fetch(ticketId ? `/api/tickets/${ticketId}` : `/api/records/${recordId}`, { cache: "no-store" });
      if (response.status === 401) {
        router.replace("/staff/login");
        return;
      }
      const body = await response.json();
      if (!response.ok) {
        if (!cancel) setMessage(body.error || "The record could not be opened.");
        return;
      }
      const next = ticketId
        ? { ticket: body.ticket as QueueTicket, client: body.client as Client | null, record: body.record as PdsRecord | null }
        : { ticket: body.ticket as QueueTicket | null, client: body.client as Client | null, record: body.record as PdsRecord };
      if (!next.record) {
        if (!cancel) setMessage("Save the form before previewing the PDF.");
        return;
      }
      if (cancel) return;
      setLoaded({ record: next.record, client: next.client, ticket: next.ticket });
      if (validateReady(next.record.data).errors.length) return;
      const pdf = await fetch(`/api/records/${next.record.id}/pdf`, { cache: "no-store" });
      if (!pdf.ok) {
        const failure = await pdf.json().catch(() => ({ error: "The PDF could not be built." }));
        if (!cancel) setPreviewError(failure.error || "The PDF could not be built.");
        return;
      }
      const blob = await pdf.blob();
      objectUrl = URL.createObjectURL(blob);
      if (cancel) {
        URL.revokeObjectURL(objectUrl);
        return;
      }
      setPageCount(Number(pdf.headers.get("X-Pds-Page-Count") || 0));
      setPreview(objectUrl);
    })();
    return () => {
      cancel = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [recordId, router, ticketId]);

  async function setStatus(status: string) {
    if (!ticketId) return;
    setErrors([]);
    const response = await fetch(`/api/tickets/${ticketId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "status", status }),
    });
    const body = await response.json();
    if (!response.ok) {
      setErrors(body.errors || [body.error || "The status could not be changed."]);
      return;
    }
    setLoaded((current) => (current ? { ...current, ticket: body.ticket, record: body.record || current.record } : current));
  }

  async function purge() {
    if (!loaded?.client) return;
    if (!window.confirm(`Delete ${loaded.client.referenceCode} and every saved version after printing?`)) return;
    const response = await fetch(`/api/clients/${loaded.client.id}`, { method: "DELETE" });
    if (!response.ok) {
      const body = await response.json();
      setErrors([body.error || "The record could not be deleted."]);
      return;
    }
    router.push("/staff/import");
  }

  async function saveFile(kind: SaveKind) {
    if (!loaded || saving) return;
    const filename = kind === "pdf" ? `${fileStem(loaded)}.pdf` : `${fileStem(loaded)}.xlsx`;
    const mime = kind === "pdf" ? "application/pdf" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    const description = kind === "pdf" ? "PDF" : "Excel workbook";
    setErrors([]);
    setNotice("");
    setSaving(kind);
    let handle: FileSystemFileHandle | null = null;
    try {
      const picker = savePicker();
      if (picker) {
        try {
          handle = await picker({
            suggestedName: filename,
            types: [{ description, accept: { [mime]: [kind === "pdf" ? ".pdf" : ".xlsx"] } }],
          });
        } catch (error) {
          if (error instanceof DOMException && error.name === "AbortError") return;
          handle = null;
        }
      }
      const response = await fetch(`/api/records/${loaded.record.id}/${kind}?download=1`, { cache: "no-store" });
      if (!response.ok) {
        const failure = await response.json().catch(() => ({ error: "The file could not be saved." }));
        setErrors([failure.error || "The file could not be saved."]);
        if (handle && "remove" in handle && typeof handle.remove === "function") await handle.remove();
        return;
      }
      const blob = await response.blob();
      if (handle) {
        const writable = await handle.createWritable();
        await writable.write(blob);
        await writable.close();
        setNotice(`Saved ${filename} in the folder you chose.`);
        return;
      }
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);
      setNotice(`Saved ${filename}. It is in your Downloads folder, and you can move it from File Explorer.`);
    } catch (error) {
      setErrors([error instanceof Error ? error.message : "The file could not be saved."]);
    } finally {
      setSaving("");
    }
  }

  if (message && !loaded) return <p className="text-sm text-slate-700">{message}</p>;
  if (!loaded) return <p className="text-sm text-slate-600">Opening the saved PDS…</p>;

  const id = loaded.record.id;
  const missing = validateReady(loaded.record.data).errors;
  if (missing.length) {
    return (
      <div className="mx-auto max-w-3xl space-y-3">
        <h1 className="font-serif text-3xl text-[#0c2340]">Finish the form first</h1>
        <p className="text-sm leading-6 text-slate-600">The official preview opens after every required field is filled. Print and the Excel file stay closed until then.</p>
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
          <ul className="list-disc pl-5">
            {missing.slice(0, 12).map((item) => <li key={item}>{item}</li>)}
          </ul>
          {missing.length > 12 ? <p className="mt-1">{missing.length - 12} more.</p> : null}
        </div>
        {ticketId ? <Link className={primaryButton} href={`/staff/assisted?ticket=${ticketId}`}>Back to the form</Link> : null}
      </div>
    );
  }

  if (!preview && previewError) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <h1 className="font-serif text-3xl text-[#0c2340]">Save the official workbook</h1>
        <p className="text-sm leading-6 text-slate-700">{previewError}</p>
        <p className="text-sm leading-6 text-slate-600">{loaded.ticket?.ticketNumber || loaded.client?.referenceCode || "PDS"} · {loaded.client ? `${loaded.client.surname}, ${loaded.client.firstName}` : "Draft"} · version {loaded.record.version}</p>
        <button type="button" className={primaryButton} disabled={saving !== ""} onClick={() => void saveFile("xlsx")}>{saving === "xlsx" ? "Saving workbook…" : "Save Excel workbook"}</button>
        {notice ? <p className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-950">{notice}</p> : null}
        {errors.length ? <ul className="list-disc rounded-md bg-red-50 px-5 py-2 text-sm text-red-800">{errors.slice(0, 6).map((error) => <li key={error}>{error}</li>)}</ul> : null}
        {ticketId ? <Link className={secondaryButton} href={`/staff/assisted?ticket=${ticketId}`}>Edit answers</Link> : null}
      </div>
    );
  }

  if (!preview) return <p className="text-sm text-slate-600">Building the official CS Form No. 212 preview…</p>;

  const duplex = pageCount > 4
    ? `This preview has ${pageCount} pages. Pages 1–4 are the official C1–C4. The extra pages are continuation sheets.`
    : "This preview is the official CS Form No. 212, pages C1–C4.";

  function printForm() {
    frameRef.current?.contentWindow?.print();
  }

  return (
    <div className="space-y-3">
      <div className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-[#f3efe6]/95 px-3 py-3 backdrop-blur">
        <div>
          <p className="font-serif text-2xl text-[#0c2340]">Preview</p>
          <p className="text-sm text-slate-600">{loaded.ticket?.ticketNumber || loaded.client?.referenceCode || "PDS"} · {loaded.client ? `${loaded.client.surname}, ${loaded.client.firstName}` : "Draft"} · version {loaded.record.version}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={primaryButton} onClick={printForm}>Print</button>
          <button type="button" className={secondaryButton} disabled={saving !== ""} onClick={() => void saveFile("pdf")}>{saving === "pdf" ? "Saving PDF…" : "Save PDF"}</button>
          <button type="button" className={secondaryButton} disabled={saving !== ""} onClick={() => void saveFile("xlsx")}>{saving === "xlsx" ? "Saving workbook…" : "Save Excel workbook"}</button>
        </div>
      </div>
      <p className="text-sm leading-6 text-slate-600">
        {duplex} Each page is long bond, 8.5 by 13 inches, with 0 margin on the top, left, right, and bottom. Nothing prints until you choose Print. In the print window, keep that paper, actual size, and no margins so the sheet stays a copy of the official page. Save PDF and Save Excel workbook open a folder window so you can keep the new file on this computer. The Excel file is the same .xlsx workbook used for import.
      </p>
      {notice ? <p className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-950">{notice}</p> : null}
      {errors.length ? <ul className="list-disc rounded-md bg-red-50 px-5 py-2 text-sm text-red-800">{errors.slice(0, 6).map((error) => <li key={error}>{error}</li>)}</ul> : null}
      <div className="mx-auto h-[1040px] w-full max-w-[680px] overflow-hidden rounded-xl border border-stone-300 bg-white shadow-sm">
        <iframe
          ref={frameRef}
          title="PDS preview"
          src={`${preview}#toolbar=0&navpanes=0&view=FitH`}
          className="h-full w-full bg-white"
        />
      </div>
      <div className="flex flex-wrap gap-2">
        {ticketId ? <Link className={secondaryButton} href={`/staff/assisted?ticket=${ticketId}`}>Edit answers</Link> : null}
        <a className={secondaryButton} href={`/api/records/${id}/wes?download=1`}>Download Work Experience Sheet</a>
        {loaded.ticket ? <button type="button" className={secondaryButton} onClick={() => void setStatus("COMPLETED")}>Mark printed</button> : null}
        {loaded.client ? <button type="button" className="rounded-md border border-red-300 px-4 py-2.5 text-sm font-semibold text-red-800" onClick={() => void purge()}>Delete my record after printing</button> : null}
      </div>
    </div>
  );
}
