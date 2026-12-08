export const NOTHING_FOLLOWS = "***NOTHING FOLLOWS***";

export function isNothingFollows(value: string) {
  const text = value.replace(/\*/g, " ").replace(/\s+/g, " ").trim().toUpperCase();
  return text === "NOTHING FOLLOWS" || text.startsWith("NOTHING FOLLOW");
}

export function hasNothingFollows(values: string[]) {
  return values.some(isNothingFollows);
}
