import type { PrintMeta, PrintModel } from "@/lib/print-model";
import { CONTENT_W, MARGIN, addSheet, band, box, createDocument, drawFitted, wrap } from "@/lib/pdf/draw";

export async function buildWesPdf(model: PrintModel, meta: PrintMeta) {
  const { doc, fonts } = await createDocument(`Work Experience Sheet — ${model.fullName}`);
  let page = addSheet(doc);
  let y = 900;
  const fresh = () => {
    page = addSheet(doc);
    y = 900;
    page.drawText("WORK EXPERIENCE SHEET", { x: MARGIN, y, size: 14, font: fonts.bold });
    y -= 16;
    drawFitted(page, fonts.reg, `CS Form No. 212 Attachment  ·  ${model.fullName}`, MARGIN, y, CONTENT_W, 9, 7);
    y -= 12;
    const id = [meta.referenceCode, meta.ticketNumber].filter(Boolean).join("   ");
    if (id) {
      page.drawText(id, { x: MARGIN, y, size: 8, font: fonts.reg });
      y -= 14;
    }
    y -= 6;
  };
  fresh();
  if (!model.work.length) {
    page.drawText("N/A", { x: MARGIN, y, size: 10, font: fonts.reg });
  }
  model.work.forEach((row, index) => {
    const duties = wrap(row.duties || "N/A", fonts.reg, 8, CONTENT_W - 16);
    const block = 78 + duties.length * 11;
    if (y - block < 70) fresh();
    y = band(page, fonts, y, `WORK EXPERIENCE ${index + 1}`);
    const lines = [
      `Inclusive dates: ${row.from} to ${row.to}`,
      `Position: ${row.position}`,
      `Department / agency / company: ${row.office}`,
      `Immediate supervisor: ${row.supervisor}`,
      `Monthly salary: ${row.monthlySalary}    Salary grade: ${row.salaryGrade}    Status: ${row.appointmentStatus}    Government service: ${row.govtService}`,
    ];
    box(page, MARGIN, y, CONTENT_W, 16 + lines.length * 12 + duties.length * 11);
    let cursor = y - 14;
    for (const line of lines) {
      drawFitted(page, fonts.reg, line, MARGIN + 6, cursor, CONTENT_W - 12, 8, 6);
      cursor -= 12;
    }
    page.drawText("Accomplished duties and responsibilities", { x: MARGIN + 6, y: cursor, size: 7, font: fonts.bold });
    cursor -= 12;
    for (const line of duties) {
      page.drawText(line, { x: MARGIN + 6, y: cursor, size: 8, font: fonts.reg });
      cursor -= 11;
    }
    y = cursor - 10;
  });
  if (y < 120) fresh();
  y -= 10;
  page.drawText("I certify that the duties stated above are true and correct.", { x: MARGIN, y, size: 8, font: fonts.reg });
  y -= 36;
  page.drawLine({ start: { x: MARGIN, y }, end: { x: MARGIN + 240, y }, thickness: 0.7 });
  drawFitted(page, fonts.reg, model.fullName, MARGIN, y - 12, 240, 8, 6);
  page.drawText("Signature over printed name", { x: MARGIN, y: y - 24, size: 7, font: fonts.reg });
  page.drawText(`Date: ${model.dateAccomplished}`, { x: MARGIN + 280, y: y - 12, size: 8, font: fonts.reg });
  doc.getPages().forEach((sheet, index, all) => {
    drawFitted(
      sheet,
      fonts.reg,
      `CS Form No. 212 Attachment · Work Experience Sheet · Page ${index + 1} of ${all.length} · 8.5 x 13 in`,
      MARGIN,
      22,
      CONTENT_W,
      8,
      6,
    );
  });
  const bytes = await doc.save();
  return { bytes, pageCount: doc.getPageCount() };
}
