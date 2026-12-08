import { sortKey } from "@/lib/dates";
import type { PdsData } from "@/lib/types";

export function sortPds(data: PdsData): PdsData {
  const next = structuredClone(data);
  const byRecent = <T extends { from: string; to: string }>(rows: T[]) =>
    [...rows].sort((a, b) => sortKey(b.from, b.to).localeCompare(sortKey(a.from, a.to)));
  next.workExperience = byRecent(next.workExperience);
  next.voluntaryWork = byRecent(next.voluntaryWork);
  next.learningDevelopment = byRecent(next.learningDevelopment);
  if (next.personal.sameAddress) next.personal.permanent = { ...next.personal.residential };
  return next;
}
