import { z } from "zod";
import { ageFromIso, toIso } from "@/lib/dates";
import { canonicalGrade, canonicalSalary } from "@/lib/defaults";
import { QUESTION_FIELDS } from "@/lib/questions";
import { C1_CHILD_CAPACITY, C2_ELIGIBILITY_CAPACITY, C2_WORK_CAPACITY, C3_LEARNING_CAPACITY, C3_VOLUNTARY_CAPACITY, printableEligibility, printableLearning, printableVoluntary, printableWork } from "@/lib/sheets";
import type { EducationLevel, EligibilityEntry, FieldWarning, LearningEntry, PdsData, VoluntaryEntry, WorkEntry } from "@/lib/types";
import { abbrevIssue } from "@/lib/warnings";

const readyShape = z.object({
  personal: z.any(),
  family: z.any(),
  education: z.any(),
  eligibilityNa: z.boolean(),
  eligibility: z.array(z.any()),
  workNa: z.boolean(),
  workExperience: z.array(z.any()),
  voluntaryNa: z.boolean(),
  voluntaryWork: z.array(z.any()),
  learningNa: z.boolean(),
  learningDevelopment: z.array(z.any()),
  other: z.any(),
  dateAccomplished: z.string(),
});

function substance(values: string[]) {
  return values.some((value) => {
    const text = value.trim().toUpperCase();
    return text !== "" && text !== "N/A";
  });
}

function push(ctx: z.RefinementCtx, message: string) {
  ctx.addIssue({ code: z.ZodIssueCode.custom, message });
}

function educationIssues(level: EducationLevel, label: string, ctx: z.RefinementCtx) {
  const values = [level.school, level.degree, level.from, level.to, level.units, level.yearGraduated, level.honors];
  if (!substance(values)) return;
  if (!level.school.trim()) push(ctx, `${label}: enter the full school name, or type N/A.`);
}

function eligibilityStarted(row: EligibilityEntry) {
  return substance([row.title, row.rating, row.examDate, row.place, row.licenseNo, row.validity]);
}

function workStarted(row: WorkEntry) {
  return substance([
    row.from,
    row.to,
    row.position,
    row.office,
    row.monthlySalary,
    row.salaryGrade,
    row.appointmentStatus,
  ]) || row.govtService !== "";
}

function voluntaryStarted(row: VoluntaryEntry) {
  return substance([row.org, row.from, row.to, row.hours, row.position]);
}

function learningStarted(row: LearningEntry) {
  return substance([row.title, row.from, row.to, row.hours, row.type, row.conductor]);
}

export function collectWarnings(data: PdsData): FieldWarning[] {
  const warnings: FieldWarning[] = [];
  const schools: [string, string][] = [
    ["education.elementary.school", data.education.elementary.school],
    ["education.secondary.school", data.education.secondary.school],
    ["education.vocational.school", data.education.vocational.school],
    ["education.college.school", data.education.college.school],
    ["education.graduate.school", data.education.graduate.school],
    ...(data.education.additional || []).map((row, index) => [`education.additional.${index}.school`, row.school] as [string, string]),
  ];
  for (const [path, value] of schools) {
    const message = abbrevIssue(value);
    if (message) warnings.push({ path, message });
  }
  data.learningDevelopment.forEach((row, index) => {
    const message = abbrevIssue(row.conductor);
    if (message) warnings.push({ path: `learningDevelopment.${index}.conductor`, message });
  });
  const mother = data.family.motherSurname.trim().toUpperCase();
  const father = data.family.fatherSurname.trim().toUpperCase();
  if (mother && father && mother === father && mother !== "N/A") {
    warnings.push({
      path: "family.motherSurname",
      message: "Mother's surname matches the father's surname. Enter her maiden surname (apelyido noong dalaga pa), or acknowledge the warning if that is already her maiden name.",
    });
  }
  return warnings;
}

function validateReadyInner(data: PdsData, ctx: z.RefinementCtx) {
  const personal = data.personal;
  if (!personal.surname.trim()) push(ctx, "Surname is required.");
  if (!personal.firstName.trim()) push(ctx, "First name is required.");
  if (!toIso(personal.dateOfBirth) || ageFromIso(personal.dateOfBirth) == null) {
    push(ctx, "Enter a valid date of birth.");
  }
  if (!personal.placeOfBirth.trim()) push(ctx, "Place of birth is required.");
  if (!personal.sex) push(ctx, "Sex is required.");
  if (!personal.civilStatus) push(ctx, "Civil status is required.");
  if (personal.civilStatus === "OTHER" && !personal.civilStatusOther.trim()) {
    push(ctx, "Specify the other civil status.");
  }
  if (!personal.citizenship) push(ctx, "Citizenship is required.");
  if (personal.citizenship === "DUAL" && !personal.dualCountry.trim()) {
    push(ctx, "Enter the country of dual citizenship.");
  }
  if (personal.citizenship === "DUAL" && !personal.dualBy) {
    push(ctx, "Say whether dual citizenship is by birth or by naturalization.");
  }
  if (!personal.residential.barangay.trim() || !personal.residential.city.trim() || !personal.residential.province.trim()) {
    push(ctx, "Residential barangay, city/municipality, and province are required.");
  }
  if (!personal.sameAddress && (!personal.permanent.city.trim() || !personal.permanent.province.trim())) {
    push(ctx, "Permanent city/municipality and province are required, or mark the address as the same.");
  }
  const digits = personal.mobile.replace(/\D/g, "");
  if (digits.length < 10) push(ctx, "Enter a mobile number with at least 10 digits.");
  if (personal.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(personal.email.trim())) {
    push(ctx, "Email address looks incomplete.");
  }
  if (personal.civilStatus === "MARRIED" && !data.family.spouseNa && !data.family.spouseSurname.trim() && !data.family.spouseFirstName.trim()) {
    push(ctx, "Spouse name is empty. Fill it in, or mark the spouse section as not applicable.");
  }
  data.family.children.forEach((child, index) => {
    if (data.family.childrenNa) return;
    const named = child.name.trim() && child.name.trim().toUpperCase() !== "N/A";
    if (named && !toIso(child.dateOfBirth) && child.dateOfBirth.trim().toUpperCase() !== "N/A") {
      push(ctx, `Child ${index + 1} needs a date of birth.`);
    }
  });
  educationIssues(data.education.elementary, "Elementary", ctx);
  educationIssues(data.education.secondary, "Secondary", ctx);
  educationIssues(data.education.vocational, "Vocational", ctx);
  educationIssues(data.education.college, "College", ctx);
  educationIssues(data.education.graduate, "Graduate studies", ctx);
  (data.education.additional || []).forEach((row, index) => educationIssues(row, `C8 education row ${index + 1}`, ctx));

  if (!data.eligibilityNa) {
    const started = data.eligibility.filter(eligibilityStarted);
    started.forEach((row, index) => {
      if (!row.title.trim() || !row.rating.trim() || !row.examDate.trim() || !row.place.trim()) {
        push(ctx, `Eligibility row ${index + 1} is only partly filled. Complete it or mark the section N/A.`);
      }
    });
  }

  if (data.workNa) {
    // A fresh graduate can print one N/A work row.
  } else {
    const started = data.workExperience.filter(workStarted);
    if (!started.length) push(ctx, "Add at least one position, or mark work experience as not applicable.");
    data.workExperience.forEach((row, index) => {
      if (!workStarted(row)) return;
      const label = `Work row ${index + 1}`;
      if (!toIso(row.from) && row.from.trim().toUpperCase() !== "N/A") push(ctx, `${label}: enter the start date.`);
      if (row.to.trim().toUpperCase() !== "PRESENT" && !toIso(row.to) && row.to.trim().toUpperCase() !== "N/A") {
        push(ctx, `${label}: enter an end date or mark it Present.`);
      }
      if (toIso(row.from) && toIso(row.to) && (toIso(row.from) as string) > (toIso(row.to) as string)) {
        push(ctx, `${label}: the end date is earlier than the start date.`);
      }
      if (!row.position.trim()) push(ctx, `${label}: position title is required.`);
      if (!row.office.trim()) push(ctx, `${label}: department, agency, or company is required.`);
      const money = row.monthlySalary.replace(/[₱,\s]/g, "").replace(/^php/i, "").trim();
      if (money && money.toUpperCase() !== "N/A" && money.toUpperCase() !== "NA" && !/^\d+(\.\d{1,2})?$/.test(money)) {
        push(ctx, `${label}: monthly salary should be a number or N/A.`);
      }
      const grade = canonicalGrade(row.salaryGrade);
      if (!grade || !/^(?:\d{2}-\d|N\/A)$/.test(grade)) {
        push(ctx, `${label}: salary grade must use the 00-0 format, such as 11-1, or N/A for private sector.`);
      }
      if (!row.appointmentStatus.trim()) push(ctx, `${label}: status of appointment is required.`);
      if (row.govtService !== "Y" && row.govtService !== "N") push(ctx, `${label}: government service must be Y or N.`);
    });
  }

  if (!data.voluntaryNa) {
    data.voluntaryWork.forEach((row, index) => {
      if (!voluntaryStarted(row)) return;
      if (!row.org.trim() || !row.from.trim() || !row.to.trim() || !row.hours.trim() || !row.position.trim()) {
        push(ctx, `Voluntary work row ${index + 1} is only partly filled.`);
      }
    });
  }

  if (!data.learningNa) {
    data.learningDevelopment.forEach((row, index) => {
      if (!learningStarted(row)) return;
      if (!row.title.trim() || !row.from.trim() || !row.to.trim() || !row.hours.trim() || !row.type.trim() || !row.conductor.trim()) {
        push(ctx, `Learning and development row ${index + 1} is only partly filled.`);
      }
    });
  }

  for (const question of QUESTION_FIELDS) {
    const answer = data.other[question.key];
    if (!answer.answer) push(ctx, `Question ${question.code} needs a Yes or No.`);
    if (answer.answer === "YES" && !answer.details.trim()) {
      push(ctx, `Question ${question.code}: write the details for a Yes answer.`);
    }
    if (question.key === "q35b" && answer.answer === "YES") {
      if (!answer.dateFiled?.trim()) push(ctx, "Question 35.b: enter the date filed, or Don't know.");
      if (!answer.caseStatus?.trim()) push(ctx, "Question 35.b: enter the status of the case, or Don't know.");
    }
  }
  data.other.references.forEach((reference, index) => {
    const filled = (value: string) => {
      const text = value.trim().toUpperCase();
      return text !== "" && text !== "N/A" && text !== "NA";
    };
    if (!filled(reference.name) || !filled(reference.address) || !filled(reference.telephone)) {
      push(ctx, `Reference ${index + 1} needs a name, an office or residential address, and a contact number or email.`);
    }
  });
  if (!toIso(data.dateAccomplished)) push(ctx, "Date accomplished is required.");
  if (!data.other.certified) push(ctx, "Tick the declaration before submitting.");
  const warnings = collectWarnings(data);
  if (warnings.length && !data.other.abbreviationsAcknowledged) {
    push(ctx, "Spell out abbreviated names, or tick the warning acknowledgment.");
  }
}

export const readySchema = readyShape.superRefine((value, ctx) => {
  validateReadyInner(value as PdsData, ctx);
});

export function validateReady(data: PdsData) {
  const parsed = readySchema.safeParse(data);
  const warnings = collectWarnings(data);
  const errors = parsed.success ? [] : parsed.error.issues.map((issue) => issue.message);
  return { errors: [...new Set(errors)], warnings };
}

function sheetIndexes(total: number, ordered: { index: number }[], capacity: number, side: "main" | "extra") {
  const main = new Set(ordered.slice(0, capacity).map((item) => item.index));
  const extra = new Set(ordered.slice(capacity).map((item) => item.index));
  if (side === "extra") return extra;
  const drafts = Array.from({ length: total }, (_, index) => index).filter((index) => !main.has(index) && !extra.has(index));
  return new Set([...main, ...drafts]);
}

function rowOnPage(error: string, label: string, indexes: Set<number>) {
  const match = new RegExp(`${label} (\\d+)`, "i").exec(error);
  return Boolean(match && indexes.has(Number(match[1]) - 1));
}

export function pageIssues(data: PdsData, page: string) {
  const errors = validateReady(data).errors;
  const workMain = sheetIndexes(data.workExperience.length, printableWork(data.workExperience), C2_WORK_CAPACITY, "main");
  const workExtra = sheetIndexes(data.workExperience.length, printableWork(data.workExperience), C2_WORK_CAPACITY, "extra");
  const eligibilityMain = sheetIndexes(data.eligibility.length, printableEligibility(data.eligibility), C2_ELIGIBILITY_CAPACITY, "main");
  const eligibilityExtra = sheetIndexes(data.eligibility.length, printableEligibility(data.eligibility), C2_ELIGIBILITY_CAPACITY, "extra");
  const learningMain = sheetIndexes(data.learningDevelopment.length, printableLearning(data.learningDevelopment), C3_LEARNING_CAPACITY, "main");
  const learningExtra = sheetIndexes(data.learningDevelopment.length, printableLearning(data.learningDevelopment), C3_LEARNING_CAPACITY, "extra");
  const voluntaryMain = sheetIndexes(data.voluntaryWork.length, printableVoluntary(data.voluntaryWork), C3_VOLUNTARY_CAPACITY, "main");
  const voluntaryExtra = sheetIndexes(data.voluntaryWork.length, printableVoluntary(data.voluntaryWork), C3_VOLUNTARY_CAPACITY, "extra");
  const childMain = new Set(data.family.children.map((_, index) => index).filter((index) => index < C1_CHILD_CAPACITY));
  const childExtra = new Set(data.family.children.map((_, index) => index).filter((index) => index >= C1_CHILD_CAPACITY));
  const personal = /surname is required|first name is required|valid date of birth|place of birth|sex is required|civil status|citizenship|residential barangay|permanent city|mobile number|email address|spouse name/i;
  const schools = /elementary|secondary|vocational|college|graduate studies/i;
  const closing = /question |reference \d+|date accomplished|declaration/i;
  const selected = errors.filter((error) => {
    if (/abbreviated|warning acknowledgment/i.test(error)) return false;
    if (page === "c1") return personal.test(error) || schools.test(error) || rowOnPage(error, "Child", childMain);
    if (page === "c2") return rowOnPage(error, "Eligibility row", eligibilityMain) || rowOnPage(error, "Work row", workMain) || /at least one position/i.test(error);
    if (page === "c3") return rowOnPage(error, "Learning and development row", learningMain) || rowOnPage(error, "Voluntary work row", voluntaryMain);
    if (page === "c4") return closing.test(error);
    if (page === "c5") return rowOnPage(error, "Learning and development row", learningExtra);
    if (page === "c6") return rowOnPage(error, "Work row", workExtra);
    if (page === "c7") return rowOnPage(error, "Child", childExtra);
    if (page === "c8") return /c8 education/i.test(error);
    if (page === "c9") return rowOnPage(error, "Eligibility row", eligibilityExtra);
    if (page === "c10") return rowOnPage(error, "Voluntary work row", voluntaryExtra);
    return false;
  });
  const warnings = collectWarnings(data).filter((warning) => {
    if (page === "c1") return warning.path.startsWith("family.mother") || /^education\.(elementary|secondary|vocational|college|graduate)\./.test(warning.path);
    if (page === "c8") return warning.path.startsWith("education.additional.");
    if (page === "c4") return true;
    return false;
  });
  if (warnings.length && !data.other.abbreviationsAcknowledged) {
    selected.push("Spell out abbreviated names, or tick the warning acknowledgment.");
  }
  return [...new Set(selected)];
}

export function stepIssues(data: PdsData, step: number) {
  const all = validateReady(data).errors;
  const tests: RegExp[] = [
    /surname|first name|date of birth|place of birth|sex|civil status|citizenship|residential|permanent|mobile|email/i,
    /spouse|child/i,
    /elementary|secondary|vocational|college|graduate/i,
    /eligibility/i,
    /work row|position,|salary grade|monthly salary|government service|end date|start date/i,
    /learning and development/i,
    /voluntary/i,
    /question|reference|date accomplished|declaration|abbreviated|warning acknowledgment/i,
  ];
  return all.filter((error) => tests[step]?.test(error));
}
