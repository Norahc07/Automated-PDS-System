import { manilaDateISO } from "@/lib/dates";
import type {
  Address,
  ChildEntry,
  EducationEntry,
  EducationLevel,
  EligibilityEntry,
  LearningEntry,
  PdsData,
  ReferenceEntry,
  SpouseEntry,
  VoluntaryEntry,
  WorkEntry,
  YesNo,
} from "@/lib/types";

export const NA = "N/A";

export function emptyAddress(): Address {
  return { house: "", street: "", subdivision: "", barangay: "", city: "", province: "", zip: "" };
}

export function emptyYesNo(): YesNo {
  return { answer: "", details: "", dateFiled: "", caseStatus: "" };
}

export function emptyEducation(): EducationLevel {
  return { school: "", degree: "", from: "", to: "", units: "", yearGraduated: "", honors: "" };
}

const PRIMARY_EDUCATION = new Set([
  "ELEMENTARY",
  "ELEMENTARY EDUCATION",
  "ELEMENTARY SCHOOL",
  "ELEM",
  "PRIMARY",
  "PRIMARY EDUC",
  "PRIMARY EDUCATION",
  "GRADE SCHOOL",
  "GRADE SCHOOL EDUCATION",
]);

export function elementaryStarted(row: { school: string; from: string; to: string; units: string; yearGraduated: string; honors: string }) {
  return [row.school, row.from, row.to, row.units, row.yearGraduated, row.honors].some((item) => {
    const text = item.trim().toUpperCase();
    return Boolean(text) && text !== "N/A" && text !== "NA";
  });
}

export function elementaryDegree(value: string, started = false) {
  const clean = value.replace(/\s+/g, " ").trim();
  const key = clean.toUpperCase().replace(/\./g, "").replace(/\s+/g, " ").trim();
  if (key === "N/A" || key === "NA") return "N/A";
  if (!key) return started ? "PRIMARY EDUCATION" : "";
  return PRIMARY_EDUCATION.has(key) ? "PRIMARY EDUCATION" : clean;
}

export function emptyEducationEntry(): EducationEntry {
  return { level: "", ...emptyEducation() };
}

export function emptyChild(): ChildEntry {
  return { name: "", dateOfBirth: "" };
}

export function emptySpouse(): SpouseEntry {
  return { surname: "", firstName: "", middleName: "", extension: "", occupation: "", employer: "", businessAddress: "", telephone: "" };
}

export function syncPrimarySpouse(family: PdsData["family"]) {
  const spouse = family.spouses[0] || emptySpouse();
  family.spouseSurname = spouse.surname;
  family.spouseFirstName = spouse.firstName;
  family.spouseMiddleName = spouse.middleName;
  family.spouseExtension = spouse.extension;
  family.spouseOccupation = spouse.occupation;
  family.spouseEmployer = spouse.employer;
  family.spouseBusinessAddress = spouse.businessAddress;
  family.spouseTelephone = spouse.telephone;
}

export function emptyEligibility(): EligibilityEntry {
  return { title: "", rating: "", examDate: "", place: "", licenseNo: "", validity: "" };
}

export function emptyWork(seed?: Partial<WorkEntry>): WorkEntry {
  return {
    from: "",
    to: "",
    position: "",
    office: "",
    monthlySalary: "",
    salaryGrade: "",
    appointmentStatus: "",
    govtService: "",
    supervisor: "",
    duties: "",
    ...seed,
  };
}

export function emptyVoluntary(): VoluntaryEntry {
  return { org: "", from: "", to: "", hours: "", position: "" };
}

export function emptyLearning(): LearningEntry {
  return { title: "", from: "", to: "", hours: "", type: "", conductor: "" };
}

export function emptyReference(): ReferenceEntry {
  return { name: "", address: "", telephone: "" };
}

export function emptyPds(): PdsData {
  return {
    personal: {
      surname: "",
      firstName: "",
      middleName: "",
      nameExtension: "",
      dateOfBirth: "",
      placeOfBirth: "",
      sex: "",
      civilStatus: "",
      civilStatusOther: "",
      height: "",
      weight: "",
      bloodType: "",
      gsis: "",
      pagibig: "",
      philhealth: "",
      philsys: "",
      sss: "",
      tin: "",
      agencyEmployeeNo: "",
      citizenship: "",
      dualBy: "",
      dualCountry: "",
      residential: emptyAddress(),
      permanent: emptyAddress(),
      sameAddress: false,
      telephone: "",
      mobile: "",
      email: "",
    },
    family: {
      spouseNa: false,
      spouses: [emptySpouse()],
      spouseSurname: "",
      spouseFirstName: "",
      spouseMiddleName: "",
      spouseExtension: "",
      spouseOccupation: "",
      spouseEmployer: "",
      spouseBusinessAddress: "",
      spouseTelephone: "",
      childrenNa: false,
      children: [emptyChild()],
      fatherSurname: "",
      fatherFirstName: "",
      fatherMiddleName: "",
      fatherExtension: "",
      motherSurname: "",
      motherFirstName: "",
      motherMiddleName: "",
    },
    education: {
      elementary: emptyEducation(),
      secondary: emptyEducation(),
      vocational: emptyEducation(),
      college: emptyEducation(),
      graduate: emptyEducation(),
      additional: [],
    },
    eligibilityNa: false,
    eligibility: [emptyEligibility()],
    workNa: false,
    workExperience: [emptyWork()],
    voluntaryNa: false,
    voluntaryWork: [emptyVoluntary()],
    learningNa: false,
    learningDevelopment: [emptyLearning()],
    other: {
      skills: "",
      distinctions: "",
      memberships: "",
      q34a: emptyYesNo(),
      q34b: emptyYesNo(),
      q35a: emptyYesNo(),
      q35b: emptyYesNo(),
      q36: emptyYesNo(),
      q37: emptyYesNo(),
      q38a: emptyYesNo(),
      q38b: emptyYesNo(),
      q39: emptyYesNo(),
      q40a: emptyYesNo(),
      q40b: emptyYesNo(),
      q40c: emptyYesNo(),
      references: [emptyReference(), emptyReference(), emptyReference()],
      govtId: "",
      govtIdNo: "",
      govtIdIssuance: "",
      photoDataUrl: null,
      certified: false,
      abbreviationsAcknowledged: false,
    },
    dateAccomplished: manilaDateISO(),
  };
}

export function setSpouseNa(data: PdsData, on: boolean) {
  const family = data.family;
  family.spouseNa = on;
  family.spouses = [on ? { surname: NA, firstName: NA, middleName: NA, extension: NA, occupation: NA, employer: NA, businessAddress: NA, telephone: NA } : emptySpouse()];
  syncPrimarySpouse(family);
}

export function setChildrenNa(data: PdsData, on: boolean) {
  data.family.childrenNa = on;
  data.family.children = on ? [{ name: NA, dateOfBirth: NA }] : [emptyChild()];
}

export function setEligibilityNa(data: PdsData, on: boolean) {
  data.eligibilityNa = on;
  data.eligibility = on
    ? [{ title: NA, rating: NA, examDate: NA, place: NA, licenseNo: NA, validity: NA }]
    : [emptyEligibility()];
}

export function setWorkNa(data: PdsData, on: boolean) {
  data.workNa = on;
  data.workExperience = on
    ? [emptyWork({ from: NA, to: NA, position: NA, office: NA, monthlySalary: NA, salaryGrade: NA, appointmentStatus: NA, govtService: "", supervisor: NA, duties: NA })]
    : [emptyWork()];
}

export function setVoluntaryNa(data: PdsData, on: boolean) {
  data.voluntaryNa = on;
  data.voluntaryWork = on ? [{ org: NA, from: NA, to: NA, hours: NA, position: NA }] : [emptyVoluntary()];
}

export function setLearningNa(data: PdsData, on: boolean) {
  data.learningNa = on;
  data.learningDevelopment = on
    ? [{ title: NA, from: NA, to: NA, hours: NA, type: NA, conductor: NA }]
    : [emptyLearning()];
}

export function addCurrentPosition(data: PdsData) {
  const present = data.workExperience.find((row) => row.to.trim().toUpperCase() === "PRESENT");
  if (present) present.to = "";
  data.workNa = false;
  data.workExperience.unshift(emptyWork({ to: "PRESENT" }));
}

export function canonicalGrade(value: string) {
  const compact = value.trim().toUpperCase().replace(/\s+/g, "");
  if (!compact) return "";
  if (compact === "NA" || compact === "N/A") return NA;
  const match = compact.match(/^(\d{1,2})-(\d)$/);
  if (!match) return compact;
  return `${match[1].padStart(2, "0")}-${match[2]}`;
}

export function canonicalSalary(value: string) {
  const compact = value.replace(/[₱,\s]/g, "").replace(/^php/i, "").trim();
  if (!compact) return "";
  if (compact.toUpperCase() === "NA" || compact.toUpperCase() === "N/A") return NA;
  if (!/^\d+(\.\d{1,2})?$/.test(compact)) return value.trim();
  const amount = Number(compact);
  return `₱${amount.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function normName(value: string) {
  return value.trim().replace(/\s+/g, " ").toLocaleUpperCase("en-PH");
}
