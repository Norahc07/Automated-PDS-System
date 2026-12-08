import { formatPH, sortKey } from "@/lib/dates";
import { isNothingFollows } from "@/lib/markers";
import { canonicalGrade, canonicalSalary } from "@/lib/defaults";
import { QUESTION_FIELDS } from "@/lib/questions";
import type { Address, PdsData } from "@/lib/types";

export interface PrintMeta {
  ticketNumber: string;
  referenceCode: string;
  version: number;
}

export interface PrintWork {
  from: string;
  to: string;
  position: string;
  office: string;
  monthlySalary: string;
  salaryGrade: string;
  appointmentStatus: string;
  govtService: string;
  supervisor: string;
  duties: string;
}

export interface PrintModel {
  fullName: string;
  photoDataUrl: string | null;
  dateAccomplished: string;
  personal: {
    surname: string;
    firstName: string;
    middleName: string;
    nameExtension: string;
    dateOfBirth: string;
    placeOfBirth: string;
    sex: "" | "MALE" | "FEMALE";
    civilStatus: string;
    civilStatusOther: string;
    height: string;
    weight: string;
    bloodType: string;
    gsis: string;
    pagibig: string;
    philhealth: string;
    philsys: string;
    sss: string;
    tin: string;
    agencyEmployeeNo: string;
    citizenship: "" | "FILIPINO" | "DUAL";
    dualBy: "" | "BIRTH" | "NATURALIZATION";
    dualCountry: string;
    residential: Address;
    permanent: Address;
    telephone: string;
    mobile: string;
    email: string;
  };
  spouse: string[];
  spouseWork: string[];
  additionalSpouses: string[][];
  children: { name: string; dob: string }[];
  father: string[];
  mother: string[];
  education: string[][];
  additionalEducation: string[][];
  eligibility: string[][];
  work: PrintWork[];
  voluntary: string[][];
  learning: string[][];
  skills: string;
  distinctions: string;
  memberships: string;
  questions: { code: string; text: string; answer: "" | "YES" | "NO"; details: string; dateFiled: string; caseStatus: string }[];
  references: string[][];
  govtId: string;
  govtIdNo: string;
  govtIdIssuance: string;
}

function caps(value: string) {
  const text = value.trim();
  if (!text) return "N/A";
  return text.toLocaleUpperCase("en-PH");
}

function money(value: string) {
  const formatted = canonicalSalary(value);
  if (!formatted) return "N/A";
  if (formatted === "N/A" || formatted.startsWith("₱")) return formatted;
  return caps(value);
}

function substance(values: string[]) {
  return values.some((value) => {
    const text = value.trim().toUpperCase();
    return text !== "" && text !== "N/A";
  });
}

function byRecent<T extends { from: string; to: string }>(rows: T[]) {
  return [...rows].sort((a, b) => sortKey(b.from, b.to).localeCompare(sortKey(a.from, a.to)));
}

function address(source: Address): Address {
  return {
    house: caps(source.house),
    street: caps(source.street),
    subdivision: caps(source.subdivision),
    barangay: caps(source.barangay),
    city: caps(source.city),
    province: caps(source.province),
    zip: caps(source.zip),
  };
}

export function buildPrintModel(data: PdsData): PrintModel {
  const personal = data.personal;
  const permanent = personal.sameAddress ? personal.residential : personal.permanent;
  const surname = caps(personal.surname);
  const firstName = caps(personal.firstName);
  const middleName = caps(personal.middleName);
  const nameExtension = caps(personal.nameExtension);
  const mid = middleName !== "N/A" ? ` ${middleName}` : "";
  const ext = nameExtension !== "N/A" ? ` ${nameExtension}` : "";
  const children = data.family.childrenNa
    ? [{ name: "N/A", dob: "N/A" }]
    : data.family.children
        .filter((child) => substance([child.name, child.dateOfBirth]))
        .map((child) => ({ name: caps(child.name), dob: formatPH(child.dateOfBirth) }));
  if (!children.length) children.push({ name: "N/A", dob: "N/A" });

  const eligibility = data.eligibilityNa
    ? []
    : data.eligibility
        .filter((row) => substance([row.title, row.rating, row.examDate, row.place, row.licenseNo, row.validity]) && !isNothingFollows(row.title))
        .map((row) => [caps(row.title), caps(row.rating), formatPH(row.examDate), caps(row.place), caps(row.licenseNo), formatPH(row.validity)]);
  if (!eligibility.length) eligibility.push(["N/A", "N/A", "N/A", "N/A", "N/A", "N/A"]);

  const workSource = data.workNa
    ? []
    : byRecent(data.workExperience.filter((row) => substance([row.position, row.office, row.from, row.duties, row.monthlySalary]) && !isNothingFollows(row.position) && !isNothingFollows(row.office) && !isNothingFollows(row.appointmentStatus)));
  const work: PrintWork[] = (workSource.length ? workSource : [null]).map((row) => ({
    from: row ? formatPH(row.from) : "N/A",
    to: row ? (row.to.trim().toUpperCase() === "PRESENT" ? "PRESENT" : formatPH(row.to)) : "N/A",
    position: row ? caps(row.position) : "N/A",
    office: row ? caps(row.office) : "N/A",
    monthlySalary: row ? money(row.monthlySalary) : "N/A",
    salaryGrade: row ? canonicalGrade(row.salaryGrade) || "N/A" : "N/A",
    appointmentStatus: row ? caps(row.appointmentStatus) : "N/A",
    govtService: row ? (row.govtService || "N/A") : "N/A",
    supervisor: row ? caps(row.supervisor) : "N/A",
    duties: row ? caps(row.duties) : "N/A",
  }));

  const voluntary = data.voluntaryNa
    ? []
    : byRecent(data.voluntaryWork.filter((row) => substance([row.org, row.position, row.from]) && !isNothingFollows(row.org) && !isNothingFollows(row.position))).map((row) => [
        caps(row.org),
        formatPH(row.from),
        row.to.trim().toUpperCase() === "PRESENT" ? "PRESENT" : formatPH(row.to),
        caps(row.hours),
        caps(row.position),
      ]);
  if (!voluntary.length) voluntary.push(["N/A", "N/A", "N/A", "N/A", "N/A"]);

  const learning = data.learningNa
    ? []
    : byRecent(data.learningDevelopment.filter((row) => substance([row.title, row.conductor, row.from]) && !isNothingFollows(row.title) && !isNothingFollows(row.conductor))).map((row) => [
        caps(row.title),
        formatPH(row.from),
        row.to.trim().toUpperCase() === "PRESENT" ? "PRESENT" : formatPH(row.to),
        caps(row.hours),
        caps(row.type),
        caps(row.conductor),
      ]);
  if (!learning.length) learning.push(["N/A", "N/A", "N/A", "N/A", "N/A", "N/A"]);

  const levels = [
    ["ELEMENTARY", data.education.elementary],
    ["SECONDARY", data.education.secondary],
    ["VOCATIONAL / TRADE", data.education.vocational],
    ["COLLEGE", data.education.college],
    ["GRADUATE STUDIES", data.education.graduate],
  ] as const;

  return {
    fullName: `${surname}, ${firstName}${mid}${ext}`,
    photoDataUrl: data.other.photoDataUrl,
    dateAccomplished: formatPH(data.dateAccomplished),
    personal: {
      surname,
      firstName,
      middleName,
      nameExtension,
      dateOfBirth: formatPH(personal.dateOfBirth),
      placeOfBirth: caps(personal.placeOfBirth),
      sex: personal.sex,
      civilStatus: personal.civilStatus,
      civilStatusOther: caps(personal.civilStatusOther),
      height: caps(personal.height),
      weight: caps(personal.weight),
      bloodType: caps(personal.bloodType),
      gsis: caps(personal.gsis),
      pagibig: caps(personal.pagibig),
      philhealth: caps(personal.philhealth),
      philsys: caps(personal.philsys),
      sss: caps(personal.sss),
      tin: caps(personal.tin),
      agencyEmployeeNo: caps(personal.agencyEmployeeNo),
      citizenship: personal.citizenship,
      dualBy: personal.dualBy,
      dualCountry: caps(personal.dualCountry),
      residential: address(personal.residential),
      permanent: address(permanent),
      telephone: caps(personal.telephone),
      mobile: caps(personal.mobile),
      email: personal.email.trim().toLowerCase() || "N/A",
    },
    spouse: [
      caps(data.family.spouseSurname),
      caps(data.family.spouseFirstName),
      caps(data.family.spouseMiddleName),
      caps(data.family.spouseExtension),
    ],
    spouseWork: [
      caps(data.family.spouseOccupation),
      caps(data.family.spouseEmployer),
      caps(data.family.spouseBusinessAddress),
      caps(data.family.spouseTelephone),
    ],
    children,
    additionalSpouses: data.family.spouseNa
      ? []
      : (data.family.spouses || []).slice(1).filter((spouse) => [spouse.surname, spouse.firstName, spouse.middleName, spouse.extension, spouse.occupation, spouse.employer, spouse.businessAddress, spouse.telephone].some((value) => {
          const text = value.trim().toUpperCase();
          return text !== "" && text !== "N/A" && text !== "NA";
        })).map((spouse) => [
          caps(spouse.surname),
          caps(spouse.middleName),
          caps(spouse.firstName),
          caps(spouse.extension),
          caps(spouse.occupation),
          caps(spouse.employer),
          caps(spouse.businessAddress),
          caps(spouse.telephone),
        ]),
    father: [
      caps(data.family.fatherSurname),
      caps(data.family.fatherFirstName),
      caps(data.family.fatherMiddleName),
      caps(data.family.fatherExtension),
    ],
    mother: [caps(data.family.motherSurname), caps(data.family.motherFirstName), caps(data.family.motherMiddleName)],
    education: levels.map(([level, row]) => [
      level,
      caps(row.school),
      caps(row.degree),
      formatPH(row.from),
      formatPH(row.to),
      caps(row.units),
      caps(row.yearGraduated),
      caps(row.honors),
    ]),
    eligibility,
    additionalEducation: (data.education.additional || []).filter((row) => [row.level, row.school, row.degree, row.from, row.to, row.units, row.yearGraduated, row.honors].some((value) => {
      const text = value.trim().toUpperCase();
      return text !== "" && text !== "N/A" && text !== "NA";
    })).map((row) => [
      caps(row.level),
      caps(row.school),
      caps(row.degree),
      formatPH(row.from),
      formatPH(row.to),
      caps(row.units),
      caps(row.yearGraduated),
      caps(row.honors),
    ]),
    work,
    voluntary,
    learning,
    skills: caps(data.other.skills),
    distinctions: caps(data.other.distinctions),
    memberships: caps(data.other.memberships),
    questions: QUESTION_FIELDS.map((question) => ({
      code: question.code,
      text: question.text,
      answer: data.other[question.key].answer,
      details: data.other[question.key].answer === "YES" ? caps(data.other[question.key].details) : "",
      dateFiled: data.other[question.key].answer === "YES" ? caps(data.other[question.key].dateFiled || "") : "",
      caseStatus: data.other[question.key].answer === "YES" ? caps(data.other[question.key].caseStatus || "") : "",
    })),
    references: data.other.references.map((row) => [caps(row.name), caps(row.address), caps(row.telephone)]),
    govtId: caps(data.other.govtId),
    govtIdNo: caps(data.other.govtIdNo),
    govtIdIssuance: caps(data.other.govtIdIssuance),
  };
}
