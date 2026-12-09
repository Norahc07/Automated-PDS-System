import ExcelJS from "exceljs";
import JSZip from "jszip";

export type WorkbookCell = {
  sheet: string;
  addr: string;
  text?: string;
  bool?: boolean;
  clear?: boolean;
  date?: boolean;
  merge?: boolean;
};

type Box = { startCol: number; startRow: number; endCol: number; endRow: number };

function xmlEscape(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function xmlUnescape(value: string) {
  return value.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
}

function columnIndex(letters: string) {
  let index = 0;
  for (const char of letters) index = index * 26 + char.charCodeAt(0) - 64;
  return index;
}

function parseRef(ref: string): Box {
  const match = ref.match(/^([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?$/);
  if (!match) return { startCol: 1, startRow: 1, endCol: 1, endRow: 1 };
  return {
    startCol: columnIndex(match[1]),
    startRow: Number(match[2]),
    endCol: columnIndex(match[3] || match[1]),
    endRow: Number(match[4] || match[2]),
  };
}

function overlaps(left: Box, right: Box) {
  return left.startCol <= right.endCol && left.endCol >= right.startCol && left.startRow <= right.endRow && left.endRow >= right.startRow;
}

function rewritePageSetup(xml: string) {
  let next = xml.replace(/<pageMargins\b[^>]*\/>/g, '<pageMargins left="0" right="0" top="0" bottom="0" header="0" footer="0"/>');
  next = next.replace(/<pageSetUpPr\b[^>]*\/>/g, '<pageSetUpPr fitToPage="1"/>');
  if (!/<pageSetUpPr\b/.test(next)) {
    next = next.replace(/<sheetPr\b([^>]*)\/>/, "<sheetPr$1><pageSetUpPr fitToPage=\"1\"/></sheetPr>");
  }
  return next.replace(/<pageSetup\b([^>]*?)\/>/g, (_match, body: string) => {
    let setup = body.replace(/\bpaperSize="[^"]*"/, 'paperSize="14"');
    if (!/\bpaperSize=/.test(setup)) setup += ' paperSize="14"';
    setup = setup.replace(/\s+scale="[^"]*"/, "");
    setup = setup.replace(/\bfitToWidth="[^"]*"/, 'fitToWidth="1"');
    if (!/\bfitToWidth=/.test(setup)) setup += ' fitToWidth="1"';
    setup = setup.replace(/\bfitToHeight="[^"]*"/, 'fitToHeight="1"');
    if (!/\bfitToHeight=/.test(setup)) setup += ' fitToHeight="1"';
    if (!/\borientation=/.test(setup)) setup += ' orientation="portrait"';
    return `<pageSetup${setup}/>`;
  });
}

function styleOf(attrs: string) {
  return attrs.match(/\ss="[^"]*"/)?.[0] || "";
}

function insertOrdered(inner: string, addr: string, cellXml: string) {
  const target = columnIndex(addr.match(/^[A-Z]+/)?.[0] || "A");
  const pattern = /<c r="([A-Z]+)\d+"/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(inner))) {
    if (columnIndex(match[1]) > target) return inner.slice(0, match.index) + cellXml + inner.slice(match.index);
  }
  return inner + cellXml;
}

function upsertCell(xml: string, addr: string, build: (style: string) => string) {
  const cellPattern = new RegExp(`<c r="${addr}"([^>]*?)(?:/>|>([\\s\\S]*?)</c>)`);
  if (cellPattern.test(xml)) return xml.replace(cellPattern, (_match, attrs: string) => build(styleOf(attrs)));
  const row = addr.match(/\d+/)?.[0] || "1";
  const cellXml = build("");
  const pair = new RegExp(`<row r="${row}"([^>]*)>([\\s\\S]*?)</row>`);
  const paired = pair.exec(xml);
  if (paired) return xml.replace(pair, `<row r="${row}"${paired[1]}>${insertOrdered(paired[2], addr, cellXml)}</row>`);
  const single = new RegExp(`<row r="${row}"([^>]*?)/>`);
  if (single.test(xml)) return xml.replace(single, `<row r="${row}"$1>${cellXml}</row>`);
  if (xml.includes("</sheetData>")) return xml.replace("</sheetData>", `<row r="${row}">${cellXml}</row></sheetData>`);
  return xml;
}

function inlineCell(addr: string, style: string, text: string) {
  return `<c r="${addr}"${style} t="inlineStr"><is><t xml:space="preserve">${xmlEscape(text)}</t></is></c>`;
}

function booleanCell(addr: string, style: string, value: boolean) {
  return `<c r="${addr}"${style} t="b"><v>${value ? 1 : 0}</v></c>`;
}

function numberCell(addr: string, style: string, value: number) {
  return `<c r="${addr}"${style}><v>${value}</v></c>`;
}

function mergeRow(xml: string, range: string) {
  const box = parseRef(range);
  let next = xml.replace(/<mergeCell ref="([^"]+)"\/>/g, (full, ref: string) => (overlaps(parseRef(ref), box) ? "" : full));
  if (!next.includes("<mergeCells")) {
    return next.replace("</worksheet>", `<mergeCells count="1"><mergeCell ref="${range}"/></mergeCells></worksheet>`);
  }
  if (!next.includes(`ref="${range}"`)) next = next.replace("</mergeCells>", `<mergeCell ref="${range}"/></mergeCells>`);
  const count = next.match(/<mergeCell /g)?.length || 0;
  return next.replace(/<mergeCells\b[^>]*>/, `<mergeCells count="${count}">`);
}

function hideSheet(workbook: string, name: string) {
  const escaped = xmlEscape(name).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return workbook.replace(new RegExp(`<sheet\\b([^>]*\\bname="${escaped}"[^>]*)/>`), (match) => {
    if (/\bstate=/.test(match)) return match.replace(/\bstate="[^"]*"/, 'state="hidden"');
    return match.replace("<sheet", '<sheet state="hidden"');
  });
}

function sheetFiles(workbook: string, rels: string) {
  const targets = new Map<string, string>();
  for (const match of rels.matchAll(/<Relationship\b([^>]*)\/>/g)) {
    const id = match[1].match(/\bId="([^"]+)"/)?.[1];
    const target = match[1].match(/\bTarget="([^"]+)"/)?.[1];
    if (id && target) targets.set(id, target);
  }
  const files = new Map<string, string>();
  for (const match of workbook.matchAll(/<sheet\b([^>]*)\/>/g)) {
    const name = match[1].match(/\bname="([^"]*)"/)?.[1];
    const id = match[1].match(/\br:id="([^"]+)"/)?.[1];
    const target = id ? targets.get(id) : "";
    if (!name || !target) continue;
    const path = target.startsWith("/") ? target.slice(1) : `xl/${target}`;
    files.set(xmlUnescape(name), path);
  }
  return files;
}

async function countryIndex(template: Buffer, country: string) {
  const wanted = country.trim().toUpperCase();
  if (!wanted) return 0;
  const book = new ExcelJS.Workbook();
  await book.xlsx.load(template as unknown as Parameters<typeof book.xlsx.load>[0]);
  const sheet = book.getWorksheet("C1");
  if (!sheet) return 0;
  for (let row = 12; row <= 217; row += 1) {
    const name = String(sheet.getCell(row, 17).text || "").trim().toUpperCase();
    if (name === wanted) return row - 11;
  }
  return 0;
}

export async function fillOfficialWorkbook(template: Buffer, input: { cells: WorkbookCell[]; hide: string[]; country: string }) {
  const zip = await JSZip.loadAsync(template);
  const workbookPath = "xl/workbook.xml";
  const relsPath = "xl/_rels/workbook.xml.rels";
  let workbook = await zip.file(workbookPath)!.async("string");
  const rels = await zip.file(relsPath)!.async("string");
  const files = sheetFiles(workbook, rels);
  const sheets = new Map<string, string>();
  for (const [name, path] of files) {
    const file = zip.file(path);
    if (file) sheets.set(name, await file.async("string"));
  }

  for (const [name, xml] of [...sheets]) sheets.set(name, rewritePageSetup(xml));

  for (const cell of input.cells) {
    let xml = sheets.get(cell.sheet);
    if (!xml) continue;
    if (cell.merge) {
      const origin = cell.addr.split(":")[0];
      xml = mergeRow(xml, cell.addr);
      xml = upsertCell(xml, origin, (style) => inlineCell(origin, style, cell.text || ""));
      sheets.set(cell.sheet, xml);
      continue;
    }
    const addr = cell.addr;
    if (cell.clear) xml = upsertCell(xml, addr, (style) => `<c r="${addr}"${style}/>`);
    else if (typeof cell.bool === "boolean") xml = upsertCell(xml, addr, (style) => booleanCell(addr, style, cell.bool === true));
    else xml = upsertCell(xml, addr, (style) => inlineCell(addr, style, cell.text || ""));
    sheets.set(cell.sheet, xml);
  }

  const found = await countryIndex(template, input.country);
  if (found > 0) {
    const xml = sheets.get("C1");
    if (xml) sheets.set("C1", upsertCell(xml, "J16", (style) => numberCell("J16", style, found)));
  }

  for (const name of input.hide) workbook = hideSheet(workbook, name);
  zip.file(workbookPath, workbook);
  for (const [name, xml] of sheets) {
    const path = files.get(name);
    if (path) zip.file(path, xml);
  }
  return Buffer.from(await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
}
