import ExcelJS from "exceljs";
import { readOfficialPds } from "../lib/import-form";
import { importFilledPds, purgeClient } from "../lib/service";

async function main() {
  const book = new ExcelJS.Workbook();
  const c1 = book.addWorksheet("C1");
  c1.getCell("D10").value = "DELA CRUZ";
  c1.getCell("D11").value = "JUAN";
  c1.getCell("D12").value = "SANTOS";
  c1.getCell("D13").value = "12/04/1990";
  c1.getCell("D16").value = true;
  const c2 = book.addWorksheet("C2");
  c2.getCell("D18").value = "CLERK";
  c2.getCell("A18").value = "01/06/2015";
  c2.getCell("C18").value = "31/12/2019";
  c2.getCell("D19").value = "OFFICER";
  c2.getCell("A19").value = "01/01/2024";
  c2.getCell("C19").value = "PRESENT";
  const bytes = Buffer.from(await book.xlsx.writeBuffer());
  const data = await readOfficialPds(bytes);
  if (data.personal.surname !== "DELA CRUZ" || data.personal.firstName !== "JUAN" || data.personal.dateOfBirth !== "1990-04-12") {
    throw new Error(`Name or birthdate was not read: ${data.personal.surname} ${data.personal.firstName} ${data.personal.dateOfBirth}`);
  }
  if (data.workExperience[0]?.position !== "CLERK") throw new Error("Work row was not read.");
  if (!data.workExperience.some((row) => row.position === "OFFICER" && row.to === "PRESENT")) throw new Error("The present job was not read.");
  const first = await importFilledPds(data);
  const second = await importFilledPds(data);
  if (first.record?.data.workExperience[0]?.to !== "PRESENT" || first.record.data.workExperience[0]?.position !== "OFFICER") {
    throw new Error("Work experience was not sorted with the present job on top.");
  }
  if (second.record?.version !== 2 || second.ticket.intakeMode !== "UPDATE") {
    throw new Error(`Expected an update version, got ${second.ticket.intakeMode} v${second.record?.version}`);
  }
  await purgeClient(first.client!.id);
  console.log(`Imported ${first.ticket.ticketNumber}, then updated as ${second.ticket.ticketNumber} version ${second.record?.version}, then removed the test client.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
