import ExcelJS from "exceljs";
import { toIso } from "@/lib/dates";
import { hasNothingFollows, isNothingFollows } from "@/lib/markers";
import { resolveAddress } from "@/lib/addresses";
import { canonicalSalary, elementaryDegree, elementaryStarted, emptyPds } from "@/lib/defaults";
import type { QuestionKey } from "@/lib/questions";
import type { EligibilityEntry, GovtService, LearningEntry, PdsData, VoluntaryEntry, WorkEntry, YesNoAnswer } from "@/lib/types";

const LABELS = new Set([
  "CITY/MUNICIPALITY",
  "PROVINCE",
  "HOUSE/BLOCK/LOT NO.",
  "STREET",
  "SUBDIVISION/VILLAGE",
  "BARANGAY",
  "ZIP CODE",
  "N/A",
  "NA",
]);

function plain(value: ExcelJS.CellValue): string {
  if (value == null) return "";
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return String(value);
  if (value instanceof Date) {
    const month = String(value.getMonth() + 1).padStart(2, "0");
    const day = String(value.getDate()).padStart(2, "0");
    return `${day}/${month}/${value.getFullYear()}`;
  }
  if (typeof value === "object") {
    if ("richText" in value && value.richText) return value.richText.map((part) => part.text).join("");
    if ("result" in value && value.result != null) return plain(value.result as ExcelJS.CellValue);
    if ("text" in value && value.text) return String(value.text);
  }
  return "";
}

function text(sheet: ExcelJS.Worksheet | undefined, address: string) {
  if (!sheet) return "";
  return plain(sheet.getCell(address).value).replace(/\s+/g, " ").trim();
}

function kept(value: string) {
  const clean = value.replace(/\s+/g, " ").trim();
  if (!clean || LABELS.has(clean.toUpperCase())) return "";
  return clean;
}

function addressText(sheet: ExcelJS.Worksheet | undefined, address: string) {
  const clean = text(sheet, address).replace(/\s+/g, " ").trim();
  if (!clean || LABELS.has(clean.toUpperCase())) return "N/A";
  return clean;
}

function readAddress(
  sheet: ExcelJS.Worksheet | undefined,
  cells: { house: string; street: string; subdivision: string; barangay: string; city: string; province: string; zip: string },
) {
  const raw = {
    house: addressText(sheet, cells.house),
    street: addressText(sheet, cells.street),
    subdivision: addressText(sheet, cells.subdivision),
    barangay: addressText(sheet, cells.barangay),
    city: addressText(sheet, cells.city),
    province: addressText(sheet, cells.province),
    zip: addressText(sheet, cells.zip),
  };
  const place = (value: string) => (value.toUpperCase() === "N/A" ? "" : value);
  const resolved = resolveAddress({ ...raw, barangay: place(raw.barangay), city: place(raw.city), province: place(raw.province) });
  return {
    ...raw,
    barangay: resolved.barangay.trim() ? resolved.barangay : raw.barangay,
    city: resolved.city.trim() ? resolved.city : raw.city,
    province: resolved.province.trim() ? resolved.province : raw.province,
  };
}

function isoDate(value: string) {
  const clean = kept(value);
  if (!clean) return "";
  if (clean.toUpperCase() === "PRESENT") return "PRESENT";
  const direct = toIso(clean);
  if (direct) return direct;
  if (/^\d{4}$/.test(clean)) return `${clean}-01-01`;
  if (/^\d{5}(?:\.0+)?$/.test(clean)) {
    const serial = Number(clean);
    if (serial >= 20000 && serial <= 80000) {
      const utc = new Date(Date.UTC(1899, 11, 30) + Math.round(serial) * 86400000);
      const month = String(utc.getUTCMonth() + 1).padStart(2, "0");
      const day = String(utc.getUTCDate()).padStart(2, "0");
      return `${utc.getUTCFullYear()}-${month}-${day}`;
    }
  }
  return "";
}

function checked(sheet: ExcelJS.Worksheet | undefined, address: string) {
  const value = plain(sheet?.getCell(address).value).toUpperCase();
  return value === "TRUE" || value === "1" || value === "X" || value === "YES" || value === "Y" || value === "✓";
}

function range(start: number, end: number) {
  return Array.from({ length: end - start + 1 }, (_, index) => start + index);
}

export async function readOfficialPds(bytes: Buffer): Promise<PdsData> {
  const book = new ExcelJS.Workbook();
  await book.xlsx.load(bytes as unknown as Parameters<typeof book.xlsx.load>[0]);
  const c1 = book.getWorksheet("C1");
  if (!c1) throw new Error("This workbook has no C1 sheet. Use the CS Form No. 212 (Revised 2026) file.");
  const c2 = book.getWorksheet("C2");
  const c3 = book.getWorksheet("C3");
  const c4 = book.getWorksheet("C4");
  const data = emptyPds();
  const personal = data.personal;

  personal.surname = kept(text(c1, "D10"));
  personal.firstName = kept(text(c1, "D11"));
  personal.nameExtension = kept(text(c1, "N11"));
  personal.middleName = kept(text(c1, "D12"));
  personal.dateOfBirth = isoDate(text(c1, "D13"));
  personal.placeOfBirth = kept(text(c1, "D15"));
  personal.sex = checked(c1, "D16") ? "MALE" : checked(c1, "E16") ? "FEMALE" : "";
  personal.civilStatus = checked(c1, "D17")
    ? "SINGLE"
    : checked(c1, "E17")
      ? "MARRIED"
      : checked(c1, "D18")
        ? "WIDOWED"
        : checked(c1, "E19")
          ? "SEPARATED"
          : checked(c1, "D20")
            ? "OTHER"
            : "";
  personal.civilStatusOther = kept(text(c1, "E20"));
  personal.height = kept(text(c1, "D22"));
  personal.weight = kept(text(c1, "D24"));
  personal.bloodType = kept(text(c1, "D25"));
  personal.gsis = kept(text(c1, "D27"));
  personal.pagibig = kept(text(c1, "D29"));
  personal.philhealth = kept(text(c1, "D31"));
  personal.philsys = kept(text(c1, "D32"));
  personal.tin = kept(text(c1, "D33"));
  personal.agencyEmployeeNo = kept(text(c1, "D34"));
  personal.citizenship = checked(c1, "K13") ? "DUAL" : checked(c1, "J13") ? "FILIPINO" : "";
  personal.dualBy = checked(c1, "L14") ? "BIRTH" : checked(c1, "M14") ? "NATURALIZATION" : "";
  if (personal.citizenship === "DUAL") {
    const index = Number(text(c1, "J16"));
    personal.dualCountry = index > 0 ? kept(text(c1, `Q${11 + index}`)) : "";
  }
  personal.residential = readAddress(c1, {
    house: "I17",
    street: "L17",
    subdivision: "I19",
    barangay: "L19",
    city: "I22",
    province: "L22",
    zip: "I24",
  });
  personal.permanent = readAddress(c1, {
    house: "I25",
    street: "L25",
    subdivision: "I27",
    barangay: "L27",
    city: "I29",
    province: "L29",
    zip: "I31",
  });
  personal.sameAddress = JSON.stringify(personal.residential) === JSON.stringify(personal.permanent);
  personal.telephone = kept(text(c1, "I32"));
  personal.mobile = kept(text(c1, "I33"));
  personal.email = kept(text(c1, "I34")).toLowerCase();

  data.family.spouseSurname = kept(text(c1, "D36"));
  data.family.spouseFirstName = kept(text(c1, "D37"));
  data.family.spouseExtension = kept(text(c1, "H37"));
  data.family.spouseMiddleName = kept(text(c1, "D38"));
  data.family.spouseOccupation = kept(text(c1, "D39"));
  data.family.spouseEmployer = kept(text(c1, "D40"));
  data.family.spouseBusinessAddress = kept(text(c1, "D41"));
  data.family.spouseTelephone = kept(text(c1, "D42"));
  data.family.spouseNa = [data.family.spouseSurname, data.family.spouseFirstName].every((value) => !value || value.toUpperCase() === "N/A");
  const c7 = book.getWorksheet("C7_Family Background cont. ");
  const moreSpouses = range(4, 23)
    .map((row) => ({
      surname: kept(text(c7, `A${row}`)),
      middleName: kept(text(c7, `B${row}`)),
      firstName: kept(text(c7, `C${row}`)),
      extension: kept(text(c7, `D${row}`)),
      occupation: kept(text(c7, `E${row}`)),
      employer: kept(text(c7, `F${row}`)),
      businessAddress: kept(text(c7, `G${row}`)),
      telephone: kept(text(c7, `H${row}`)),
    }))
    .filter((spouse) => (spouse.surname || spouse.firstName || spouse.middleName) && !isNothingFollows(spouse.surname) && !isNothingFollows(spouse.firstName) && !isNothingFollows(spouse.middleName));
  data.family.spouses = [
    {
      surname: data.family.spouseSurname,
      firstName: data.family.spouseFirstName,
      middleName: data.family.spouseMiddleName,
      extension: data.family.spouseExtension,
      occupation: data.family.spouseOccupation,
      employer: data.family.spouseEmployer,
      businessAddress: data.family.spouseBusinessAddress,
      telephone: data.family.spouseTelephone,
    },
    ...moreSpouses,
  ];
  data.family.fatherSurname = kept(text(c1, "D44"));
  data.family.fatherFirstName = kept(text(c1, "D45"));
  data.family.fatherExtension = kept(text(c1, "H45"));
  data.family.fatherMiddleName = kept(text(c1, "D46"));
  data.family.motherSurname = kept(text(c1, "D48"));
  data.family.motherFirstName = kept(text(c1, "D49"));
  data.family.motherMiddleName = kept(text(c1, "D50"));

  const children = [
    ...readChildren(c1, [37, 38, 39, 40, 41, 43, 44, 45, 46], "I", "M"),
    ...readChildren(c7, range(4, 23), "I", "L"),
  ];
  data.family.children = children.length ? children : [{ name: "", dateOfBirth: "" }];
  data.family.childrenNa = children.length === 1 && children[0].name.toUpperCase() === "N/A";

  const levels = ["elementary", "secondary", "vocational", "college", "graduate"] as const;
  levels.forEach((level, index) => {
    const row = 55 + index;
    const entry = {
      school: kept(text(c1, `D${row}`)),
      degree: kept(text(c1, `G${row}`)),
      from: isoDate(text(c1, `J${row}`)),
      to: isoDate(text(c1, `K${row}`)),
      units: kept(text(c1, `L${row}`)),
      yearGraduated: kept(text(c1, `M${row}`)).replace(/\.0$/, ""),
      honors: kept(text(c1, `N${row}`)),
    };
    if (level === "elementary") entry.degree = elementaryDegree(entry.degree, elementaryStarted(entry));
    data.education[level] = entry;
  });
  const c8 = book.getWorksheet("C8_Educ. Background cont.");
  data.education.additional = range(6, 42)
    .map((row) => ({
      level: kept(text(c8, `A${row}`)),
      school: kept(text(c8, `D${row}`)),
      degree: kept(text(c8, `G${row}`)),
      from: isoDate(text(c8, `J${row}`)),
      to: isoDate(text(c8, `K${row}`)),
      units: kept(text(c8, `L${row}`)),
      yearGraduated: kept(text(c8, `M${row}`)).replace(/\.0$/, ""),
      honors: kept(text(c8, `N${row}`)),
    }))
    .filter((row) => (row.level || row.school || row.degree) && !isNothingFollows(row.level) && !isNothingFollows(row.school) && !isNothingFollows(row.degree));

  const eligibility = [
    ...readEligibility(c2, range(5, 11), "L", "M"),
    ...readEligibility(book.getWorksheet("C9_Elig cont."), range(5, 28), "J", "K"),
  ];
  data.eligibility = eligibility.length ? eligibility : [emptyEligibilityRow()];
  data.eligibilityNa = eligibility.length === 1 && eligibility[0].title.toUpperCase() === "N/A";

  const work = [
    ...readWork(c2, range(18, 41)),
    ...readWork(book.getWorksheet("C6_Work Exp cont."), range(7, 39)),
  ];
  data.workExperience = work.length ? work : [emptyWorkRow()];
  data.workNa = work.length === 1 && work[0].position.toUpperCase() === "N/A";

  const learning = [
    ...readLearning(c3, range(5, 21)),
    ...readLearning(book.getWorksheet("C5_L&D cont."), range(6, 49)),
  ];
  data.learningDevelopment = learning.length ? learning : [emptyLearningRow()];
  data.learningNa = learning.length === 1 && learning[0].title.toUpperCase() === "N/A";

  const voluntary = [
    ...readVoluntary(c3, range(27, 35)),
    ...readVoluntary(book.getWorksheet("C10_Vol. Work cont."), range(6, 34)),
  ];
  data.voluntaryWork = voluntary.length ? voluntary : [emptyVoluntaryRow()];
  data.voluntaryNa = voluntary.length === 1 && voluntary[0].org.toUpperCase() === "N/A";

  const c11 = book.getWorksheet("C11_Other Info cont.");
  const otherRows = [...range(39, 45).map((row) => readOther(c3, row)), ...range(4, 34).map((row) => readOther(c11, row))].filter(
    (row) => row.skill || row.distinction || row.membership,
  );
  const infoColumn = (values: string[]) => {
    const kept = values
      .map((value) => value.trim())
      .filter((value) => value && value.toUpperCase() !== "N/A" && value.toUpperCase() !== "NA" && !isNothingFollows(value));
    return kept.length ? kept.join("\n") : "N/A";
  };
  data.other.skills = infoColumn(otherRows.map((row) => row.skill));
  data.other.distinctions = infoColumn(otherRows.map((row) => row.distinction));
  data.other.memberships = infoColumn(otherRows.map((row) => row.membership));

  const questions: Array<[QuestionKey, string, string, string]> = [
    ["q34a", "H3", "J3", "I6"],
    ["q34b", "H8", "J8", "I11"],
    ["q35a", "H13", "J13", "I15"],
    ["q35b", "H18", "J18", "L19"],
    ["q36", "H23", "J23", "I25"],
    ["q37", "H27", "J27", "I29"],
    ["q38a", "H31", "J31", "L32"],
    ["q38b", "H34", "J34", "L35"],
    ["q39", "H37", "J37", "I39"],
    ["q40a", "H43", "J43", "I44"],
    ["q40b", "H45", "J45", "I46"],
    ["q40c", "H47", "J47", "I48"],
  ];
  for (const [key, yes, no, details] of questions) {
    const answer: YesNoAnswer = checked(c4, yes) ? "YES" : checked(c4, no) ? "NO" : "";
    data.other[key] = {
      answer,
      details: answer === "YES" ? kept(text(c4, details)) : "",
      dateFiled: key === "q35b" && answer === "YES" ? kept(text(c4, "L20")) : "",
      caseStatus: key === "q35b" && answer === "YES" ? kept(text(c4, "L21")) : "",
    };
  }

  data.other.references = [52, 53, 54].map((row) => ({
    name: kept(text(c4, `A${row}`)),
    address: kept(text(c4, `G${row}`)),
    telephone: kept(text(c4, `H${row}`)),
  })) as PdsData["other"]["references"];
  data.other.govtId = kept(text(c4, "D61"));
  data.other.govtIdNo = kept(text(c4, "D62"));
  data.other.govtIdIssuance = kept(text(c4, "D64"));
  data.dateAccomplished = isoDate(text(c1, "L61")) || isoDate(text(c4, "G64"));
  data.other.certified = true;
  data.other.abbreviationsAcknowledged = true;
  return data;
}

function readChildren(sheet: ExcelJS.Worksheet | undefined, rows: number[], nameColumn: string, dobColumn: string) {
  return rows
    .map((row) => ({ name: kept(text(sheet, `${nameColumn}${row}`)), dateOfBirth: isoDate(text(sheet, `${dobColumn}${row}`)) }))
    .filter((child) => child.name || child.dateOfBirth);
}

function readEligibility(sheet: ExcelJS.Worksheet | undefined, rows: number[], licenseColumn: string, validityColumn: string): EligibilityEntry[] {
  return rows
    .map((row) => ({
      title: kept(text(sheet, `A${row}`)),
      rating: kept(text(sheet, `F${row}`)),
      examDate: isoDate(text(sheet, `G${row}`)),
      place: kept(text(sheet, `I${row}`)),
      licenseNo: kept(text(sheet, `${licenseColumn}${row}`)),
      validity: isoDate(text(sheet, `${validityColumn}${row}`)),
    }))
    .filter((row) => (row.title || row.examDate || row.licenseNo) && !hasNothingFollows([row.title, row.place, row.licenseNo]));
}

function workLayout(sheet: ExcelJS.Worksheet | undefined) {
  const current = { salary: "J", grade: "K", status: "L", govt: "M" };
  if (!sheet) return current;
  for (let row = 1; row <= 20; row += 1) {
    const left = text(sheet, `J${row}`).toUpperCase();
    const right = text(sheet, `K${row}`).toUpperCase();
    if (left.includes("MONTHLY") && left.includes("SALARY")) return current;
    if (left.includes("STATUS OF APPOINTMENT") || (left.includes("STATUS") && right.includes("SERVICE"))) {
      return { salary: "", grade: "", status: "J", govt: "K" };
    }
  }
  return current;
}

function govtService(value: string): GovtService {
  const clean = value.toUpperCase();
  if (clean === "Y" || clean === "YES") return "Y";
  if (clean === "N" || clean === "NO") return "N";
  return "";
}

function readWork(sheet: ExcelJS.Worksheet | undefined, rows: number[]): WorkEntry[] {
  const columns = workLayout(sheet);
  return rows
    .map((row) => ({
      from: isoDate(text(sheet, `A${row}`)),
      to: isoDate(text(sheet, `C${row}`)),
      position: kept(text(sheet, `D${row}`)),
      office: kept(text(sheet, `G${row}`)),
      monthlySalary: columns.salary ? canonicalSalary(kept(text(sheet, `${columns.salary}${row}`))) : "",
      salaryGrade: columns.grade ? kept(text(sheet, `${columns.grade}${row}`)) : "",
      appointmentStatus: kept(text(sheet, `${columns.status}${row}`)),
      govtService: govtService(kept(text(sheet, `${columns.govt}${row}`))),
      supervisor: "",
      duties: "",
    }))
    .filter((row) => (row.position || row.office || row.from) && !hasNothingFollows([row.position, row.office, row.monthlySalary, row.salaryGrade, row.appointmentStatus]));
}

function readLearning(sheet: ExcelJS.Worksheet | undefined, rows: number[]): LearningEntry[] {
  return rows
    .map((row) => ({
      title: kept(text(sheet, `A${row}`)),
      from: isoDate(text(sheet, `E${row}`)),
      to: isoDate(text(sheet, `F${row}`)),
      hours: kept(text(sheet, `G${row}`)),
      type: kept(text(sheet, `H${row}`)),
      conductor: kept(text(sheet, `I${row}`)),
    }))
    .filter((row) => (row.title || row.conductor || row.from) && !hasNothingFollows([row.title, row.type, row.conductor]));
}

function readVoluntary(sheet: ExcelJS.Worksheet | undefined, rows: number[]): VoluntaryEntry[] {
  return rows
    .map((row) => ({
      org: kept(text(sheet, `A${row}`)),
      from: isoDate(text(sheet, `E${row}`)),
      to: isoDate(text(sheet, `F${row}`)),
      hours: kept(text(sheet, `G${row}`)),
      position: kept(text(sheet, `H${row}`)),
    }))
    .filter((row) => (row.org || row.position || row.from) && !hasNothingFollows([row.org, row.position]));
}

function readOther(sheet: ExcelJS.Worksheet | undefined, row: number) {
  return {
    skill: kept(text(sheet, `A${row}`)),
    distinction: kept(text(sheet, `C${row}`)),
    membership: kept(text(sheet, `I${row}`)),
  };
}

function emptyEligibilityRow(): EligibilityEntry {
  return { title: "", rating: "", examDate: "", place: "", licenseNo: "", validity: "" };
}
function emptyWorkRow(): WorkEntry {
  return { from: "", to: "", position: "", office: "", monthlySalary: "", salaryGrade: "", appointmentStatus: "", govtService: "", supervisor: "", duties: "" };
}
function emptyLearningRow(): LearningEntry {
  return { title: "", from: "", to: "", hours: "", type: "", conductor: "" };
}
function emptyVoluntaryRow(): VoluntaryEntry {
  return { org: "", from: "", to: "", hours: "", position: "" };
}
