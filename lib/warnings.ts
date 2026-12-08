import type { FieldWarning } from "@/lib/types";

const RULES: { re: RegExp; label: string; suggestion: string }[] = [
  { re: /\bMSEUF\b/i, label: "MSEUF", suggestion: "Manuel S. Enverga University Foundation" },
  { re: /\bPUP\b/i, label: "PUP", suggestion: "Polytechnic University of the Philippines" },
  { re: /\bUPLB\b/i, label: "UPLB", suggestion: "University of the Philippines Los Baños" },
  { re: /\bUP\b/i, label: "UP", suggestion: "University of the Philippines" },
  { re: /\bPNU\b/i, label: "PNU", suggestion: "Philippine Normal University" },
  { re: /\bTUP\b/i, label: "TUP", suggestion: "Technological University of the Philippines" },
  { re: /\bPLM\b/i, label: "PLM", suggestion: "Pamantasan ng Lungsod ng Maynila" },
  { re: /\bDLSU\b/i, label: "DLSU", suggestion: "De La Salle University" },
  { re: /\bADMU\b/i, label: "ADMU", suggestion: "Ateneo de Manila University" },
  { re: /\bUST\b/i, label: "UST", suggestion: "University of Santo Tomas" },
  { re: /\bFEU\b/i, label: "FEU", suggestion: "Far Eastern University" },
  { re: /\bDEPED\b/i, label: "DEPED", suggestion: "Department of Education" },
  { re: /\bLGU\b/i, label: "LGU", suggestion: "Local Government Unit" },
  { re: /\bDOH\b/i, label: "DOH", suggestion: "Department of Health" },
  { re: /\bDPWH\b/i, label: "DPWH", suggestion: "Department of Public Works and Highways" },
  { re: /\bDSWD\b/i, label: "DSWD", suggestion: "Department of Social Welfare and Development" },
  { re: /\bTESDA\b/i, label: "TESDA", suggestion: "Technical Education and Skills Development Authority" },
  { re: /\bCHED\b/i, label: "CHED", suggestion: "Commission on Higher Education" },
  { re: /\bPRC\b/i, label: "PRC", suggestion: "Professional Regulation Commission" },
  { re: /\bCSC\b/i, label: "CSC", suggestion: "Civil Service Commission" },
  { re: /\bNHS\b/i, label: "NHS", suggestion: "National High School" },
  { re: /\bSHS\b/i, label: "SHS", suggestion: "Senior High School" },
  { re: /\bJHS\b/i, label: "JHS", suggestion: "Junior High School" },
  { re: /\bELEM\.?\b/i, label: "ELEM", suggestion: "Elementary" },
  { re: /\bUNIV\.?\b/i, label: "UNIV", suggestion: "University" },
];

const ALLOWED = new Set(["N/A", "NA", "II", "III", "IV", "VI", "VII", "JR", "SR"]);

export function abbrevIssue(value: string) {
  const trimmed = value.trim();
  if (!trimmed || trimmed.toUpperCase() === "N/A") return null;
  for (const rule of RULES) {
    if (rule.re.test(trimmed)) {
      return `"${rule.label}" should be spelled out: ${rule.suggestion}.`;
    }
  }
  const token = trimmed.replace(/\./g, "").toUpperCase();
  if (/^[A-ZÑ]{2,6}$/.test(token) && trimmed === trimmed.toUpperCase() && !ALLOWED.has(token)) {
    return `"${trimmed}" looks like an acronym. Spell out the full name.`;
  }
  return null;
}

export function warningMessage(warnings: FieldWarning[], path: string) {
  return warnings.find((warning) => warning.path === path)?.message;
}
