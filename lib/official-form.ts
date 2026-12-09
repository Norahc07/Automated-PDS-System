import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { PDFDocument } from "pdf-lib";
import { HttpError } from "@/lib/http";
import { NOTHING_FOLLOWS, isNothingFollows } from "@/lib/markers";
import type { PrintModel } from "@/lib/print-model";
import { fillOfficialWorkbook } from "@/lib/xlsx-fill";

const execFileAsync = promisify(execFile);

const TEMPLATE_NAME = "CS Form No. 212 Revised 2026 Personal Data Sheet PDS.xlsx";
const SHEETS = [
  "C1",
  "C2",
  "C3",
  "C4",
  "C5_L&D cont.",
  "C6_Work Exp cont.",
  "C7_Family Background cont. ",
  "C8_Educ. Background cont.",
  "C9_Elig cont.",
  "C10_Vol. Work cont.",
  "C11_Other Info cont.",
] as const;

const MAIN = new Set(["C1", "C2", "C3", "C4"]);

type CellWrite = { sheet: string; addr: string; text?: string; bool?: boolean; clear?: boolean; date?: boolean; merge?: boolean };

let queue: Promise<unknown> = Promise.resolve();

function range(start: number, end: number) {
  return Array.from({ length: end - start + 1 }, (_, index) => start + index);
}

function yearOf(value: string) {
  if (!value || value.toUpperCase() === "N/A") return "N/A";
  const match = value.match(/(\d{4})/);
  return match?.[1] || value;
}

function otherLines(value: string) {
  return value
    .split(/\n+/)
    .map((line) => line.trim())
    .filter((line) => line && line.toUpperCase() !== "N/A" && line.toUpperCase() !== "NA" && !isNothingFollows(line));
}

function writeOther(lines: string[], column: "A" | "C" | "I", text: (sheet: string, cell: string, value: string) => void) {
  const rows = lines.length ? lines : ["N/A"];
  spill("C3", range(39, 45), "C11_Other Info cont.", range(4, 34), rows, (sheet, row, item) => {
    text(sheet, `${column}${row}`, item);
  });
  placeMarker("C3", range(39, 45), "C11_Other Info cont.", range(4, 34), lines.length, (sheet, row) => text(sheet, `${column}${row}`, NOTHING_FOLLOWS));
}

function enqueue<T>(task: () => Promise<T>) {
  const run = queue.then(task, task);
  queue = run.then(() => undefined, () => undefined);
  return run;
}

export async function renderOfficialForm(model: PrintModel, cacheKey: string) {
  return enqueue(() => renderOfficialFormNow(model, cacheKey));
}

async function renderOfficialFormNow(model: PrintModel, cacheKey: string) {
  const dir = path.join(os.tmpdir(), "pds-forms");
  fs.mkdirSync(dir, { recursive: true });
  const safeKey = cacheKey.replace(/[^A-Za-z0-9._-]+/g, "_");
  const pdfPath = path.join(dir, `${safeKey}.pdf`);
  const xlsxPath = path.join(dir, `${safeKey}.xlsx`);
  if (fs.existsSync(pdfPath) && fs.existsSync(xlsxPath) && fs.statSync(pdfPath).size > 1000) {
    const bytes = fs.readFileSync(pdfPath);
    const doc = await PDFDocument.load(bytes);
    return { pdf: bytes, xlsx: fs.readFileSync(xlsxPath), pageCount: doc.getPageCount() };
  }

  const template = path.join(process.cwd(), TEMPLATE_NAME);
  if (!fs.existsSync(template)) throw new HttpError(500, "The official CS Form No. 212 workbook is missing from the project folder.");
  const copy = path.join(os.tmpdir(), `pds-template-${process.pid}-${Date.now()}.xlsx`);
  fs.copyFileSync(template, copy);

  const cells: CellWrite[] = [];
  const used = new Set<string>(MAIN);
  const text = (sheet: string, addr: string, value: string) => {
    cells.push({ sheet, addr, text: value });
    used.add(sheet);
  };
  const banner = (sheet: string, row: number) => {
    const last = sheet === "C2" || sheet.startsWith("C6") ? "M" : "K";
    cells.push({ sheet, addr: `A${row}:${last}${row}`, text: NOTHING_FOLLOWS, merge: true });
    used.add(sheet);
  };
  const bool = (sheet: string, addr: string, value: boolean) => {
    cells.push({ sheet, addr, bool: value });
    used.add(sheet);
  };
  const yesNo = (yes: string, no: string, answer: "" | "YES" | "NO") => {
    bool("C4", yes, answer === "YES");
    bool("C4", no, answer === "NO");
  };

  const personal = model.personal;
  text("C1", "D10", personal.surname);
  text("C1", "D11", personal.firstName);
  text("C1", "N11", personal.nameExtension);
  text("C1", "D12", personal.middleName);
  text("C1", "D13", personal.dateOfBirth);
  text("C1", "D15", personal.placeOfBirth);
  bool("C1", "D16", personal.sex === "MALE");
  bool("C1", "E16", personal.sex === "FEMALE");
  bool("C1", "D17", personal.civilStatus === "SINGLE");
  bool("C1", "E17", personal.civilStatus === "MARRIED");
  bool("C1", "D18", personal.civilStatus === "WIDOWED");
  bool("C1", "E19", personal.civilStatus === "SEPARATED");
  bool("C1", "D20", personal.civilStatus === "OTHER");
  if (personal.civilStatus === "OTHER") text("C1", "E20", personal.civilStatusOther);
  text("C1", "D22", personal.height);
  text("C1", "D24", personal.weight);
  text("C1", "D25", personal.bloodType);
  text("C1", "D27", personal.gsis);
  text("C1", "D29", personal.pagibig);
  text("C1", "D31", personal.philhealth);
  text("C1", "D32", "N/A");
  text("C1", "D33", personal.tin);
  text("C1", "D34", personal.agencyEmployeeNo);
  bool("C1", "J13", personal.citizenship === "FILIPINO");
  bool("C1", "K13", personal.citizenship === "DUAL");
  bool("C1", "L14", personal.dualBy === "BIRTH");
  bool("C1", "M14", personal.dualBy === "NATURALIZATION");
  if (personal.citizenship !== "DUAL") cells.push({ sheet: "C1", addr: "J16", clear: true });

  const residential = personal.residential;
  text("C1", "I17", residential.house);
  text("C1", "L17", residential.street);
  text("C1", "I19", residential.subdivision);
  text("C1", "L19", residential.barangay);
  text("C1", "I22", residential.city);
  text("C1", "L22", residential.province);
  text("C1", "I24", residential.zip);
  const permanent = personal.permanent;
  text("C1", "I25", permanent.house);
  text("C1", "L25", permanent.street);
  text("C1", "I27", permanent.subdivision);
  text("C1", "L27", permanent.barangay);
  text("C1", "I29", permanent.city);
  text("C1", "L29", permanent.province);
  text("C1", "I31", permanent.zip);
  text("C1", "I32", personal.telephone);
  text("C1", "I33", personal.mobile);
  text("C1", "I34", personal.email);

  text("C1", "D36", model.spouse[0] || "N/A");
  text("C1", "D37", model.spouse[1] || "N/A");
  text("C1", "H37", model.spouse[3] || "N/A");
  text("C1", "D38", model.spouse[2] || "N/A");
  text("C1", "D39", model.spouseWork[0] || "N/A");
  text("C1", "D40", model.spouseWork[1] || "N/A");
  text("C1", "D41", model.spouseWork[2] || "N/A");
  text("C1", "D42", model.spouseWork[3] || "N/A");
  const extraSpouses = model.additionalSpouses || [];
  extraSpouses.forEach((spouse, index) => {
    const row = 4 + index;
    if (row > 23) return;
    text("C7_Family Background cont. ", `A${row}`, spouse[0]);
    text("C7_Family Background cont. ", `B${row}`, spouse[1]);
    text("C7_Family Background cont. ", `C${row}`, spouse[2]);
    text("C7_Family Background cont. ", `D${row}`, spouse[3]);
    text("C7_Family Background cont. ", `E${row}`, spouse[4]);
    text("C7_Family Background cont. ", `F${row}`, spouse[5]);
    text("C7_Family Background cont. ", `G${row}`, spouse[6]);
    text("C7_Family Background cont. ", `H${row}`, spouse[7]);
  });
  const spouseMarkerRow = 4 + extraSpouses.length;
  if (extraSpouses.length && spouseMarkerRow <= 23) text("C7_Family Background cont. ", `A${spouseMarkerRow}`, NOTHING_FOLLOWS);
  text("C1", "D44", model.father[0] || "N/A");
  text("C1", "D45", model.father[1] || "N/A");
  text("C1", "H45", model.father[3] || "N/A");
  text("C1", "D46", model.father[2] || "N/A");
  text("C1", "D48", model.mother[0] || "N/A");
  text("C1", "D49", model.mother[1] || "N/A");
  text("C1", "D50", model.mother[2] || "N/A");

  spill("C1", [37, 38, 39, 40, 41, 43, 44, 45, 46], "C7_Family Background cont. ", range(4, 23), model.children, (sheet, row, child) => {
    text(sheet, `I${row}`, child.name);
    text(sheet, `${sheet === "C1" ? "M" : "L"}${row}`, child.dob);
  });

  model.education.forEach((row, index) => {
    const excelRow = 55 + index;
    text("C1", `D${excelRow}`, row[1] || "N/A");
    text("C1", `G${excelRow}`, row[2] || "N/A");
    text("C1", `J${excelRow}`, yearOf(row[3] || "N/A"));
    text("C1", `K${excelRow}`, yearOf(row[4] || "N/A"));
    text("C1", `L${excelRow}`, row[5] || "N/A");
    text("C1", `M${excelRow}`, row[6] || "N/A");
    text("C1", `N${excelRow}`, row[7] || "N/A");
  });
  const extraEducation = model.additionalEducation || [];
  extraEducation.forEach((row, index) => {
    const excelRow = 6 + index;
    if (excelRow > 42) return;
    text("C8_Educ. Background cont.", `A${excelRow}`, row[0]);
    text("C8_Educ. Background cont.", `D${excelRow}`, row[1]);
    text("C8_Educ. Background cont.", `G${excelRow}`, row[2]);
    text("C8_Educ. Background cont.", `J${excelRow}`, yearOf(row[3] || "N/A"));
    text("C8_Educ. Background cont.", `K${excelRow}`, yearOf(row[4] || "N/A"));
    text("C8_Educ. Background cont.", `L${excelRow}`, row[5]);
    text("C8_Educ. Background cont.", `M${excelRow}`, yearOf(row[6] || "N/A"));
    text("C8_Educ. Background cont.", `N${excelRow}`, row[7]);
  });
  const educationMarkerRow = 6 + extraEducation.length;
  if (extraEducation.length && educationMarkerRow <= 42) text("C8_Educ. Background cont.", `A${educationMarkerRow}`, NOTHING_FOLLOWS);

  const eligibilityRows = model.eligibility.filter((item) => item[0] !== "N/A");
  spill("C2", range(5, 11), "C9_Elig cont.", range(5, 28), model.eligibility, (sheet, row, item) => {
    text(sheet, `A${row}`, item[0] || "N/A");
    text(sheet, `F${row}`, item[1] || "N/A");
    text(sheet, `G${row}`, item[2] || "N/A");
    text(sheet, `I${row}`, item[3] || "N/A");
    if (sheet === "C2") {
      text(sheet, `L${row}`, item[4] || "N/A");
      text(sheet, `M${row}`, item[5] || "N/A");
    } else {
      text(sheet, `J${row}`, item[4] || "N/A");
      text(sheet, `K${row}`, item[5] || "N/A");
    }
  });
  placeMarker("C2", range(5, 11), "C9_Elig cont.", range(5, 28), eligibilityRows.length, banner);

  const workRows = model.work.filter((item) => item.position !== "N/A");
  spill("C2", range(18, 41), "C6_Work Exp cont.", range(7, 39), model.work, (sheet, row, item) => {
    text(sheet, `A${row}`, item.from);
    text(sheet, `C${row}`, item.to);
    text(sheet, `D${row}`, item.position);
    text(sheet, `G${row}`, item.office);
    text(sheet, `J${row}`, item.monthlySalary);
    text(sheet, `K${row}`, item.salaryGrade);
    text(sheet, `L${row}`, item.appointmentStatus);
    text(sheet, `M${row}`, item.govtService);
  });
  placeMarker("C2", range(18, 41), "C6_Work Exp cont.", range(7, 39), workRows.length, banner);

  const learningRows = model.learning.filter((item) => item[0] !== "N/A");
  spill("C3", range(5, 21), "C5_L&D cont.", range(6, 49), model.learning, (sheet, row, item) => {
    text(sheet, `A${row}`, item[0] || "N/A");
    text(sheet, `E${row}`, item[1] || "N/A");
    text(sheet, `F${row}`, item[2] || "N/A");
    text(sheet, `G${row}`, item[3] || "N/A");
    text(sheet, `H${row}`, item[4] || "N/A");
    text(sheet, `I${row}`, item[5] || "N/A");
  });
  placeMarker("C3", range(5, 21), "C5_L&D cont.", range(6, 49), learningRows.length, banner);

  const voluntaryRows = model.voluntary.filter((item) => item[0] !== "N/A");
  spill("C3", range(27, 35), "C10_Vol. Work cont.", range(6, 34), model.voluntary, (sheet, row, item) => {
    text(sheet, `A${row}`, item[0] || "N/A");
    text(sheet, `E${row}`, item[1] || "N/A");
    text(sheet, `F${row}`, item[2] || "N/A");
    text(sheet, `G${row}`, item[3] || "N/A");
    text(sheet, `H${row}`, item[4] || "N/A");
  });
  placeMarker("C3", range(27, 35), "C10_Vol. Work cont.", range(6, 34), voluntaryRows.length, banner);

  writeOther(otherLines(model.skills), "A", text);
  writeOther(otherLines(model.distinctions), "C", text);
  writeOther(otherLines(model.memberships), "I", text);

  const questions = Object.fromEntries(model.questions.map((question) => [question.code, question]));
  const questionCells: Record<string, { yes: string; no: string; details: string }> = {
    "34.a": { yes: "H3", no: "J3", details: "I6" },
    "34.b": { yes: "H8", no: "J8", details: "I11" },
    "35.a": { yes: "H13", no: "J13", details: "I15" },
    "35.b": { yes: "H18", no: "J18", details: "L19" },
    "36": { yes: "H23", no: "J23", details: "I25" },
    "37": { yes: "H27", no: "J27", details: "I29" },
    "38.a": { yes: "H31", no: "J31", details: "L32" },
    "38.b": { yes: "H34", no: "J34", details: "L35" },
    "39": { yes: "H37", no: "J37", details: "I39" },
    "40.a": { yes: "H43", no: "J43", details: "I44" },
    "40.b": { yes: "H45", no: "J45", details: "I46" },
    "40.c": { yes: "H47", no: "J47", details: "I48" },
  };
  for (const [code, cellsForQuestion] of Object.entries(questionCells)) {
    const question = questions[code];
    yesNo(cellsForQuestion.yes, cellsForQuestion.no, question?.answer || "");
    if (question?.answer === "YES" && question.details) text("C4", cellsForQuestion.details, question.details);
    if (code === "35.b" && question?.answer === "YES") {
      if (question.dateFiled) text("C4", "L20", question.dateFiled);
      if (question.caseStatus) text("C4", "L21", question.caseStatus);
    }
  }
  bool("C4", "H6", false);

  model.references.forEach((reference, index) => {
    const row = 52 + index;
    text("C4", `A${row}`, reference[0] || "N/A");
    text("C4", `G${row}`, reference[1] || "N/A");
    text("C4", `H${row}`, reference[2] || "N/A");
  });
  text("C4", "D61", model.govtId);
  text("C4", "D62", model.govtIdNo);
  text("C4", "D64", model.govtIdIssuance);
  for (const addr of ["L61", "J43", "I47", "G64"]) {
    const sheet = addr === "L61" ? "C1" : addr === "J43" ? "C2" : addr === "I47" ? "C3" : "C4";
    text(sheet, addr, model.dateAccomplished);
  }
  const signatureNotes: Array<[string, string]> = [
    ["C1", "D61"],
    ["C2", "D43"],
    ["C3", "C47"],
    ["C4", "G60"],
    ["C4", "F68"],
    ["C5_L&D cont.", "C50"],
    ["C6_Work Exp cont.", "D40"],
    ["C7_Family Background cont. ", "C24"],
    ["C8_Educ. Background cont.", "D43"],
    ["C9_Elig cont.", "D29"],
    ["C10_Vol. Work cont.", "C35"],
    ["C11_Other Info cont.", "C35"],
  ];
  for (const [sheet, addr] of signatureNotes) cells.push({ sheet, addr, clear: true });

  if (process.platform !== "win32") {
    fs.rmSync(copy, { force: true });
    try {
      const xlsx = await fillOfficialWorkbook(fs.readFileSync(template), {
        cells,
        hide: SHEETS.filter((name) => !used.has(name)),
        country: personal.citizenship === "DUAL" && personal.dualCountry !== "N/A" ? personal.dualCountry : "",
      });
      return { pdf: Buffer.alloc(0), xlsx, pageCount: 0 };
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw new HttpError(500, error instanceof Error ? error.message : "The official workbook could not be saved.");
    }
  }

  let photo = "";
  if (model.photoDataUrl?.startsWith("data:image/")) {
    const match = model.photoDataUrl.match(/^data:image\/(png|jpeg|jpg);base64,(.+)$/);
    if (match) {
      photo = path.join(os.tmpdir(), `pds-photo-${process.pid}-${Date.now()}.${match[1] === "png" ? "png" : "jpg"}`);
      fs.writeFileSync(photo, Buffer.from(match[2], "base64"));
    }
  }

  const payload = {
    template: copy,
    pdf: pdfPath,
    xlsx: xlsxPath,
    photo,
    country: personal.citizenship === "DUAL" && personal.dualCountry !== "N/A" ? personal.dualCountry : "",
    hide: SHEETS.filter((name) => !used.has(name)),
    cells,
  };
  const payloadPath = path.join(os.tmpdir(), `pds-fill-${process.pid}-${Date.now()}.json`);
  fs.writeFileSync(payloadPath, JSON.stringify(payload));
  try {
    await execFileAsync(
      "powershell.exe",
      ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", path.join(process.cwd(), "scripts", "fill-official-form.ps1"), "-Payload", payloadPath],
      { timeout: 300000, windowsHide: true, maxBuffer: 4 * 1024 * 1024 },
    );
  } catch (error) {
    const failure = error as { stderr?: string; stdout?: string; message?: string };
    const detail = [failure.stderr, failure.stdout, failure.message].map((part) => part?.trim()).filter(Boolean).join("\n");
    throw new HttpError(500, detail || "Excel could not print the official PDS.");
  } finally {
    fs.rmSync(payloadPath, { force: true });
    fs.rmSync(copy, { force: true });
    if (photo) fs.rmSync(photo, { force: true });
  }

  const pdf = fs.readFileSync(pdfPath);
  const doc = await PDFDocument.load(pdf);
  return { pdf, xlsx: fs.readFileSync(xlsxPath), pageCount: doc.getPageCount() };
}

function placeMarker(mainSheet: string, mainRows: number[], continuationSheet: string, continuationRows: number[], used: number, write: (sheet: string, row: number) => void) {
  if (used < 1) return;
  if (used < mainRows.length) write(mainSheet, mainRows[used]);
  else if (used - mainRows.length < continuationRows.length) write(continuationSheet, continuationRows[used - mainRows.length]);
}

function spill<T>(
  mainSheet: string,
  mainRows: number[],
  continuationSheet: string,
  continuationRows: number[],
  items: T[],
  write: (sheet: string, row: number, item: T) => void,
) {
  items.forEach((item, index) => {
    if (index < mainRows.length) write(mainSheet, mainRows[index], item);
    else if (index - mainRows.length < continuationRows.length) write(continuationSheet, continuationRows[index - mainRows.length], item);
  });
}
