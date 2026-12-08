import ExcelJS from "exceljs";

const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile("CS Form No. 212 Revised 2026 Personal Data Sheet PDS.xlsx");
const ws = wb.getWorksheet("C1");
for (let row = 17; row <= 34; row += 1) {
  const r = ws.getRow(row);
  console.log("row", row, "h", r.height);
}
for (const addr of ["I18", "I19", "I21", "I22", "I23", "I24", "L18", "L19", "L22", "L23", "G24", "D10", "D13"]) {
  const cell = ws.getCell(addr);
  const align = cell.alignment || {};
  console.log(addr, "font", cell.font?.size, cell.font?.name, "align", JSON.stringify(align), "wrap", align.wrapText, "shrink", align.shrinkToFit);
}
