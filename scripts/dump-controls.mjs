import fs from "fs";

for (const file of ["vmlDrawing1.vml", "vmlDrawing2.vml"]) {
  const xml = fs.readFileSync(`data/cache/xlsx/xl/drawings/${file}`, "utf8");
  const parts = xml.split("<v:shape").slice(1);
  console.log("\n====", file, parts.length);
  for (const part of parts) {
    const link = (part.match(/FmlaLink>([^<]+)/) || [])[1] || "";
    const fonts = [...part.matchAll(/<font[^>]*>([\s\S]*?)<\/font>/g)].map((match) =>
      match[1].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim(),
    );
    console.log((link || "-").padEnd(8), fonts.join(" | ").slice(0, 140));
  }
}

const sheet = fs.readFileSync("data/cache/xlsx/xl/worksheets/sheet1.xml", "utf8");
for (const address of ["G6", "I6", "J16", "D16", "E16", "J13", "K13"]) {
  const match = sheet.match(new RegExp(`<c r="${address}"[^>]*(?:/>|>[\\s\\S]*?</c>)`));
  console.log(address, match ? match[0].slice(0, 300) : "MISSING");
}
