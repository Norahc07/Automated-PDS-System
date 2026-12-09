import { HttpError } from "@/lib/http";
import { renderOfficialForm } from "@/lib/official-form";
import { buildWesPdf } from "@/lib/pdf/wes";
import { buildPrintModel, type PrintMeta } from "@/lib/print-model";
import { getRecord } from "@/lib/service";

export async function renderRecord(id: string, kind: "pdf" | "wes" | "xlsx") {
  const found = await getRecord(id);
  const model = buildPrintModel(found.record.data);
  const meta: PrintMeta = {
    ticketNumber: found.ticket?.ticketNumber || "",
    referenceCode: found.client?.referenceCode || "",
    version: found.record.version,
  };
  const stem = `${(meta.referenceCode || meta.ticketNumber || "pds").replace(/[^A-Za-z0-9-]+/g, "")}-v${meta.version || 1}`;
  if (kind === "wes") {
    const pdf = await buildWesPdf(model, meta);
    return {
      bytes: pdf.bytes,
      contentType: "application/pdf",
      filename: `${stem}-work-experience-sheet.pdf`,
      pageCount: pdf.pageCount,
    };
  }
  const official = await renderOfficialForm(model, `${id}-${found.record.updatedAt}-long-0`);
  if (kind === "pdf" && official.pdf.byteLength < 1000) {
    throw new HttpError(503, "This hosted counter cannot run Excel, so the official PDF preview is unavailable here. Save the Excel workbook instead. It is the official CS Form No. 212 file, and opening it in Excel prints the same pages.");
  }
  if (kind === "xlsx") {
    return {
      bytes: official.xlsx,
      contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      filename: `${stem}.xlsx`,
      pageCount: official.pageCount,
    };
  }
  return {
    bytes: official.pdf,
    contentType: "application/pdf",
    filename: `${stem}.pdf`,
    pageCount: official.pageCount,
  };
}

export function fileResponse(file: { bytes: Uint8Array; contentType: string; filename: string; pageCount: number }, download = false) {
  return new Response(Buffer.from(file.bytes), {
    headers: {
      "Content-Type": file.contentType,
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${file.filename}"`,
      "X-Pds-Page-Count": String(file.pageCount),
      "Cache-Control": "no-store",
    },
  });
}

export function isMissing(error: unknown): error is HttpError {
  return error instanceof HttpError;
}
