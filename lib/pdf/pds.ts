import type { PDFImage, PDFPage } from "pdf-lib";
import type { PrintMeta, PrintModel, PrintWork } from "@/lib/print-model";
import {
  CONTENT_W,
  MARGIN,
  addSheet,
  band,
  box,
  cells,
  createDocument,
  drawFitted,
  headerRow,
  labeled,
  mark,
  stampFooters,
  tableRow,
  wrap,
  type Fonts,
} from "@/lib/pdf/draw";

const EDU = [78, 150, 110, 48, 48, 50, 40, 52];
const ELIG = [168, 52, 70, 116, 90, 80];
const WORK = [48, 52, 90, 130, 62, 58, 86, 50];
const VOL = [220, 70, 70, 50, 166];
const LEARN = [170, 64, 64, 46, 80, 152];

function masthead(page: PDFPage, fonts: Fonts, meta: PrintMeta, fullName: string, title: string) {
  page.drawText("REPUBLIC OF THE PHILIPPINES", { x: MARGIN, y: 908, size: 8, font: fonts.bold });
  if (meta.ticketNumber) {
    const width = fonts.bold.widthOfTextAtSize(meta.ticketNumber, 12);
    page.drawText(meta.ticketNumber, { x: MARGIN + CONTENT_W - width, y: 906, size: 12, font: fonts.bold });
  }
  page.drawText("CIVIL SERVICE COMMISSION", { x: MARGIN, y: 896, size: 8, font: fonts.reg });
  const ref = [meta.referenceCode, meta.version ? `Version ${meta.version}` : ""].filter(Boolean).join("   ");
  if (ref) {
    const width = fonts.reg.widthOfTextAtSize(ref, 8);
    page.drawText(ref, { x: MARGIN + CONTENT_W - width, y: 896, size: 8, font: fonts.reg });
  }
  page.drawText(title, { x: MARGIN, y: 876, size: 13, font: fonts.bold });
  drawFitted(page, fonts.reg, fullName, MARGIN, 860, CONTENT_W, 8, 6);
  drawFitted(
    page,
    fonts.reg,
    "CS Form No. 212 (Revised 2026). Dates print as dd/mm/yyyy. Blank optional answers print as N/A.",
    MARGIN,
    846,
    CONTENT_W,
    7,
    6,
  );
  return 832;
}

function checks(page: PDFPage, fonts: Fonts, x: number, y: number, options: { label: string; on: boolean }[]) {
  let cursor = x;
  for (const option of options) {
    mark(page, cursor, y, option.on);
    page.drawText(option.label, { x: cursor + 9, y: y + 1, size: 6.5, font: fonts.reg });
    cursor += 9 + fonts.reg.widthOfTextAtSize(option.label, 6.5) + 8;
  }
}

function pageOne(page: PDFPage, fonts: Fonts, model: PrintModel, meta: PrintMeta) {
  const p = model.personal;
  let y = masthead(page, fonts, meta, model.fullName, "PERSONAL DATA SHEET");
  y = band(page, fonts, y, "I. PERSONAL INFORMATION");
  y = cells(page, fonts, y, 24, [
    { w: 170, label: "SURNAME", value: p.surname },
    { w: 180, label: "FIRST NAME", value: p.firstName },
    { w: 156, label: "MIDDLE NAME", value: p.middleName },
    { w: 70, label: "NAME EXTENSION", value: p.nameExtension },
  ]);
  y = cells(page, fonts, y, 24, [
    { w: 120, label: "DATE OF BIRTH", value: p.dateOfBirth },
    { w: 456, label: "PLACE OF BIRTH", value: p.placeOfBirth },
  ]);
  box(page, MARGIN, y, CONTENT_W, 32);
  page.drawText("SEX", { x: MARGIN + 4, y: y - 8, size: 5, font: fonts.bold });
  checks(page, fonts, MARGIN + 4, y - 24, [
    { label: "MALE", on: p.sex === "MALE" },
    { label: "FEMALE", on: p.sex === "FEMALE" },
  ]);
  page.drawText("CIVIL STATUS", { x: MARGIN + 150, y: y - 8, size: 5, font: fonts.bold });
  checks(page, fonts, MARGIN + 150, y - 24, [
    { label: "SINGLE", on: p.civilStatus === "SINGLE" },
    { label: "MARRIED", on: p.civilStatus === "MARRIED" },
    { label: "WIDOWED", on: p.civilStatus === "WIDOWED" },
    { label: "SEPARATED", on: p.civilStatus === "SEPARATED" },
    { label: p.civilStatus === "OTHER" ? `OTHER: ${p.civilStatusOther}` : "OTHER", on: p.civilStatus === "OTHER" },
  ]);
  y -= 32;
  y = cells(page, fonts, y, 24, [
    { w: 80, label: "HEIGHT (m)", value: p.height },
    { w: 70, label: "WEIGHT (kg)", value: p.weight },
    { w: 70, label: "BLOOD TYPE", value: p.bloodType },
    { w: 356, label: "CITIZENSHIP", value: p.citizenship === "DUAL" ? `DUAL · ${p.dualBy || ""} · ${p.dualCountry}` : p.citizenship || "N/A" },
  ]);
  y = cells(page, fonts, y, 24, [
    { w: 96, label: "GSIS ID NO.", value: p.gsis },
    { w: 96, label: "PAG-IBIG ID NO.", value: p.pagibig },
    { w: 96, label: "PHILHEALTH NO.", value: p.philhealth },
    { w: 96, label: "SSS NO.", value: p.sss },
    { w: 96, label: "TIN", value: p.tin },
    { w: 96, label: "AGENCY EMPLOYEE NO.", value: p.agencyEmployeeNo },
  ]);
  y = band(page, fonts, y, "RESIDENTIAL ADDRESS");
  y = cells(page, fonts, y, 22, [
    { w: 144, label: "HOUSE / BLOCK / LOT", value: p.residential.house },
    { w: 216, label: "STREET", value: p.residential.street },
    { w: 216, label: "SUBDIVISION / VILLAGE", value: p.residential.subdivision },
  ]);
  y = cells(page, fonts, y, 22, [
    { w: 144, label: "BARANGAY", value: p.residential.barangay },
    { w: 168, label: "CITY / MUNICIPALITY", value: p.residential.city },
    { w: 168, label: "PROVINCE", value: p.residential.province },
    { w: 96, label: "ZIP CODE", value: p.residential.zip },
  ]);
  y = band(page, fonts, y, "PERMANENT ADDRESS");
  y = cells(page, fonts, y, 22, [
    { w: 144, label: "HOUSE / BLOCK / LOT", value: p.permanent.house },
    { w: 216, label: "STREET", value: p.permanent.street },
    { w: 216, label: "SUBDIVISION / VILLAGE", value: p.permanent.subdivision },
  ]);
  y = cells(page, fonts, y, 22, [
    { w: 144, label: "BARANGAY", value: p.permanent.barangay },
    { w: 168, label: "CITY / MUNICIPALITY", value: p.permanent.city },
    { w: 168, label: "PROVINCE", value: p.permanent.province },
    { w: 96, label: "ZIP CODE", value: p.permanent.zip },
  ]);
  y = cells(page, fonts, y, 22, [
    { w: 192, label: "TELEPHONE NO.", value: p.telephone },
    { w: 192, label: "MOBILE NO.", value: p.mobile },
    { w: 192, label: "E-MAIL ADDRESS", value: p.email },
  ]);

  y = band(page, fonts, y, "II. FAMILY BACKGROUND");
  y = cells(page, fonts, y, 22, [
    { w: 150, label: "SPOUSE'S SURNAME", value: model.spouse[0] },
    { w: 160, label: "FIRST NAME", value: model.spouse[1] },
    { w: 160, label: "MIDDLE NAME", value: model.spouse[2] },
    { w: 106, label: "NAME EXTENSION", value: model.spouse[3] },
  ]);
  y = cells(page, fonts, y, 22, [
    { w: 140, label: "OCCUPATION", value: model.spouseWork[0] },
    { w: 160, label: "EMPLOYER / BUSINESS", value: model.spouseWork[1] },
    { w: 180, label: "BUSINESS ADDRESS", value: model.spouseWork[2] },
    { w: 96, label: "TELEPHONE", value: model.spouseWork[3] },
  ]);
  const shownChildren = model.children.slice(0, 8);
  y = band(page, fonts, y, shownChildren.length < model.children.length ? "CHILDREN  ·  more names continue after page 4" : "CHILDREN");
  y = headerRow(page, fonts, y, 14, [420, 156], ["FULL NAME", "DATE OF BIRTH"]);
  for (const child of shownChildren) y = tableRow(page, fonts, y, 14, [420, 156], [child.name, child.dob]);
  y = cells(page, fonts, y, 22, [
    { w: 150, label: "FATHER'S SURNAME", value: model.father[0] },
    { w: 160, label: "FIRST NAME", value: model.father[1] },
    { w: 160, label: "MIDDLE NAME", value: model.father[2] },
    { w: 106, label: "NAME EXTENSION", value: model.father[3] },
  ]);
  y = cells(page, fonts, y, 24, [
    { w: 220, label: "MOTHER'S MAIDEN SURNAME (APELYIDO NOONG DALAGA PA)", value: model.mother[0] },
    { w: 178, label: "FIRST NAME", value: model.mother[1] },
    { w: 178, label: "MIDDLE NAME", value: model.mother[2] },
  ]);

  y = band(page, fonts, y, "III. EDUCATIONAL BACKGROUND");
  y = headerRow(page, fonts, y, 22, EDU, ["LEVEL", "NAME OF SCHOOL", "BASIC EDUCATION / DEGREE", "FROM", "TO", "UNITS / LEVEL", "YEAR", "HONORS"]);
  for (const row of model.education) y = tableRow(page, fonts, y, 16, EDU, row);
  return model.children.slice(8);
}

function workValues(row: PrintWork) {
  return [row.from, row.to, row.position, row.office, row.monthlySalary, row.salaryGrade, row.appointmentStatus, row.govtService];
}

function pageTwo(page: PDFPage, fonts: Fonts, model: PrintModel, meta: PrintMeta) {
  let y = masthead(page, fonts, meta, model.fullName, "PERSONAL DATA SHEET");
  const eligShown = model.eligibility.slice(0, 7);
  y = band(page, fonts, y, eligShown.length < model.eligibility.length ? "IV. CIVIL SERVICE ELIGIBILITY  ·  continued after page 4" : "IV. CIVIL SERVICE ELIGIBILITY");
  y = headerRow(page, fonts, y, 20, ELIG, ["CAREER SERVICE / BOARD / BAR", "RATING", "DATE OF EXAM", "PLACE OF EXAM", "LICENSE NO.", "VALIDITY"]);
  for (const row of eligShown) y = tableRow(page, fonts, y, 16, ELIG, row);
  const room = y - 36 - 14 - 28;
  const capacity = Math.max(8, Math.floor(room / 16));
  const workShown = model.work.slice(0, capacity);
  y = band(page, fonts, y, workShown.length < model.work.length ? "V. WORK EXPERIENCE  ·  continued after page 4" : "V. WORK EXPERIENCE");
  y = headerRow(page, fonts, y, 28, WORK, ["FROM", "TO", "POSITION TITLE", "DEPARTMENT / AGENCY / OFFICE", "MONTHLY SALARY", "SALARY GRADE (00-0)", "STATUS OF APPOINTMENT", "GOV'T Y/N"]);
  for (const row of workShown) y = tableRow(page, fonts, y, 16, WORK, workValues(row));
  return { eligibility: model.eligibility.slice(7), work: model.work.slice(workShown.length) };
}

function pageThree(page: PDFPage, fonts: Fonts, model: PrintModel, meta: PrintMeta) {
  let y = masthead(page, fonts, meta, model.fullName, "PERSONAL DATA SHEET");
  const volShown = model.voluntary.slice(0, 8);
  y = band(page, fonts, y, volShown.length < model.voluntary.length ? "VI. VOLUNTARY WORK  ·  continued after page 4" : "VI. VOLUNTARY WORK OR INVOLVEMENT IN CIVIC ORGANIZATIONS");
  y = headerRow(page, fonts, y, 20, VOL, ["NAME AND ADDRESS OF ORGANIZATION", "FROM", "TO", "HOURS", "POSITION / NATURE OF WORK"]);
  for (const row of volShown) y = tableRow(page, fonts, y, 16, VOL, row);
  const reserve = 210;
  const learnRoom = y - reserve - 14 - 20;
  const learnFit = Math.max(1, Math.floor(learnRoom / 16));
  const learnShown = model.learning.slice(0, learnFit);
  y = band(page, fonts, y, learnShown.length < model.learning.length ? "VII. LEARNING AND DEVELOPMENT  ·  continued after page 4" : "VII. LEARNING AND DEVELOPMENT");
  y = headerRow(page, fonts, y, 20, LEARN, ["TITLE OF PROGRAM", "FROM", "TO", "HOURS", "TYPE", "CONDUCTED / SPONSORED BY"]);
  for (const row of learnShown) y = tableRow(page, fonts, y, 16, LEARN, row);
  y = band(page, fonts, y, "VIII. OTHER INFORMATION");
  const boxH = Math.max(48, Math.min(64, (y - 40) / 3));
  for (const [label, value] of [
    ["31. SPECIAL SKILLS AND HOBBIES", model.skills],
    ["32. NON-ACADEMIC DISTINCTIONS / RECOGNITION", model.distinctions],
    ["33. MEMBERSHIP IN ASSOCIATION / ORGANIZATION", model.memberships],
  ] as const) {
    labeled(page, fonts, MARGIN, y, CONTENT_W, boxH, label, value);
    y -= boxH;
  }
  return { voluntary: model.voluntary.slice(8), learning: model.learning.slice(learnShown.length) };
}

function pageFour(page: PDFPage, fonts: Fonts, model: PrintModel, meta: PrintMeta, photo: PDFImage | null) {
  let y = masthead(page, fonts, meta, model.fullName, "PERSONAL DATA SHEET");
  y = band(page, fonts, y, "ITEMS 34 TO 40  ·  BACKGROUND");
  for (const question of model.questions) {
    const height = question.answer === "YES" ? 34 : 26;
    box(page, MARGIN, y, CONTENT_W, height);
    page.drawText(question.code, { x: MARGIN + 4, y: y - 12, size: 7, font: fonts.bold });
    const lines = wrap(question.text, fonts.reg, 6.5, 360).slice(0, 2);
    lines.forEach((line, index) => {
      page.drawText(line, { x: MARGIN + 36, y: y - 11 - index * 8, size: 6.5, font: fonts.reg });
    });
    mark(page, MARGIN + 410, y - 14, question.answer === "YES");
    page.drawText("YES", { x: MARGIN + 420, y: y - 13, size: 6.5, font: fonts.bold });
    mark(page, MARGIN + 448, y - 14, question.answer === "NO");
    page.drawText("NO", { x: MARGIN + 458, y: y - 13, size: 6.5, font: fonts.bold });
    if (question.answer === "YES") {
      drawFitted(page, fonts.reg, question.details, MARGIN + 36, y - 24, 500, 7, 5.5);
    }
    y -= height;
  }
  y = band(page, fonts, y, "41. REFERENCES");
  y = headerRow(page, fonts, y, 14, [200, 246, 130], ["NAME", "ADDRESS", "TELEPHONE"]);
  for (const row of model.references) y = tableRow(page, fonts, y, 16, [200, 246, 130], row);
  y = cells(page, fonts, y, 22, [
    { w: 180, label: "GOVERNMENT ISSUED ID", value: model.govtId },
    { w: 160, label: "ID NUMBER", value: model.govtIdNo },
    { w: 236, label: "DATE / PLACE OF ISSUANCE", value: model.govtIdIssuance },
  ]);
  const blockTop = y;
  const blockH = Math.min(168, y - 40);
  box(page, MARGIN, blockTop, 360, blockH);
  page.drawText("42. DECLARATION", { x: MARGIN + 6, y: blockTop - 12, size: 8, font: fonts.bold });
  const oath = wrap(
    "I declare under oath that I have personally accomplished this Personal Data Sheet, that the answers given are true, correct, and complete, and that I consent to the verification of the information stated here.",
    fonts.reg,
    7.5,
    340,
  );
  oath.forEach((line, index) => page.drawText(line, { x: MARGIN + 6, y: blockTop - 28 - index * 10, size: 7.5, font: fonts.reg }));
  page.drawLine({ start: { x: MARGIN + 16, y: blockTop - blockH + 48 }, end: { x: MARGIN + 250, y: blockTop - blockH + 48 }, thickness: 0.6 });
  drawFitted(page, fonts.reg, model.fullName, MARGIN + 16, blockTop - blockH + 36, 230, 7, 5.5);
  page.drawText("Signature over printed name", { x: MARGIN + 16, y: blockTop - blockH + 24, size: 6, font: fonts.reg });
  page.drawText(`Date accomplished: ${model.dateAccomplished}`, { x: MARGIN + 16, y: blockTop - blockH + 12, size: 7, font: fonts.bold });

  box(page, MARGIN + 366, blockTop, 100, blockH);
  page.drawText("PASSPORT PHOTO", { x: MARGIN + 372, y: blockTop - 12, size: 6, font: fonts.bold });
  if (photo) {
    const maxW = 88;
    const maxH = blockH - 28;
    const scale = Math.min(maxW / photo.width, maxH / photo.height);
    const w = photo.width * scale;
    const h = photo.height * scale;
    page.drawImage(photo, {
      x: MARGIN + 366 + (100 - w) / 2,
      y: blockTop - blockH + 8 + (maxH - h) / 2,
      width: w,
      height: h,
    });
  } else {
    const note = wrap("Attach 4.5 cm x 3.5 cm photo taken within the last 6 months.", fonts.reg, 6.5, 86);
    note.forEach((line, index) => page.drawText(line, { x: MARGIN + 372, y: blockTop - 36 - index * 9, size: 6.5, font: fonts.reg }));
  }
  box(page, MARGIN + 472, blockTop, 104, blockH);
  page.drawText("RIGHT THUMBMARK", { x: MARGIN + 480, y: blockTop - 12, size: 6, font: fonts.bold });
  page.drawText("Affix thumbmark at the counter.", { x: MARGIN + 480, y: blockTop - 28, size: 6, font: fonts.reg });
}

function continuation(
  doc: Parameters<typeof addSheet>[0],
  fonts: Fonts,
  meta: PrintMeta,
  fullName: string,
  extra: {
    children: { name: string; dob: string }[];
    eligibility: string[][];
    work: PrintWork[];
    voluntary: string[][];
    learning: string[][];
  },
) {
  const pending = {
    children: [...extra.children],
    eligibility: [...extra.eligibility],
    work: [...extra.work],
    voluntary: [...extra.voluntary],
    learning: [...extra.learning],
  };
  const empty = () => !pending.children.length && !pending.eligibility.length && !pending.work.length && !pending.voluntary.length && !pending.learning.length;
  let guard = 0;
  while (!empty() && guard < 30) {
    guard += 1;
    const page = addSheet(doc);
    let y = masthead(page, fonts, meta, fullName, "PERSONAL DATA SHEET  ·  CONTINUATION");
    const take = <T,>(rows: T[], height: number) => {
      const count = Math.max(0, Math.floor((y - 48) / height));
      return rows.splice(0, Math.min(rows.length, count));
    };
    if (pending.children.length && y > 80) {
      y = band(page, fonts, y, "CHILDREN  ·  CONTINUATION");
      y = headerRow(page, fonts, y, 14, [420, 156], ["FULL NAME", "DATE OF BIRTH"]);
      for (const child of take(pending.children, 14)) y = tableRow(page, fonts, y, 14, [420, 156], [child.name, child.dob]);
    }
    if (pending.eligibility.length && y > 100) {
      y = band(page, fonts, y, "IV. CIVIL SERVICE ELIGIBILITY  ·  CONTINUATION");
      y = headerRow(page, fonts, y, 18, ELIG, ["CAREER SERVICE / BOARD / BAR", "RATING", "DATE OF EXAM", "PLACE OF EXAM", "LICENSE NO.", "VALIDITY"]);
      for (const row of take(pending.eligibility, 16)) y = tableRow(page, fonts, y, 16, ELIG, row);
    }
    if (pending.work.length && y > 120) {
      y = band(page, fonts, y, "V. WORK EXPERIENCE  ·  CONTINUATION");
      y = headerRow(page, fonts, y, 24, WORK, ["FROM", "TO", "POSITION TITLE", "DEPARTMENT / AGENCY / OFFICE", "MONTHLY SALARY", "SALARY GRADE (00-0)", "STATUS OF APPOINTMENT", "GOV'T Y/N"]);
      for (const row of take(pending.work, 16)) y = tableRow(page, fonts, y, 16, WORK, workValues(row));
    }
    if (pending.voluntary.length && y > 100) {
      y = band(page, fonts, y, "VI. VOLUNTARY WORK  ·  CONTINUATION");
      y = headerRow(page, fonts, y, 18, VOL, ["NAME AND ADDRESS OF ORGANIZATION", "FROM", "TO", "HOURS", "POSITION / NATURE OF WORK"]);
      for (const row of take(pending.voluntary, 16)) y = tableRow(page, fonts, y, 16, VOL, row);
    }
    if (pending.learning.length && y > 100) {
      y = band(page, fonts, y, "VII. LEARNING AND DEVELOPMENT  ·  CONTINUATION");
      y = headerRow(page, fonts, y, 18, LEARN, ["TITLE OF PROGRAM", "FROM", "TO", "HOURS", "TYPE", "CONDUCTED / SPONSORED BY"]);
      for (const row of take(pending.learning, 16)) y = tableRow(page, fonts, y, 16, LEARN, row);
    }
  }
}

async function embedPhoto(doc: Awaited<ReturnType<typeof createDocument>>["doc"], dataUrl: string | null) {
  if (!dataUrl?.startsWith("data:image/") || !dataUrl.includes(",")) return null;
  try {
    const [head, body] = dataUrl.split(",");
    const bytes = Uint8Array.from(Buffer.from(body, "base64"));
    return head.includes("png") ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
  } catch {
    return null;
  }
}

export async function buildPdsPdf(model: PrintModel, meta: PrintMeta) {
  const { doc, fonts } = await createDocument(`CS Form No. 212 (Revised 2026) — ${model.fullName}`);
  const photo = await embedPhoto(doc, model.photoDataUrl);
  const children = pageOne(addSheet(doc), fonts, model, meta);
  const page2 = pageTwo(addSheet(doc), fonts, model, meta);
  const page3 = pageThree(addSheet(doc), fonts, model, meta);
  pageFour(addSheet(doc), fonts, model, meta, photo);
  continuation(doc, fonts, meta, model.fullName, {
    children,
    eligibility: page2.eligibility,
    work: page2.work,
    voluntary: page3.voluntary,
    learning: page3.learning,
  });
  stampFooters(doc, fonts);
  const bytes = await doc.save();
  return { bytes, pageCount: doc.getPageCount() };
}
