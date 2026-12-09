"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { EducationSection, FamilySection, PersonalSection } from "@/components/form/identity";
import { EligibilitySection, LearningSection, VoluntarySection, WorkSection } from "@/components/form/history";
import { OtherSection } from "@/components/form/other";
import { primaryButton, quietButton, secondaryButton } from "@/components/form/controls";
import { coercePds } from "@/lib/coerce";
import { emptyPds } from "@/lib/defaults";
import { isSample, samplePds } from "@/lib/sample";
import { sortPds } from "@/lib/sort";
import type { Client, PdsData, PdsRecord, QueueTicket } from "@/lib/types";
import { collectWarnings, stepIssues, validateReady } from "@/lib/validate";
import { C1_CHILD_CAPACITY, C2_ELIGIBILITY_CAPACITY, C2_WORK_CAPACITY, C3_LEARNING_CAPACITY, C3_OTHER_CAPACITY, C3_VOLUNTARY_CAPACITY, infoLineCount, printableEligibility, printableLearning, printableVoluntary, printableWork } from "@/lib/sheets";

const STEPS = ["Personal", "Family", "Education", "Eligibility", "Work", "Learning", "Voluntary", "Other"];
const PAGES = [
  { label: "C1", hint: "Personal, family, and education" },
  { label: "C2", hint: "Eligibility and work" },
  { label: "C3", hint: "Training, voluntary work, and other information" },
  { label: "C4", hint: "Questions, references, and ID" },
];

type Bundle = { ticket: QueueTicket; client: Client | null; record: PdsRecord | null };
type Conflict = { referenceCode?: string; error?: string };

function storageKey(ticketId: string) {
  return `pds-draft:${ticketId}`;
}

export function TicketWorkspace({ ticketId, variant }: { ticketId: string; variant: "wizard" | "rapid" }) {
  const router = useRouter();
  const [bundle, setBundle] = useState<Bundle | null>(null);
  const [data, setData] = useState<PdsData>(emptyPds());
  const [ready, setReady] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [step, setStep] = useState(0);
  const [page, setPage] = useState(0);
  const [cleared, setCleared] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [loadError, setLoadError] = useState("");
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [conflict, setConflict] = useState<Conflict | null>(null);
  const [restored, setRestored] = useState(false);
  const dataRef = useRef(data);
  dataRef.current = data;

  useEffect(() => {
    let cancel = false;
    (async () => {
      const response = await fetch(`/api/tickets/${ticketId}`, { cache: "no-store" });
      const body = (await response.json()) as Bundle & { error?: string };
      if (!response.ok) {
        const saved = sessionStorage.getItem(`pds-bundle-${ticketId}`);
        if (saved) {
          let restored: Bundle;
          try {
            restored = JSON.parse(saved) as Bundle;
          } catch {
            if (!cancel) setLoadError(body.error || "This ticket could not be opened.");
            return;
          }
          const repaired = await fetch(`/api/tickets/${ticketId}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "ensure", bundle: restored }),
          });
          const repairedBody = (await repaired.json()) as Bundle & { error?: string };
          if (!cancel && repaired.ok) {
            sessionStorage.setItem(`pds-bundle-${ticketId}`, JSON.stringify(repairedBody));
            setBundle(repairedBody);
            setData(coercePds(repairedBody.record?.data || emptyPds()));
            setReady(true);
            return;
          }
          if (!cancel) {
            setBundle(restored);
            setData(coercePds(restored.record?.data || emptyPds()));
            setReady(true);
          }
          return;
        }
        if (!cancel) setLoadError(body.error || "This ticket could not be opened.");
        return;
      }
      sessionStorage.setItem(`pds-bundle-${ticketId}`, JSON.stringify(body));
      const raw = localStorage.getItem(storageKey(ticketId));
      let local: { data?: unknown; updatedAt?: string } | null = null;
      if (raw) {
        try {
          local = JSON.parse(raw) as { data?: unknown; updatedAt?: string };
        } catch {
          local = null;
        }
      }
      const serverAt = body.record?.updatedAt || "";
      const useLocal = Boolean(local?.updatedAt && local.updatedAt > serverAt);
      if (cancel) return;
      setBundle(body);
      setData(coercePds(useLocal ? local?.data : body.record?.data || emptyPds()));
      setDirty(useLocal);
      setRestored(useLocal);
      setReady(true);
      if (variant === "wizard" && body.ticket.status !== "IN_PROGRESS") {
        router.replace(`/kiosk/done?ticket=${ticketId}`);
      }
    })();
    return () => {
      cancel = true;
    };
  }, [router, ticketId, variant]);

  const persist = useCallback(async (snapshot: PdsData) => {
    setSaveState("saving");
    try {
      const response = await fetch(`/api/tickets/${ticketId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data: snapshot }),
      });
      const body = await response.json();
      if (response.status === 409) {
        setConflict(body);
        setSaveState("error");
        return false;
      }
      if (!response.ok) throw new Error(body.error || "Save failed");
      setBundle((current) => (current ? { ...current, ...body } : body));
      if (dataRef.current === snapshot) setDirty(false);
      setSaveState("saved");
      return true;
    } catch {
      setSaveState("error");
      return false;
    }
  }, [ticketId]);

  useEffect(() => {
    if (!ready || !dirty) return;
    localStorage.setItem(storageKey(ticketId), JSON.stringify({ data, updatedAt: new Date().toISOString() }));
  }, [data, dirty, ready, ticketId]);

  useEffect(() => {
    if (!ready || !dirty || conflict) return;
    const snapshot = data;
    const timer = setTimeout(() => void persist(snapshot), 700);
    return () => clearTimeout(timer);
  }, [conflict, data, dirty, persist, ready]);

  useEffect(() => {
    if (saveState !== "error" || !dirty || conflict) return;
    const timer = setTimeout(() => void persist(dataRef.current), 4000);
    return () => clearTimeout(timer);
  }, [conflict, dirty, persist, saveState]);

  function patch(fn: (draft: PdsData) => void) {
    setData((current) => {
      const next = structuredClone(current);
      fn(next);
      return next;
    });
    setDirty(true);
    setConflict(null);
    setCleared(false);
    setErrors([]);
  }

  const warnings = collectWarnings(data);
  const updateMode = bundle?.ticket.intakeMode === "UPDATE";
  const sectionProps = { data, patch, warnings, updateMode };

  async function startUpdate() {
    const response = await fetch("/api/clients", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "start-update",
        firstName: data.personal.firstName,
        surname: data.personal.surname,
        dateOfBirth: data.personal.dateOfBirth,
        fromTicketId: ticketId,
        consent: true,
      }),
    });
    const body = await response.json();
    if (!response.ok) {
      setErrors([body.error || "The existing record could not be opened."]);
      return;
    }
    sessionStorage.setItem("pds-active-ticket", body.ticket.id);
    localStorage.removeItem(storageKey(ticketId));
    router.replace(variant === "wizard" ? `/kiosk/form?ticket=${body.ticket.id}` : `/staff/assisted?ticket=${body.ticket.id}`);
  }

  async function submitWizard() {
    const result = validateReady(data);
    if (result.errors.length) {
      setErrors(result.errors);
      return;
    }
    const saved = await persist(data);
    if (!saved) return;
    const response = await fetch(`/api/tickets/${ticketId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "submit" }),
    });
    const body = await response.json();
    if (!response.ok) {
      setErrors(body.errors || [body.error || "The form could not be submitted."]);
      return;
    }
    localStorage.removeItem(storageKey(ticketId));
    sessionStorage.removeItem("pds-active-ticket");
    router.push(`/kiosk/done?ticket=${ticketId}`);
  }

  function nextStep() {
    const issues = stepIssues(data, step);
    const stepWarnings = warnings.filter((warning) => warning.path.startsWith(["personal", "family", "education", "eligibility", "workExperience", "voluntaryWork", "learningDevelopment", "other"][step] === "workExperience" ? "work" : ["personal", "family", "education", "eligibility", "work", "voluntary", "learning", "other"][step]));
    if (issues.length || (stepWarnings.length && !data.other.abbreviationsAcknowledged)) {
      setErrors(issues.length ? issues : ["Spell out the highlighted names, or acknowledge the warning."]);
      return;
    }
    setErrors([]);
    setStep((current) => Math.min(7, current + 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function openPreview() {
    const sorted = sortPds(dataRef.current);
    setData(sorted);
    dataRef.current = sorted;
    const saved = await persist(sorted);
    if (!saved) {
      if (!conflict) setErrors(["Save the draft before opening the preview. The answers are still on this device."]);
      return;
    }
    if (bundle && (bundle.ticket.status === "IN_PROGRESS" || bundle.ticket.status === "WAITING_REVIEW")) {
      await fetch(`/api/tickets/${ticketId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "status", status: "VERIFYING" }),
      });
    }
    const missing = validateReady(dataRef.current).errors;
    if (missing.length) {
      setErrors(missing);
      return;
    }
    router.push(`/staff/review/${ticketId}`);
  }

  async function discard() {
    await fetch(`/api/tickets/${ticketId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "discard" }),
    });
    localStorage.removeItem(storageKey(ticketId));
    sessionStorage.removeItem("pds-active-ticket");
    router.push(variant === "wizard" ? "/kiosk" : "/staff/import");
  }

  function checkForm() {
    const missing = validateReady(data).errors;
    if (missing.length) {
      setCleared(false);
      setErrors(missing);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    setErrors([]);
    setCleared(true);
  }

  if (loadError) return <p className="p-6 text-sm text-red-700">{loadError}</p>;
  if (!ready || !bundle) return <p className="p-6 text-sm text-slate-600">Opening the form…</p>;

  const saveLabel = conflict
    ? "This name and birthdate already has a PDS."
    : saveState === "saving"
      ? "Saving…"
      : saveState === "error"
        ? "Saved on this device. The counter will catch up when the connection returns."
        : saveState === "saved"
          ? "Saved"
          : restored
            ? "Restored the draft on this device."
            : "Draft stays on this device while you type.";

  const sections = [
    <PersonalSection key="personal" {...sectionProps} />,
    <FamilySection key="family" {...sectionProps} />,
    <EducationSection key="education" {...sectionProps} />,
    <EligibilitySection key="eligibility" {...sectionProps} />,
    <WorkSection key="work" {...sectionProps} />,
    <LearningSection key="learning" {...sectionProps} />,
    <VoluntarySection key="voluntary" {...sectionProps} />,
    <OtherSection key="other" {...sectionProps} />,
  ];

  const learningContinues = !data.learningNa && printableLearning(data.learningDevelopment).length > C3_LEARNING_CAPACITY;
  const workContinues = !data.workNa && printableWork(data.workExperience).length > C2_WORK_CAPACITY;
  const familyContinues = (!data.family.spouseNa && (data.family.spouses?.length || 0) > 1) || (!data.family.childrenNa && data.family.children.length > C1_CHILD_CAPACITY);
  const educationContinues = (data.education.additional?.length || 0) > 0;
  const eligibilityContinues = !data.eligibilityNa && printableEligibility(data.eligibility).length > C2_ELIGIBILITY_CAPACITY;
  const voluntaryContinues = !data.voluntaryNa && printableVoluntary(data.voluntaryWork).length > C3_VOLUNTARY_CAPACITY;
  const otherContinues = [data.other.skills, data.other.distinctions, data.other.memberships].some((value) => infoLineCount(value) > C3_OTHER_CAPACITY);
  const pages = [
    [sections[0], <FamilySection key="family-c1" sheet="c1" {...sectionProps} />, <EducationSection key="education-c1" sheet="c1" {...sectionProps} />],
    [<EligibilitySection key="eligibility-c2" sheet="c2" {...sectionProps} />, <WorkSection key="work-c2" sheet="c2" {...sectionProps} />],
    [<LearningSection key="learning-c3" sheet="c3" {...sectionProps} />, <VoluntarySection key="voluntary-c3" sheet="c3" {...sectionProps} />, <OtherSection key="info" part="info" {...sectionProps} />],
    [<OtherSection key="closing" part="closing" {...sectionProps} />],
    ...(learningContinues ? [[<LearningSection key="learning-c5" sheet="c5" {...sectionProps} />]] : []),
    ...(workContinues ? [[<WorkSection key="work-c6" sheet="c6" {...sectionProps} />]] : []),
    ...(familyContinues ? [[<FamilySection key="family-c7" sheet="c7" {...sectionProps} />]] : []),
    ...(educationContinues ? [[<EducationSection key="education-c8" sheet="c8" {...sectionProps} />]] : []),
    ...(eligibilityContinues ? [[<EligibilitySection key="eligibility-c9" sheet="c9" {...sectionProps} />]] : []),
    ...(voluntaryContinues ? [[<VoluntarySection key="voluntary-c10" sheet="c10" {...sectionProps} />]] : []),
    ...(otherContinues ? [[<OtherSection key="other-c11" part="c11" {...sectionProps} />]] : []),
  ];
  const pageButtons = [
    ...PAGES,
    ...(learningContinues ? [{ label: "C5", hint: "Learning and development continuation" }] : []),
    ...(workContinues ? [{ label: "C6", hint: "Work experience continuation" }] : []),
    ...(familyContinues ? [{ label: "C7", hint: "Family background continuation" }] : []),
    ...(educationContinues ? [{ label: "C8", hint: "Educational background continuation" }] : []),
    ...(eligibilityContinues ? [{ label: "C9", hint: "Civil service eligibility continuation" }] : []),
    ...(voluntaryContinues ? [{ label: "C10", hint: "Voluntary work continuation" }] : []),
    ...(otherContinues ? [{ label: "C11", hint: "Other information continuation" }] : []),
  ];
  const safePage = Math.min(page, pages.length - 1);

  function showPage(index: number) {
    if (index === safePage) return;
    setPage(index);
    setErrors([]);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <form autoComplete="off" onSubmit={(event) => event.preventDefault()} className="mx-auto max-w-5xl px-4 py-6">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-amber-700">{bundle.ticket.intakeMode === "UPDATE" ? "Update" : bundle.ticket.intakeMode === "ASSISTED" ? "Assisted" : "Self-service"}</p>
          <h1 className="font-serif text-4xl text-[#0c2340]">{bundle.ticket.ticketNumber}</h1>
          <p className="text-sm text-slate-600">{bundle.client?.referenceCode || "Reference code appears after the name and birthdate are saved."}</p>
        </div>
        <button type="button" onClick={() => void discard()} className={quietButton}>Discard draft</button>
      </div>
      {isSample(data) ? <p className="mb-4 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950">Sample data is loaded. Replace it before printing a real PDS.</p> : null}
      {bundle.ticket.intakeMode === "UPDATE" ? <p className="mb-4 rounded-md border border-sky-200 bg-sky-50 px-3 py-2 text-sm text-sky-950">Previous PDS retrieved. Change what the client needs, then use Check. Preview opens when the whole form is complete.</p> : null}
      {variant === "wizard" ? (
        <ol className="mb-4 flex gap-2 overflow-x-auto text-xs font-semibold text-slate-500">
          {STEPS.map((label, index) => (
            <li key={label} className={`whitespace-nowrap rounded-full px-2.5 py-1 ${index === step ? "bg-[#0c2340] text-white" : "bg-white"}`}>{index + 1}. {label}</li>
          ))}
        </ol>
      ) : (
        <div className="sticky top-0 z-20 -mx-4 mb-4 border-b border-stone-200 bg-[#f3efe6]/95 px-4 py-3 backdrop-blur">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {pageButtons.map((item, index) => (
              <button key={item.label} type="button" onClick={() => showPage(index)} className={`rounded-lg border px-3 py-2 text-left ${index === safePage ? "border-[#0c2340] bg-[#0c2340] text-white" : "border-stone-300 bg-white text-[#0c2340]"}`}>
                <span className="block text-sm font-semibold">{item.label}</span>
                <span className={`mt-0.5 block text-[11px] leading-4 ${index === safePage ? "text-white/80" : "text-slate-500"}`}>{item.hint}</span>
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-slate-500">C1 to C4 stay open. Check reads the whole form. Preview appears when every required field is complete.</p>
        </div>
      )}
      {errors.length ? (
        <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          <p className="font-semibold">Finish the form first</p>
          <ul className="mt-1 list-disc pl-5">
            {errors.slice(0, 12).map((error) => <li key={error}>{error}</li>)}
          </ul>
        </div>
      ) : null}
      {conflict ? (
        <div className="mb-4 rounded-md border border-amber-300 bg-amber-50 px-3 py-3 text-sm text-amber-950">
          <p>A record already exists for this name and birthdate{conflict.referenceCode ? ` (${conflict.referenceCode})` : ""}. Update that record instead of creating a second client. The previous version stays on file.</p>
          <button type="button" className={`${primaryButton} mt-3`} onClick={() => void startUpdate()}>Update the existing PDS</button>
        </div>
      ) : null}
      {warnings.length ? (
        <label className="mb-4 flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950">
          <input type="checkbox" className="mt-1" checked={data.other.abbreviationsAcknowledged} onChange={(event) => patch((draft) => void (draft.other.abbreviationsAcknowledged = event.target.checked))} />
          <span>I reviewed the name warnings. The printed school, sponsor, and mother&apos;s maiden name are correct.</span>
        </label>
      ) : null}
      <div className="space-y-4">{variant === "wizard" ? sections[step] : pages[safePage]}</div>
      {variant === "rapid" && cleared ? (
        <p className="mt-4 text-sm text-slate-600">The form is complete. Preview opens the official pages. From there you can print, or save the PDF and Excel workbook to this device.</p>
      ) : null}
      <div className="sticky bottom-0 z-10 mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 bg-[#f3efe6]/95 py-3 backdrop-blur">
        {variant === "wizard" ? (
          <>
            <p className="text-sm text-slate-600">{saveLabel}</p>
            <div className="flex gap-2">
              <button type="button" className={secondaryButton} disabled={step === 0} onClick={() => setStep((current) => Math.max(0, current - 1))}>Back</button>
              {step < 7 ? <button type="button" className={primaryButton} onClick={nextStep}>Next</button> : <button type="button" className={primaryButton} onClick={() => void submitWizard()}>Submit to counter</button>}
            </div>
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <p className="mr-1 text-sm text-slate-600">{saveLabel}</p>
              <button type="button" className={secondaryButton} onClick={() => patch((draft) => Object.assign(draft, sortPds(draft)))}>Sort latest first</button>
              <button type="button" className={secondaryButton} onClick={() => patch((draft) => Object.assign(draft, samplePds()))}>Load sample</button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {safePage > 0 ? <button type="button" className={secondaryButton} onClick={() => showPage(safePage - 1)}>Previous page</button> : null}
              <button type="button" className={primaryButton} onClick={checkForm}>Check</button>
              {cleared ? <button type="button" className={primaryButton} onClick={() => void openPreview()}>Preview</button> : null}
            </div>
          </>
        )}
      </div>
    </form>
  );
}
