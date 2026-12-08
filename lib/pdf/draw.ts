import { PDFDocument, PDFFont, PDFPage, StandardFonts, rgb, type RGB } from "pdf-lib";

export const PAGE_W = 612;
export const PAGE_H = 936;
export const MARGIN = 18;
export const CONTENT_W = 576;

export const NAVY = rgb(0.07, 0.16, 0.28);
export const GOLD = rgb(0.72, 0.56, 0.18);
export const INK = rgb(0.08, 0.08, 0.1);
export const MUTED = rgb(0.28, 0.32, 0.38);
export const LINE = rgb(0.16, 0.22, 0.32);
export const WASH = rgb(0.93, 0.94, 0.96);
export const WHITE = rgb(1, 1, 1);

export type Fonts = { reg: PDFFont; bold: PDFFont };

export function pdfSafe(input: string) {
  const normalized = input
    .normalize("NFKC")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[\r\n]+/g, " ");
  let out = "";
  for (const ch of normalized) {
    const code = ch.charCodeAt(0);
    if ((code >= 32 && code <= 126) || (code >= 160 && code <= 255)) out += ch;
  }
  return out.replace(/ {2,}/g, " ").trim();
}

export function wrap(text: string, font: PDFFont, size: number, maxWidth: number) {
  const clean = pdfSafe(text);
  if (!clean) return [""];
  const words = clean.split(" ");
  const lines: string[] = [];
  let line = "";
  const pushWord = (word: string) => {
    if (font.widthOfTextAtSize(word, size) <= maxWidth) return word;
    let chunk = "";
    const parts: string[] = [];
    for (const char of word) {
      const trial = chunk + char;
      if (font.widthOfTextAtSize(trial, size) <= maxWidth) chunk = trial;
      else {
        if (chunk) parts.push(chunk);
        chunk = char;
      }
    }
    if (chunk) parts.push(chunk);
    return parts;
  };
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(next, size) <= maxWidth) {
      line = next;
      continue;
    }
    if (line) lines.push(line);
    const broken = pushWord(word);
    if (typeof broken === "string") line = broken;
    else {
      lines.push(...broken.slice(0, -1));
      line = broken[broken.length - 1] || "";
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [""];
}

export async function createDocument(title: string) {
  const doc = await PDFDocument.create();
  doc.setTitle(title);
  doc.setAuthor("CSC PDS Intake");
  const fonts: Fonts = {
    reg: await doc.embedFont(StandardFonts.Helvetica),
    bold: await doc.embedFont(StandardFonts.HelveticaBold),
  };
  return { doc, fonts };
}

export function addSheet(doc: PDFDocument) {
  const page = doc.addPage([PAGE_W, PAGE_H]);
  page.drawRectangle({ x: 0, y: PAGE_H - 8, width: PAGE_W, height: 8, color: NAVY });
  page.drawRectangle({ x: 0, y: PAGE_H - 11, width: PAGE_W, height: 3, color: GOLD });
  return page;
}

export function drawFitted(
  page: PDFPage,
  font: PDFFont,
  text: string,
  x: number,
  baseline: number,
  maxWidth: number,
  maxSize: number,
  minSize: number,
  color: RGB = INK,
) {
  let size = maxSize;
  let shown = pdfSafe(text);
  if (!shown) return;
  while (size > minSize && font.widthOfTextAtSize(shown, size) > maxWidth) size -= 0.25;
  if (font.widthOfTextAtSize(shown, size) > maxWidth) {
    while (shown.length > 1 && font.widthOfTextAtSize(`${shown}...`, size) > maxWidth) shown = shown.slice(0, -1);
    shown = `${shown}...`;
  }
  page.drawText(shown, { x, y: baseline, size, font, color });
}

export function band(page: PDFPage, fonts: Fonts, top: number, title: string) {
  const height = 14;
  page.drawRectangle({ x: MARGIN, y: top - height, width: CONTENT_W, height, color: NAVY });
  page.drawText(pdfSafe(title), { x: MARGIN + 6, y: top - 10.5, size: 8, font: fonts.bold, color: WHITE });
  return top - height;
}

export function box(page: PDFPage, x: number, top: number, w: number, h: number, fill?: RGB) {
  page.drawRectangle({
    x,
    y: top - h,
    width: w,
    height: h,
    borderColor: LINE,
    borderWidth: 0.6,
    color: fill,
  });
}

export function labeled(page: PDFPage, fonts: Fonts, x: number, top: number, w: number, h: number, label: string, value: string) {
  box(page, x, top, w, h);
  drawFitted(page, fonts.bold, label, x + 3, top - 8, w - 6, 5, 4.5, MUTED);
  drawFitted(page, fonts.reg, value, x + 3, top - h + 5, w - 6, 8, 5.5);
}

export function valueCell(page: PDFPage, fonts: Fonts, x: number, top: number, w: number, h: number, value: string, fill?: RGB) {
  box(page, x, top, w, h, fill);
  drawFitted(page, fonts.reg, value, x + 2, top - h + Math.max(3, (h - 7.5) / 2), w - 4, 7.5, 5);
}

function assertWidth(sum: number, kind: string) {
  if (sum !== CONTENT_W) throw new Error(`${kind} width ${sum} does not equal ${CONTENT_W}`);
}

export function cells(page: PDFPage, fonts: Fonts, top: number, h: number, items: { w: number; label: string; value: string }[]) {
  assertWidth(items.reduce((total, item) => total + item.w, 0), "Row");
  let x = MARGIN;
  for (const item of items) {
    labeled(page, fonts, x, top, item.w, h, item.label, item.value);
    x += item.w;
  }
  return top - h;
}

export function tableRow(page: PDFPage, fonts: Fonts, top: number, h: number, widths: number[], values: string[]) {
  assertWidth(widths.reduce((total, item) => total + item, 0), "Table");
  let x = MARGIN;
  widths.forEach((w, index) => {
    valueCell(page, fonts, x, top, w, h, values[index] || "");
    x += w;
  });
  return top - h;
}

export function headerRow(page: PDFPage, fonts: Fonts, top: number, h: number, widths: number[], labels: string[]) {
  assertWidth(widths.reduce((total, item) => total + item, 0), "Header");
  let x = MARGIN;
  widths.forEach((w, index) => {
    box(page, x, top, w, h, WASH);
    const lines = wrap(labels[index] || "", fonts.bold, 6, w - 4).slice(0, 3);
    let y = top - (h - lines.length * 7) / 2 - 5;
    for (const line of lines) {
      const width = fonts.bold.widthOfTextAtSize(line, 6);
      page.drawText(line, { x: x + Math.max(2, (w - width) / 2), y, size: 6, font: fonts.bold, color: NAVY });
      y -= 7;
    }
    x += w;
  });
  return top - h;
}

export function mark(page: PDFPage, x: number, y: number, on: boolean) {
  page.drawRectangle({ x, y, width: 7, height: 7, borderColor: INK, borderWidth: 0.7 });
  if (!on) return;
  page.drawLine({ start: { x: x + 1, y: y + 1 }, end: { x: x + 6, y: y + 6 }, thickness: 0.8, color: INK });
  page.drawLine({ start: { x: x + 1, y: y + 6 }, end: { x: x + 6, y: y + 1 }, thickness: 0.8, color: INK });
}

export function stampFooters(doc: PDFDocument, fonts: Fonts) {
  const pages = doc.getPages();
  const cores = [
    "Sheet 1 front · Personal, family, education",
    "Sheet 1 back · Eligibility and work experience",
    "Sheet 2 front · Voluntary work, learning, other information",
    "Sheet 2 back · Questions, references, declaration",
  ];
  pages.forEach((page, index) => {
    const place = index < 4 ? cores[index] : "Continuation · print after the 2-sheet duplex set";
    drawFitted(
      page,
      fonts.reg,
      `CS Form No. 212 (Revised 2026) · Page ${index + 1} of ${pages.length} · ${place} · 8.5 x 13 in · duplex, flip on long edge`,
      MARGIN,
      22,
      CONTENT_W,
      6.5,
      5,
      MUTED,
    );
  });
}
