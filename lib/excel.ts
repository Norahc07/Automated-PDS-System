import ExcelJS from "exceljs";
import type { PrintMeta, PrintModel } from "@/lib/print-model";

const setup: Partial<ExcelJS.PageSetup> = {
  paperSize: 5,
  orientation: "portrait",
  fitToPage: true,
  fitToWidth: 1,
  fitToHeight: 1,
  horizontalCentered: true,
  margins: { left: 0.25, right: 0.25, top: 0.25, bottom: 0.25, header: 0, footer: 0 },
};

function sheet(book: ExcelJS.Workbook, name: string) {
  const ws = book.addWorksheet(name, { pageSetup: setup });
  ws.properties.defaultRowHeight = 18;
  return ws;
}

function writeRows(ws: ExcelJS.Worksheet, headers: string[], rows: (string | number)[][]) {
  const header = ws.addRow(headers);
  header.font = { bold: true, color: { argb: "FFFFFFFF" }, name: "Calibri", size: 10 };
  header.eachCell((cell) => {
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF12304D" } };
    cell.alignment = { vertical: "middle", wrapText: true };
  });
  for (const row of rows) {
    const added = ws.addRow(row);
    added.alignment = { vertical: "middle", wrapText: true };
  }
  headers.forEach((_, index) => {
    ws.getColumn(index + 1).width = 24;
  });
}

export async function buildWorkbook(model: PrintModel, meta: PrintMeta) {
  const book = new ExcelJS.Workbook();
  book.creator = "CSC PDS Intake";
  book.title = "CS Form No. 212 (Revised 2026)";
  const guide = sheet(book, "Print guide");
  writeRows(guide, ["Item", "Instruction"], [
    ["Form", "CS Form No. 212 (Revised 2026) and Work Experience Sheet attachment"],
    ["Print file", "Use the PDF for the physical print. This workbook is the same answers in cells."],
    ["Paper", "Long bond, 8.5 x 13 inches, portrait"],
    ["Scaling", "Each PDF page is fit on one sheet with 0.25 inch margins"],
    ["Duplex", "Flip on the long edge. Sheet 1 is PDF pages 1 and 2. Sheet 2 is PDF pages 3 and 4."],
    ["Client", model.fullName],
    ["Reference", meta.referenceCode || ""],
    ["Queue", meta.ticketNumber || ""],
    ["Version", String(meta.version || "")],
  ]);

  const p = model.personal;
  const personal = sheet(book, "C1 Personal");
  writeRows(personal, ["Field", "Answer"], [
    ["Surname", p.surname],
    ["First name", p.firstName],
    ["Middle name", p.middleName],
    ["Name extension", p.nameExtension],
    ["Date of birth", p.dateOfBirth],
    ["Place of birth", p.placeOfBirth],
    ["Sex", p.sex || "N/A"],
    ["Civil status", p.civilStatus || "N/A"],
    ["Height (m)", p.height],
    ["Weight (kg)", p.weight],
    ["Blood type", p.bloodType],
    ["GSIS", p.gsis],
    ["Pag-IBIG", p.pagibig],
    ["PhilHealth", p.philhealth],
    ["SSS", p.sss],
    ["TIN", p.tin],
    ["Agency employee no.", p.agencyEmployeeNo],
    ["Citizenship", p.citizenship || "N/A"],
    ["Dual citizenship by", p.dualBy || "N/A"],
    ["Dual citizenship country", p.dualCountry],
    ["Residential address", Object.values(p.residential).join(", ")],
    ["Permanent address", Object.values(p.permanent).join(", ")],
    ["Telephone", p.telephone],
    ["Mobile", p.mobile],
    ["Email", p.email],
    ["Date accomplished", model.dateAccomplished],
  ]);

  const family = sheet(book, "C1 Family");
  writeRows(family, ["Person", "Surname", "First name", "Middle name", "Extension / notes"], [
    ["Spouse", model.spouse[0], model.spouse[1], model.spouse[2], `${model.spouse[3]} / ${model.spouseWork.join(" / ")}`],
    ["Father", model.father[0], model.father[1], model.father[2], model.father[3]],
    ["Mother's maiden name", model.mother[0], model.mother[1], model.mother[2], "Apelyido noong dalaga pa"],
    ...model.children.map((child) => ["Child", child.name, child.dob, "", ""]),
  ]);

  const education = sheet(book, "C1 Education");
  writeRows(education, ["Level", "School", "Degree", "From", "To", "Units", "Year", "Honors"], model.education);

  const eligibility = sheet(book, "C2 Eligibility");
  writeRows(eligibility, ["Career service", "Rating", "Exam date", "Place", "License", "Validity"], model.eligibility);

  const work = sheet(book, "C2 Work");
  writeRows(
    work,
    ["From", "To", "Position", "Office", "Monthly salary", "Salary grade", "Status", "Gov't service", "Supervisor", "Duties"],
    model.work.map((row) => [row.from, row.to, row.position, row.office, row.monthlySalary, row.salaryGrade, row.appointmentStatus, row.govtService, row.supervisor, row.duties]),
  );

  const voluntary = sheet(book, "C3 Voluntary");
  writeRows(voluntary, ["Organization", "From", "To", "Hours", "Position"], model.voluntary);
  const learning = sheet(book, "C3 Learning");
  writeRows(learning, ["Title", "From", "To", "Hours", "Type", "Conductor"], model.learning);
  const other = sheet(book, "C4 Other");
  writeRows(other, ["Field", "Answer"], [
    ["Skills", model.skills],
    ["Distinctions", model.distinctions],
    ["Memberships", model.memberships],
    ...model.questions.map((question) => [`${question.code} ${question.text}`, `${question.answer || ""}${question.details ? ` — ${question.details}` : ""}`]),
    ...model.references.map((row, index) => [`Reference ${index + 1}`, row.join(" / ")]),
    ["Government ID", model.govtId],
    ["ID number", model.govtIdNo],
    ["Issuance", model.govtIdIssuance],
  ]);

  const buffer = await book.xlsx.writeBuffer();
  return new Uint8Array(buffer as ArrayBuffer);
}
