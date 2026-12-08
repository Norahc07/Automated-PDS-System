import ExcelJS from "exceljs";

const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile("CS Form No. 212 Revised 2026 Personal Data Sheet PDS.xlsx");

function text(value) {
  if (value == null) return "";
  if (typeof value === "object") {
    if (value.richText) return value.richText.map((part) => part.text).join("");
    if (value.text) return String(value.text);
    return "";
  }
  return String(value);
}

for (const [name, rows] of [
  ["C7_Family Background cont. ", [2, 3, 4]],
  ["C9_Elig cont.", [2, 3, 4, 5]],
  ["C6_Work Exp cont.", [4, 5, 6, 7]],
  ["C5_L&D cont.", [3, 4, 5, 6]],
  ["C10_Vol. Work cont.", [3, 4, 5, 6]],
  ["C8_Educ. Background cont.", [3, 4, 5, 6]],
  ["C11_Other Info cont.", [2, 3, 4]],
]) {
  const ws = wb.getWorksheet(name);
  console.log("\n##", JSON.stringify(name));
  for (const row of rows) {
    const bits = [];
    ws.getRow(row).eachCell({ includeEmpty: false }, (cell) => {
      const value = text(cell.value).replace(/\s+/g, " ").trim();
      if (value) bits.push(`${cell.address}:${value.slice(0, 40)}`);
    });
    console.log(row, bits.join(" | "));
  }
}
