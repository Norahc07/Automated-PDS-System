"use client";

import { AGENCIES, APPOINTMENTS, LD_TYPES } from "@/lib/catalog";
import { addCurrentPosition, canonicalGrade, canonicalSalary, emptyEligibility, emptyLearning, emptyVoluntary, emptyWork, setEligibilityNa, setLearningNa, setVoluntaryNa, setWorkNa } from "@/lib/defaults";
import { warningMessage } from "@/lib/warnings";
import { NaToggle, SectionCard, SelectField, TextField, AreaField, secondaryButton } from "@/components/form/controls";
import { sortPds } from "@/lib/sort";
import { C10_VOLUNTARY_CAPACITY, C2_ELIGIBILITY_CAPACITY, C2_WORK_CAPACITY, C3_LEARNING_CAPACITY, C3_VOLUNTARY_CAPACITY, C5_LEARNING_CAPACITY, C6_WORK_CAPACITY, C9_ELIGIBILITY_CAPACITY, ELIGIBILITY_CAPACITY, LEARNING_CAPACITY, VOLUNTARY_CAPACITY, WORK_CAPACITY, printableEligibility, printableLearning, printableVoluntary, printableWork } from "@/lib/sheets";
import type { SectionProps } from "@/components/form/identity";

function removeOrBlank<T>(rows: T[], index: number, blank: T) {
  const next = rows.filter((_, item) => item !== index);
  return next.length ? next : [blank];
}

function AddRow({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className={`${secondaryButton} mb-3`} onClick={onClick}>
      {label}
    </button>
  );
}

export function EligibilitySection({ data, patch, sheet = "all" }: SectionProps & { sheet?: "all" | "c2" | "c9" }) {
  const ordered = printableEligibility(data.eligibility);
  const onC2 = new Set(ordered.slice(0, C2_ELIGIBILITY_CAPACITY).map((item) => item.index));
  const onC9 = new Set(ordered.slice(C2_ELIGIBILITY_CAPACITY).map((item) => item.index));
  const visible = data.eligibility
    .map((row, index) => ({ row, index }))
    .filter(({ index }) => {
      if (sheet === "all") return true;
      if (sheet === "c9") return onC9.has(index);
      return onC2.has(index) || (!onC2.has(index) && !onC9.has(index));
    });
  const overflow = onC9.size;
  const addEligibility = () => patch((draft) => {
    if (draft.eligibility.length >= ELIGIBILITY_CAPACITY) return;
    draft.eligibilityNa = false;
    if (sheet === "c9") draft.eligibility.push(emptyEligibility());
    else draft.eligibility.unshift(emptyEligibility());
  });
  return (
    <SectionCard
      id={sheet === "c9" ? "eligibility-c9" : "eligibility"}
      title={sheet === "c9" ? "C9. Civil service eligibility (continuation)" : "IV. Civil service eligibility — 27."}
      highlight={false}
      action={sheet === "c9" ? undefined : <NaToggle on={data.eligibilityNa} label="Not applicable — fill section with N/A" onToggle={() => patch((draft) => setEligibilityNa(draft, !draft.eligibilityNa))} />}
    >
      <p className="mb-3 text-sm text-slate-600">
        {sheet === "c9"
          ? `These eligibilities continue after the ${C2_ELIGIBILITY_CAPACITY} rows on C2. C9 holds ${C9_ELIGIBILITY_CAPACITY} more rows. After the last entry, the printed sheet adds ***NOTHING FOLLOWS***.`
          : `Career service, board or bar, CES, CSEE, barangay eligibility, or a driver's license. Rating can be N/A. C2 holds ${C2_ELIGIBILITY_CAPACITY} rows. When those rows are full, the rest print on C9. After the last entry, the printed sheet adds ***NOTHING FOLLOWS***.`}
      </p>
      {data.eligibilityNa ? null : <AddRow label={sheet === "c9" ? "Add a continuation row" : "Add eligibility row"} onClick={addEligibility} />}
      <div className="space-y-4">
        {visible.map(({ row, index }) => (
          <div key={index} className="grid gap-3 rounded-lg border border-stone-200 p-3 md:grid-cols-3">
            <div className="md:col-span-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#0c2340]">{(() => { const place = ordered.findIndex((item) => item.index === index); if (place >= C2_ELIGIBILITY_CAPACITY) return `C9 row ${place - C2_ELIGIBILITY_CAPACITY + 1}`; if (place >= 0) return `Eligibility row ${place + 1}`; return "New eligibility row"; })()}</h3>
              <button type="button" className="text-sm text-slate-500" onClick={() => patch((draft) => void (draft.eligibility = removeOrBlank(draft.eligibility, index, emptyEligibility())))}>Remove</button>
            </div>
            <div className="md:col-span-3">
              <TextField disabled={data.eligibilityNa} label="Career service / RA 1080 (board / bar) under special laws / CES / CSEE / barangay eligibility / driver's license" placeholder="Driver's license" value={row.title} onChange={(value) => patch((draft) => void (draft.eligibility[index].title = value))} />
            </div>
            <TextField disabled={data.eligibilityNa} label="Rating (if applicable)" placeholder="N/A" uppercase={false} value={row.rating} onChange={(value) => patch((draft) => void (draft.eligibility[index].rating = value))} />
            <TextField disabled={data.eligibilityNa} label="Date of examination / conferment" type="date" uppercase={false} value={data.eligibilityNa ? "N/A" : row.examDate} onChange={(value) => patch((draft) => void (draft.eligibility[index].examDate = value))} />
            <TextField disabled={data.eligibilityNa} label="Place of examination / conferment" value={row.place} onChange={(value) => patch((draft) => void (draft.eligibility[index].place = value))} />
            <div className="md:col-span-3 text-[11px] font-semibold uppercase tracking-wide text-slate-500">License (if applicable)</div>
            <TextField disabled={data.eligibilityNa} label="Number" value={row.licenseNo} onChange={(value) => patch((draft) => void (draft.eligibility[index].licenseNo = value))} />
            <TextField disabled={data.eligibilityNa} label="Date of validity" type="date" uppercase={false} value={data.eligibilityNa ? "N/A" : row.validity} onChange={(value) => patch((draft) => void (draft.eligibility[index].validity = value))} />
          </div>
        ))}
      </div>
      {sheet === "c2" && overflow > 0 ? <p className="mt-3 text-sm text-slate-600">{overflow} more {overflow === 1 ? "eligibility continues" : "eligibilities continue"} on C9.</p> : null}
    </SectionCard>
  );
}

export function WorkSection({ data, patch, updateMode, sheet = "all" }: SectionProps & { sheet?: "all" | "c2" | "c6" }) {
  const ordered = printableWork(data.workExperience);
  const onC2 = new Set(ordered.slice(0, C2_WORK_CAPACITY).map((item) => item.index));
  const onC6 = new Set(ordered.slice(C2_WORK_CAPACITY).map((item) => item.index));
  const visible = data.workExperience
    .map((row, index) => ({ row, index }))
    .filter(({ index }) => {
      if (sheet === "all") return true;
      if (sheet === "c6") return onC6.has(index);
      return onC2.has(index) || (!onC2.has(index) && !onC6.has(index));
    })
    .sort((a, b) => {
      if (sheet === "all") return a.index - b.index;
      const rank = (index: number) => (onC6.has(index) ? 2 : onC2.has(index) ? 1 : 0);
      return rank(a.index) - rank(b.index) || ordered.findIndex((item) => item.index === a.index) - ordered.findIndex((item) => item.index === b.index);
    });
  const overflow = onC6.size;
  const addWork = () => patch((draft) => {
    if (draft.workExperience.length >= WORK_CAPACITY) return;
    draft.workNa = false;
    if (sheet === "c6") draft.workExperience.push(emptyWork());
    else draft.workExperience.unshift(emptyWork());
  });
  return (
    <SectionCard
      id={sheet === "c6" ? "work-c6" : "work"}
      title={sheet === "c6" ? "C6. Work experience (continuation)" : "V. Work experience — 28."}
      highlight={updateMode}
      action={sheet === "c6" ? undefined : <NaToggle on={data.workNa} label="Not applicable — fill section with N/A" onToggle={() => patch((draft) => setWorkNa(draft, !draft.workNa))} />}
    >
      <datalist id="agencies">{AGENCIES.map((agency) => <option key={agency} value={agency} />)}</datalist>
      <datalist id="appointments">{APPOINTMENTS.map((item) => <option key={item} value={item} />)}</datalist>
      {updateMode && sheet !== "c6" ? (
        <button type="button" className="mb-4 rounded-md bg-amber-100 px-3 py-2 text-sm font-semibold text-amber-950" onClick={() => patch((draft) => addCurrentPosition(draft))}>
          Add new current position
        </button>
      ) : null}
      <p className="mb-3 text-sm text-slate-600">
        {sheet === "c6"
          ? `These jobs continue after the ${C2_WORK_CAPACITY} positions on C2. C6 holds ${C6_WORK_CAPACITY} more positions. The present job stays first. After the last job, the printed sheet adds ***NOTHING FOLLOWS***.`
          : `Include private employment. Start from your recent work. Description of duties should be indicated in the attached Work Experience Sheet. C2 holds ${C2_WORK_CAPACITY} positions. When those rows are full, the rest print on C6. After the last job, the printed sheet adds ***NOTHING FOLLOWS***.`}
      </p>
      {data.workNa ? null : <AddRow label={sheet === "c6" ? "Add a continuation row" : "Add work experience row"} onClick={addWork} />}
      <div className="space-y-4">
        {visible.map(({ row, index }) => (
          <div key={index} className="rounded-lg border border-stone-200 p-3">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#0c2340]">{(() => { const place = ordered.findIndex((item) => item.index === index); if (place >= C2_WORK_CAPACITY) return `C6 row ${place - C2_WORK_CAPACITY + 1}`; if (place >= 0) return `Work row ${place + 1}`; return "New work row"; })()}</h3>
              <button type="button" className="text-sm text-slate-500" onClick={() => patch((draft) => void (draft.workExperience = removeOrBlank(draft.workExperience, index, emptyWork())))}>Remove</button>
            </div>
            <div className="grid gap-3 md:grid-cols-4">
              <TextField disabled={data.workNa} label="Inclusive dates — from (dd/mm/yyyy)" type="date" uppercase={false} value={data.workNa ? "N/A" : row.from} onChange={(value) => patch((draft) => void (draft.workExperience[index].from = value))} />
              {row.to === "PRESENT" || data.workNa ? (
                <TextField disabled label="Inclusive dates — to (dd/mm/yyyy)" value={data.workNa ? "N/A" : "PRESENT"} onChange={() => undefined} />
              ) : (
                <TextField label="Inclusive dates — to (dd/mm/yyyy)" type="date" uppercase={false} highlight={updateMode && !row.to} value={row.to} onChange={(value) => patch((draft) => void (draft.workExperience[index].to = value))} hint={updateMode && !row.to ? "Enter the end date of the previous job." : undefined} />
              )}
              <label className="mt-6 flex items-center gap-2 text-sm">
                <input type="checkbox" disabled={data.workNa} checked={row.to === "PRESENT"} onChange={(event) => patch((draft) => { draft.workExperience[index].to = event.target.checked ? "PRESENT" : ""; draft.workExperience = sortPds(draft).workExperience; })} />
                Present
              </label>
              <div className="md:col-span-4">
                <TextField disabled={data.workNa} label="Position title (write in full / do not abbreviate)" value={row.position} onChange={(value) => patch((draft) => void (draft.workExperience[index].position = value))} />
              </div>
              <div className="md:col-span-4">
                <TextField disabled={data.workNa} list="agencies" label="Department / agency / office / company (write in full / do not abbreviate)" value={row.office} onChange={(value) => patch((draft) => void (draft.workExperience[index].office = value))} />
              </div>
              <TextField disabled={data.workNa} label="Monthly salary" placeholder="10000 or N/A" uppercase={false} value={row.monthlySalary} transform={canonicalSalary} onChange={(value) => patch((draft) => void (draft.workExperience[index].monthlySalary = value))} hint="Prints as ₱10,000.00. Use N/A when there is no salary." />
              <TextField disabled={data.workNa} label="Salary / job / pay grade and step (format 00-0)" placeholder="11-1 or N/A" value={row.salaryGrade} transform={canonicalGrade} onChange={(value) => patch((draft) => void (draft.workExperience[index].salaryGrade = value))} hint="Format 00-0, such as 11-1. Use N/A for private-sector work." />
              <TextField disabled={data.workNa} list="appointments" label="Status of appointment" placeholder="Contract of service" value={row.appointmentStatus} onChange={(value) => patch((draft) => void (draft.workExperience[index].appointmentStatus = value))} />
              <SelectField disabled={data.workNa} label="Gov't service (Y/N)" value={row.govtService} onChange={(value) => patch((draft) => void (draft.workExperience[index].govtService = value as "Y" | "N" | ""))} options={[{ value: "", label: "Select" }, { value: "Y", label: "Y" }, { value: "N", label: "N" }]} />
              <div className="md:col-span-2">
                <TextField disabled={data.workNa} label="Immediate supervisor" value={row.supervisor} onChange={(value) => patch((draft) => void (draft.workExperience[index].supervisor = value))} />
              </div>
              <div className="md:col-span-4">
                <AreaField disabled={data.workNa} label="Accomplished duties and responsibilities" hint="Used on the Work Experience Sheet." value={row.duties} onChange={(value) => patch((draft) => void (draft.workExperience[index].duties = value))} />
              </div>
            </div>
          </div>
        ))}
      </div>
      {sheet === "c2" && overflow > 0 ? <p className="mt-3 text-sm text-slate-600">{overflow} more {overflow === 1 ? "position continues" : "positions continue"} on C6.</p> : null}
    </SectionCard>
  );
}

export function VoluntarySection({ data, patch, sheet = "all" }: SectionProps & { sheet?: "all" | "c3" | "c10" }) {
  const ordered = printableVoluntary(data.voluntaryWork);
  const onC3 = new Set(ordered.slice(0, C3_VOLUNTARY_CAPACITY).map((item) => item.index));
  const onC10 = new Set(ordered.slice(C3_VOLUNTARY_CAPACITY).map((item) => item.index));
  const visible = data.voluntaryWork
    .map((row, index) => ({ row, index }))
    .filter(({ index }) => {
      if (sheet === "all") return true;
      if (sheet === "c10") return onC10.has(index);
      return onC3.has(index) || (!onC3.has(index) && !onC10.has(index));
    })
    .sort((a, b) => {
      if (sheet === "all") return a.index - b.index;
      const rank = (index: number) => (onC10.has(index) ? 2 : onC3.has(index) ? 1 : 0);
      return rank(a.index) - rank(b.index) || ordered.findIndex((item) => item.index === a.index) - ordered.findIndex((item) => item.index === b.index);
    });
  const overflow = onC10.size;
  const addVoluntary = () => patch((draft) => {
    if (draft.voluntaryWork.length >= VOLUNTARY_CAPACITY) return;
    draft.voluntaryNa = false;
    if (sheet === "c10") draft.voluntaryWork.push(emptyVoluntary());
    else draft.voluntaryWork.unshift(emptyVoluntary());
  });
  return (
    <SectionCard
      id={sheet === "c10" ? "voluntary-c10" : "voluntary"}
      title={sheet === "c10" ? "C10. Voluntary work or involvement in civic / non-government / people / voluntary organization/s (continuation)" : "VII. Voluntary work or involvement in civic / non-government / people / voluntary organization/s — 30."}
      action={sheet === "c10" ? undefined : <NaToggle on={data.voluntaryNa} label="Not applicable — fill section with N/A" onToggle={() => patch((draft) => setVoluntaryNa(draft, !draft.voluntaryNa))} />}
    >
      <p className="mb-3 text-sm text-slate-600">
        {sheet === "c10"
          ? `These organizations continue after the ${C3_VOLUNTARY_CAPACITY} rows on C3. C10 holds ${C10_VOLUNTARY_CAPACITY} more rows. The latest involvement stays first. After the last organization, the printed sheet adds ***NOTHING FOLLOWS***.`
          : `C3 holds ${C3_VOLUNTARY_CAPACITY} organizations. When those rows are full, the rest print on C10. No voluntary work prints one N/A row. After one or more organizations, the printed sheet adds ***NOTHING FOLLOWS*** on the next row.`}
      </p>
      {data.voluntaryNa ? null : <AddRow label={sheet === "c10" ? "Add a continuation row" : "Add voluntary work row"} onClick={addVoluntary} />}
      <div className="space-y-4">
        {visible.map(({ row, index }) => (
          <div key={index} className="grid gap-3 rounded-lg border border-stone-200 p-3 md:grid-cols-3">
            <div className="md:col-span-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#0c2340]">{(() => { const place = ordered.findIndex((item) => item.index === index); if (place >= C3_VOLUNTARY_CAPACITY) return `C10 row ${place - C3_VOLUNTARY_CAPACITY + 1}`; if (place >= 0) return `Voluntary row ${place + 1}`; return "New voluntary row"; })()}</h3>
              <button type="button" className="text-sm text-slate-500" onClick={() => patch((draft) => void (draft.voluntaryWork = removeOrBlank(draft.voluntaryWork, index, emptyVoluntary())))}>Remove</button>
            </div>
            <div className="md:col-span-3">
              <TextField disabled={data.voluntaryNa} label="Name and address of organization (write in full)" value={row.org} onChange={(value) => patch((draft) => void (draft.voluntaryWork[index].org = value))} />
            </div>
            <TextField disabled={data.voluntaryNa} label="Inclusive dates — from (dd/mm/yyyy)" type="date" uppercase={false} value={data.voluntaryNa ? "N/A" : row.from} onChange={(value) => patch((draft) => void (draft.voluntaryWork[index].from = value))} />
            <TextField disabled={data.voluntaryNa} label="Inclusive dates — to (dd/mm/yyyy)" type="date" uppercase={false} value={data.voluntaryNa ? "N/A" : row.to} onChange={(value) => patch((draft) => void (draft.voluntaryWork[index].to = value))} />
            <TextField disabled={data.voluntaryNa} label="Number of hours" uppercase={false} value={row.hours} onChange={(value) => patch((draft) => void (draft.voluntaryWork[index].hours = value))} />
            <div className="md:col-span-3">
              <TextField disabled={data.voluntaryNa} label="Position / nature of work" value={row.position} onChange={(value) => patch((draft) => void (draft.voluntaryWork[index].position = value))} />
            </div>
          </div>
        ))}
      </div>
      {sheet === "c3" && overflow > 0 ? <p className="mt-3 text-sm text-slate-600">{overflow} more {overflow === 1 ? "organization continues" : "organizations continue"} on C10.</p> : null}
    </SectionCard>
  );
}

export function LearningSection({ data, patch, warnings, updateMode, sheet = "all" }: SectionProps & { sheet?: "all" | "c3" | "c5" }) {
  const ordered = printableLearning(data.learningDevelopment);
  const onC3 = new Set(ordered.slice(0, C3_LEARNING_CAPACITY).map((item) => item.index));
  const onC5 = new Set(ordered.slice(C3_LEARNING_CAPACITY).map((item) => item.index));
  const visible = data.learningDevelopment
    .map((row, index) => ({ row, index }))
    .filter(({ index }) => {
      if (sheet === "all") return true;
      if (sheet === "c5") return onC5.has(index);
      return onC3.has(index) || (!onC3.has(index) && !onC5.has(index));
    })
    .sort((a, b) => {
      if (sheet === "all") return a.index - b.index;
      const rank = (index: number) => (onC5.has(index) ? 2 : onC3.has(index) ? 1 : 0);
      return rank(a.index) - rank(b.index) || ordered.findIndex((item) => item.index === a.index) - ordered.findIndex((item) => item.index === b.index);
    });
  const overflow = onC5.size;
  const addTraining = () => patch((draft) => {
    if (draft.learningDevelopment.length >= LEARNING_CAPACITY) return;
    draft.learningNa = false;
    if (sheet === "c5") draft.learningDevelopment.push(emptyLearning());
    else draft.learningDevelopment.unshift(emptyLearning());
  });
  return (
    <SectionCard id={sheet === "c5" ? "learning-c5" : "learning"} title={sheet === "c5" ? "C5. Learning and development (L&D) interventions/training programs attended (continuation)" : "VI. Learning and development (L&D) interventions/training programs attended — 29."} highlight={updateMode} action={sheet === "c5" ? undefined : <NaToggle on={data.learningNa} label="Not applicable — fill section with N/A" onToggle={() => patch((draft) => setLearningNa(draft, !draft.learningNa))} />}>
      <p className="mb-3 text-sm text-slate-600">
        {sheet === "c5"
          ? `These rows continue after the ${C3_LEARNING_CAPACITY} programs on C3. C5 holds ${C5_LEARNING_CAPACITY} more programs. After the last one, the printed sheet adds ***NOTHING FOLLOWS***.`
          : `C3 holds ${C3_LEARNING_CAPACITY} programs. When those rows are full, the rest print on C5. No training prints one N/A row. After one or more programs, the printed sheet adds ***NOTHING FOLLOWS*** on the next row.`}
      </p>
      {updateMode && sheet !== "c5" ? (
        <button type="button" className="mb-4 rounded-md bg-amber-100 px-3 py-2 text-sm font-semibold text-amber-950" onClick={addTraining}>
          Add a new training at the top
        </button>
      ) : null}
      {data.learningNa ? null : <AddRow label={sheet === "c5" ? "Add a continuation row" : "Add training row"} onClick={addTraining} />}
      <datalist id="ld-types">{LD_TYPES.map((type) => <option key={type} value={type} />)}</datalist>
      <div className="space-y-4">
        {visible.map(({ row, index }) => (
          <div key={index} className="grid gap-3 rounded-lg border border-stone-200 p-3 md:grid-cols-3">
            <div className="md:col-span-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#0c2340]">{(() => { const place = ordered.findIndex((item) => item.index === index); if (place >= C3_LEARNING_CAPACITY) return `C5 row ${place - C3_LEARNING_CAPACITY + 1}`; if (place >= 0) return `Training row ${place + 1}`; return "New training row"; })()}</h3>
              <button type="button" className="text-sm text-slate-500" onClick={() => patch((draft) => void (draft.learningDevelopment = removeOrBlank(draft.learningDevelopment, index, emptyLearning())))}>Remove</button>
            </div>
            <div className="md:col-span-3">
              <TextField disabled={data.learningNa} label="Title of learning and development interventions/training programs (write in full)" value={row.title} onChange={(value) => patch((draft) => void (draft.learningDevelopment[index].title = value))} />
            </div>
            <TextField disabled={data.learningNa} label="Inclusive dates of attendance — from (dd/mm/yyyy)" type="date" uppercase={false} value={data.learningNa ? "N/A" : row.from} onChange={(value) => patch((draft) => void (draft.learningDevelopment[index].from = value))} />
            <TextField disabled={data.learningNa} label="Inclusive dates of attendance — to (dd/mm/yyyy)" type="date" uppercase={false} value={data.learningNa ? "N/A" : row.to} onChange={(value) => patch((draft) => void (draft.learningDevelopment[index].to = value))} />
            <TextField disabled={data.learningNa} label="Number of hours" uppercase={false} value={row.hours} onChange={(value) => patch((draft) => void (draft.learningDevelopment[index].hours = value))} />
            <TextField disabled={data.learningNa} list="ld-types" label="Type of L&D (managerial / supervisory / technical / etc.)" placeholder="Technical" value={row.type} onChange={(value) => patch((draft) => void (draft.learningDevelopment[index].type = value))} />
            <div className="md:col-span-2">
              <TextField disabled={data.learningNa} list="agencies" label="Conducted / sponsored by (write in full)" warning={warningMessage(warnings, `learningDevelopment.${index}.conductor`)} hint="Spell out the full name of the sponsor." value={row.conductor} onChange={(value) => patch((draft) => void (draft.learningDevelopment[index].conductor = value))} />
            </div>
          </div>
        ))}
      </div>
      {sheet === "c3" && overflow > 0 ? <p className="mt-3 text-sm text-slate-600">{overflow} more {overflow === 1 ? "program continues" : "programs continue"} on C5.</p> : null}
    </SectionCard>
  );
}
