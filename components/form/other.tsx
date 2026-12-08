"use client";

import { QUESTION_FIELDS } from "@/lib/questions";
import { isNothingFollows } from "@/lib/markers";
import { C11_OTHER_CAPACITY, C3_OTHER_CAPACITY, OTHER_INFO_CAPACITY } from "@/lib/sheets";
import { AreaField, NaToggle, SectionCard, TextField, secondaryButton } from "@/components/form/controls";
import { formatDay, storeDay } from "@/lib/dates";
import type { SectionProps } from "@/components/form/identity";

async function compressPhoto(file: File) {
  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error("That image could not be read."));
      element.src = url;
    });
    const scale = Math.min(1, 480 / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This browser could not prepare the photo.");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.72);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function isNaValue(value: string) {
  const text = value.trim().toUpperCase();
  return text === "N/A" || text === "NA";
}

function infoRows(value: string) {
  const rows = value.split("\n").filter((line) => !isNothingFollows(line.trim()) && !isNaValue(line));
  return rows.length ? rows : [""];
}

function InfoList({
  id,
  number,
  title,
  rowLabel,
  value,
  onChange,
  sheet = "all",
}: {
  id?: string;
  number: string;
  title: string;
  rowLabel: string;
  value: string;
  onChange: (value: string) => void;
  sheet?: "all" | "c3" | "c11";
}) {
  const na = isNaValue(value);
  const rows = infoRows(value);
  const filled = rows.map((line, index) => ({ line, index })).filter(({ line }) => line.trim() !== "");
  const onC3 = new Set(filled.slice(0, C3_OTHER_CAPACITY).map((item) => item.index));
  const onC11 = new Set(filled.slice(C3_OTHER_CAPACITY).map((item) => item.index));
  const c3Full = onC3.size >= C3_OTHER_CAPACITY;
  const draftForC11 = (index: number) => c3Full && !onC3.has(index) && !onC11.has(index) && index > Math.max(-1, ...onC3);
  const visible = rows
    .map((line, index) => ({ line, index }))
    .filter(({ index }) => {
      if (sheet === "all") return true;
      if (sheet === "c11") return onC11.has(index) || draftForC11(index);
      return onC3.has(index) || (!onC3.has(index) && !onC11.has(index) && !draftForC11(index));
    });
  if (sheet === "c11" && visible.length === 0) return null;
  const addRow = () => {
    if (rows.length >= OTHER_INFO_CAPACITY) return;
    onChange((sheet === "c11" ? [...rows, ""] : ["", ...rows]).join("\n"));
  };
  return (
    <SectionCard
      id={id}
      title={sheet === "c11" ? `C11. ${title}` : `${number}. ${title}`}
      action={sheet === "c11" ? undefined : <NaToggle on={na} label="Not applicable — fill with N/A" onToggle={() => onChange(na ? "" : "N/A")} />}
    >
      <p className="mb-3 text-sm text-slate-600">
        {sheet === "c11"
          ? `These lines continue after the ${C3_OTHER_CAPACITY} rows of this column on C3. C11 holds ${C11_OTHER_CAPACITY} more lines. After the last entry, only this column gets ***NOTHING FOLLOWS***.`
          : `This column is separate from the other two. C3 holds ${C3_OTHER_CAPACITY} lines. When this column is full, the rest continue on C11. Leave it blank to print N/A. After one or more entries, only this column gets ***NOTHING FOLLOWS*** on the next line.`}
      </p>
      {na ? (
        <TextField disabled label={title} value="N/A" onChange={() => undefined} />
      ) : (
        <>
          {rows.length < OTHER_INFO_CAPACITY ? <button type="button" className={`${secondaryButton} mb-3`} onClick={addRow}>{sheet === "c11" ? "Add a continuation row" : "Add row"}</button> : null}
          <div className="space-y-3">
            {visible.map(({ line, index }) => {
              const place = filled.findIndex((item) => item.index === index);
              const label = place >= C3_OTHER_CAPACITY ? `C11 ${rowLabel.toLowerCase()} ${place - C3_OTHER_CAPACITY + 1}` : `${rowLabel} ${place >= 0 ? place + 1 : ""}`.trim();
              return (
                <div key={index} className="rounded-lg border border-stone-200 p-3">
                  <TextField label={label} value={line} onChange={(next) => { const copy = [...rows]; copy[index] = next; onChange(copy.join("\n")); }} />
                  {rows.length > 1 ? (
                    <button type="button" className="mt-2 text-sm text-slate-500" onClick={() => onChange(rows.filter((_, item) => item !== index).join("\n"))}>Remove row</button>
                  ) : null}
                </div>
              );
            })}
          </div>
          {sheet === "c3" && onC11.size > 0 ? <p className="mt-3 text-sm text-slate-600">{onC11.size} more {onC11.size === 1 ? "line continues" : "lines continue"} on C11.</p> : null}
        </>
      )}
    </SectionCard>
  );
}

export function OtherSection({ data, patch, updateMode, part = "all" }: SectionProps & { part?: "all" | "info" | "closing" | "c11" }) {
  const setInfo = (key: "skills" | "distinctions" | "memberships", value: string) => {
    patch((draft) => void (draft.other[key] = value));
  };
  const infoSheet = part === "c11" ? "c11" : part === "info" ? "c3" : "all";
  const info = part === "all" || part === "info" || part === "c11";
  const closing = part === "all" || part === "closing";
  return (
    <div className="space-y-4">
      {info ? (
        <>
          <div id={part === "c11" ? "other-c11" : "other"} className="rounded-lg border border-stone-200 bg-stone-50 px-4 py-3 text-sm text-slate-600">
            <p className="font-semibold text-[#0c2340]">{part === "c11" ? "C11. Other information (continuation)" : "VIII. Other information"}</p>
            <p className="mt-1">
              {part === "c11"
                ? `Each column continues on its own after ${C3_OTHER_CAPACITY} lines on C3. C11 holds ${C11_OTHER_CAPACITY} more lines in that column.`
                : `Items 31, 32, and 33 print in separate columns. Each column holds ${C3_OTHER_CAPACITY} lines on C3. When one column is full, only that column continues on C11. A blank column prints N/A. A column with entries prints those lines and then ***NOTHING FOLLOWS*** on the next line of that column only.`}
            </p>
          </div>
          <InfoList sheet={infoSheet} number="31" title="Special skills and hobbies" rowLabel="Skill or hobby" value={data.other.skills} onChange={(value) => setInfo("skills", value)} />
          <InfoList sheet={infoSheet} number="32" title="Non-academic distinctions / recognition (write in full)" rowLabel="Distinction or recognition" value={data.other.distinctions} onChange={(value) => setInfo("distinctions", value)} />
          <InfoList sheet={infoSheet} number="33" title="Membership in association / organization (write in full)" rowLabel="Membership" value={data.other.memberships} onChange={(value) => setInfo("memberships", value)} />
        </>
      ) : null}
      {closing ? (
        <>
      <SectionCard title="Items 34 to 40">
        <div className="space-y-3">
          {QUESTION_FIELDS.map((question) => {
            const answer = data.other[question.key];
            return (
              <fieldset key={question.key} className="rounded-lg border border-stone-200 p-3">
                {question.group ? <p className="mb-2 text-sm font-semibold leading-6 text-[#0c2340]">{question.code.startsWith("34") ? "34. " : "40. "}{question.group}</p> : null}
                <legend className="px-1 text-sm font-semibold text-[#0c2340]">{question.code}</legend>
                <p className="text-sm leading-6 text-slate-700">{question.text}</p>
                <div className="mt-2 flex gap-2">
                  {(["YES", "NO"] as const).map((choice) => (
                    <button key={choice} type="button" onClick={() => patch((draft) => void (draft.other[question.key].answer = choice))} className={`min-h-11 min-w-20 rounded-md border px-3 py-2 text-sm font-semibold ${answer.answer === choice ? "border-[#0c2340] bg-[#0c2340] text-white" : "border-stone-300 bg-white"}`}>
                      {choice === "YES" ? "Yes" : "No"}
                    </button>
                  ))}
                </div>
                {answer.answer === "YES" ? (
                  <div className="mt-3 grid gap-3">
                    <AreaField label={question.yesPrompt} placeholder={question.yesPrompt} value={answer.details} onChange={(value) => patch((draft) => void (draft.other[question.key].details = value))} />
                    {question.key === "q35b" ? (
                      <>
                        <TextField label="Date filed" placeholder="dd/mm/yyyy or Don't know" uppercase={false} value={formatDay(answer.dateFiled || "")} onChange={(value) => patch((draft) => void (draft.other.q35b.dateFiled = storeDay(value)))} />
                        <TextField label="Status of case/s" placeholder="Status or Don't know" value={answer.caseStatus || ""} onChange={(value) => patch((draft) => void (draft.other.q35b.caseStatus = value))} />
                      </>
                    ) : null}
                  </div>
                ) : null}
              </fieldset>
            );
          })}
        </div>
      </SectionCard>
      <SectionCard title="41. References">
        <p className="mb-3 text-sm text-slate-600">Person not related by consanguinity or affinity to the applicant / appointee. Each reference needs a name, an office or residential address, and a contact number and/or email.</p>
        <div className="space-y-4">
          {data.other.references.map((reference, index) => (
            <div key={index} className="grid gap-3 md:grid-cols-3">
              <TextField label={`Reference ${index + 1} name`} placeholder="Full name" value={reference.name} onChange={(value) => patch((draft) => void (draft.other.references[index].name = value))} />
              <TextField label="Office / residential address" placeholder="Office or home address" value={reference.address} onChange={(value) => patch((draft) => void (draft.other.references[index].address = value))} />
              <TextField label="Contact no. and/or email" placeholder="09XXXXXXXXX or name@email.com" uppercase={false} value={reference.telephone} onChange={(value) => patch((draft) => void (draft.other.references[index].telephone = value))} />
            </div>
          ))}
        </div>
      </SectionCard>
      <SectionCard title="42. Declaration, ID, and photo" highlight={updateMode}>
        <p className="mb-3 text-sm leading-6 text-slate-600">Government issued ID (passport, GSIS, SSS, PRC, driver&apos;s license, and others). Indicate the ID number and the date of issuance. The signature, right thumbmark, and person administering the oath are signed on the printed sheet.</p>
        <div className="grid gap-3 md:grid-cols-3">
          <TextField label="Government issued ID" placeholder="Driver's license" value={data.other.govtId} onChange={(value) => patch((draft) => void (draft.other.govtId = value))} />
          <TextField label="ID / license / passport no." value={data.other.govtIdNo} onChange={(value) => patch((draft) => void (draft.other.govtIdNo = value))} />
          <TextField label="Date / place of issuance" placeholder="31/08/2022" value={data.other.govtIdIssuance} onChange={(value) => patch((draft) => void (draft.other.govtIdIssuance = value))} />
          <TextField label="Date accomplished" type="date" uppercase={false} highlight={updateMode} value={data.dateAccomplished} onChange={(value) => patch((draft) => void (draft.dateAccomplished = value))} hint="dd/mm/yyyy" />
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-4">
          {data.other.photoDataUrl ? <img src={data.other.photoDataUrl} alt="Passport photo preview" className="h-28 w-24 rounded border object-cover" /> : <div className="flex h-28 w-24 items-center justify-center rounded border border-dashed text-center text-[11px] text-slate-500">Passport photo</div>}
          <label className="text-sm font-semibold text-[#0c2340]">
            Upload passport photo
            <span className="mt-1 block font-normal text-slate-600">Passport-sized unfiltered digital picture taken within the last 6 months, 4.5 cm x 3.5 cm.</span>
            <input className="mt-1 block text-sm font-normal text-slate-600" type="file" accept="image/*" onChange={async (event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              const photo = await compressPhoto(file);
              patch((draft) => void (draft.other.photoDataUrl = photo));
            }} />
          </label>
          {data.other.photoDataUrl ? <button type="button" className="text-sm text-slate-500" onClick={() => patch((draft) => void (draft.other.photoDataUrl = null))}>Remove photo</button> : null}
        </div>
        <label className="mt-4 flex items-start gap-2 text-sm leading-6 text-slate-800">
          <input className="mt-1" type="checkbox" checked={data.other.certified} onChange={(event) => patch((draft) => void (draft.other.certified = event.target.checked))} />
          <span>I declare under oath that I have personally accomplished this Personal Data Sheet which is a true, correct, and complete statement pursuant to the provisions of pertinent laws, rules, and regulations of the Republic of the Philippines. I authorize the agency head/authorized representative to verify/validate the contents stated herein. I agree that any misrepresentation made in this document and its attachments shall cause the filing of administrative/criminal case/s against me.</span>
        </label>
      </SectionCard>
        </>
      ) : null}
    </div>
  );
}
