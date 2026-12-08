import { samplePds } from "../lib/sample";
import { validateReady } from "../lib/validate";
import { buildPrintModel } from "../lib/print-model";
import { renderOfficialForm } from "../lib/official-form";
import { buildWesPdf } from "../lib/pdf/wes";
import { PDFDocument } from "pdf-lib";
import { emptyWork } from "../lib/defaults";

async function main() {
const sample = samplePds();
const check = validateReady(sample);
if (check.errors.length) {
  console.error(check.errors);
  throw new Error("Sample PDS failed validation.");
}

const model = buildPrintModel(sample);
const meta = { ticketNumber: "S-001", referenceCode: "PDS-2026-1000", version: 1 };
const official = await renderOfficialForm(model, "check-sample");
const loaded = await PDFDocument.load(official.pdf);
if (loaded.getPageCount() !== 4) throw new Error(`Expected 4 official pages, got ${loaded.getPageCount()}`);
loaded.getPages().forEach((page, index) => {
  const size = page.getSize();
  const a4 = Math.abs(size.width - 595.2) < 2 && Math.abs(size.height - 841.8) < 2;
  if (!a4) throw new Error(`Page ${index + 1} is ${size.width.toFixed(1)} x ${size.height.toFixed(1)}, expected the workbook page size.`);
});

const wes = await buildWesPdf(model, meta);
const wesDoc = await PDFDocument.load(wes.bytes);
if (!wesDoc.getTitle()?.includes("Work Experience Sheet")) throw new Error("Work Experience Sheet title missing.");

const overflow = samplePds();
overflow.workNa = false;
overflow.workExperience = Array.from({ length: 30 }, (_, index) => ({
  ...emptyWork(),
  from: `2020-01-${String((index % 28) + 1).padStart(2, "0")}`,
  to: index === 0 ? "PRESENT" : `2021-01-${String((index % 28) + 1).padStart(2, "0")}`,
  position: `POSITION ${index + 1}`,
  office: "CITY GOVERNMENT OF LUCENA",
  monthlySalary: "20000",
  salaryGrade: "11-1",
  appointmentStatus: "PERMANENT",
  govtService: "Y" as const,
}));
const extra = await renderOfficialForm(buildPrintModel(overflow), "check-overflow");
if (extra.pageCount <= 4) throw new Error("Overflow work rows did not add the work-experience continuation sheet.");

console.log(`Official PDS ${loaded.getPageCount()} pages. WES ${wesDoc.getPageCount()} page(s). Continuation sample ${extra.pageCount} pages.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
