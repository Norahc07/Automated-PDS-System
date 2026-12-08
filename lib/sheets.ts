import { sortKey } from "@/lib/dates";
import { isNothingFollows } from "@/lib/markers";
import type { EligibilityEntry, LearningEntry, VoluntaryEntry, WorkEntry } from "@/lib/types";

/** C3 other-information rows 39–45. C11 continuation rows 4–34. Each column continues on its own. */
export const C3_OTHER_CAPACITY = 7;
export const C11_OTHER_CAPACITY = 31;
export const OTHER_INFO_CAPACITY = C3_OTHER_CAPACITY + C11_OTHER_CAPACITY;

export function infoLineCount(value: string) {
  return value.split("\n").map((line) => line.trim()).filter((line) => {
    const text = line.toUpperCase();
    return line !== "" && text !== "N/A" && text !== "NA" && !isNothingFollows(line);
  }).length;
}

/** C3 voluntary rows 27–35. C10 continuation rows 6–34. */
export const C3_VOLUNTARY_CAPACITY = 9;
export const C10_VOLUNTARY_CAPACITY = 29;
export const VOLUNTARY_CAPACITY = C3_VOLUNTARY_CAPACITY + C10_VOLUNTARY_CAPACITY;

/** C3 learning rows 5–21. C5 continuation rows 6–49. */
export const C3_LEARNING_CAPACITY = 17;
export const C5_LEARNING_CAPACITY = 44;
export const LEARNING_CAPACITY = C3_LEARNING_CAPACITY + C5_LEARNING_CAPACITY;

/** C1 education rows 55–59. C8 continuation rows 6–42. */
export const C1_EDUCATION_CAPACITY = 5;
export const C8_EDUCATION_CAPACITY = 37;

/** C1 has one spouse. C7 rows 4–23 hold more spouses and the children who do not fit on C1. */
export const C1_SPOUSE_CAPACITY = 1;
export const C7_FAMILY_CAPACITY = 20;
export const SPOUSE_CAPACITY = C1_SPOUSE_CAPACITY + C7_FAMILY_CAPACITY;
export const C1_CHILD_CAPACITY = 9;
export const CHILD_CAPACITY = C1_CHILD_CAPACITY + C7_FAMILY_CAPACITY;

/** C2 eligibility rows 5–11. C9 continuation rows 5–28. */
export const C2_ELIGIBILITY_CAPACITY = 7;
export const C9_ELIGIBILITY_CAPACITY = 24;
export const ELIGIBILITY_CAPACITY = C2_ELIGIBILITY_CAPACITY + C9_ELIGIBILITY_CAPACITY;

/** C2 work rows 18–41. C6 continuation rows 7–39. */
export const C2_WORK_CAPACITY = 24;
export const C6_WORK_CAPACITY = 33;
export const WORK_CAPACITY = C2_WORK_CAPACITY + C6_WORK_CAPACITY;

function hasLearningDetail(row: LearningEntry) {
  return [row.title, row.from, row.to, row.hours, row.type, row.conductor].some((value) => {
    const text = value.trim().toUpperCase();
    return text !== "" && text !== "N/A" && text !== "NA";
  });
}

export function printableLearning(rows: LearningEntry[]) {
  return rows
    .map((row, index) => ({ row, index }))
    .filter(({ row }) => hasLearningDetail(row))
    .sort((a, b) => sortKey(b.row.from, b.row.to).localeCompare(sortKey(a.row.from, a.row.to)));
}

function hasVoluntaryDetail(row: VoluntaryEntry) {
  return [row.org, row.from, row.to, row.hours, row.position].some((value) => {
    const text = value.trim().toUpperCase();
    return text !== "" && text !== "N/A" && text !== "NA";
  });
}

export function printableVoluntary(rows: VoluntaryEntry[]) {
  return rows
    .map((row, index) => ({ row, index }))
    .filter(({ row }) => hasVoluntaryDetail(row))
    .sort((a, b) => sortKey(b.row.from, b.row.to).localeCompare(sortKey(a.row.from, a.row.to)));
}

function hasEligibilityDetail(row: EligibilityEntry) {
  return [row.title, row.rating, row.examDate, row.place, row.licenseNo, row.validity].some((value) => {
    const text = value.trim().toUpperCase();
    return text !== "" && text !== "N/A" && text !== "NA";
  });
}

export function printableEligibility(rows: EligibilityEntry[]) {
  return rows.map((row, index) => ({ row, index })).filter(({ row }) => hasEligibilityDetail(row));
}

function hasWorkDetail(row: WorkEntry) {
  const filled = [row.from, row.to, row.position, row.office, row.monthlySalary, row.salaryGrade, row.appointmentStatus, row.supervisor, row.duties].some((value) => {
    const text = value.trim().toUpperCase();
    return text !== "" && text !== "N/A" && text !== "NA";
  });
  return filled || row.govtService === "Y" || row.govtService === "N";
}

export function printableWork(rows: WorkEntry[]) {
  return rows
    .map((row, index) => ({ row, index }))
    .filter(({ row }) => hasWorkDetail(row))
    .sort((a, b) => sortKey(b.row.from, b.row.to).localeCompare(sortKey(a.row.from, a.row.to)));
}
