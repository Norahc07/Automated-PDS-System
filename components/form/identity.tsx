"use client";

import { AGENCIES, BLOOD_TYPES, SCHOOLS } from "@/lib/catalog";
import { elementaryDegree, elementaryStarted, emptyEducation, emptyEducationEntry, emptySpouse, setChildrenNa, setSpouseNa, syncPrimarySpouse } from "@/lib/defaults";
import { ageFromIso } from "@/lib/dates";
import type { PdsData } from "@/lib/types";
import { warningMessage } from "@/lib/warnings";
import type { FieldWarning } from "@/lib/types";
import { NaToggle, SectionCard, SelectField, TextField } from "@/components/form/controls";
import { PlaceField, type PlaceChoice } from "@/components/form/place-field";
import { C1_CHILD_CAPACITY, C8_EDUCATION_CAPACITY, C7_FAMILY_CAPACITY, SPOUSE_CAPACITY } from "@/lib/sheets";

function attendanceYear(value: string) {
  const text = value.trim();
  if (!text) return "";
  if (text.toUpperCase() === "N/A" || text.toUpperCase() === "NA") return "N/A";
  const match = text.match(/\d{4}/);
  return match ? match[0] : text;
}

export interface SectionProps {
  data: PdsData;
  patch: (fn: (draft: PdsData) => void) => void;
  warnings: FieldWarning[];
  updateMode: boolean;
}

function applyAddress(patch: SectionProps["patch"], kind: "residential" | "permanent", next: Partial<PdsData["personal"]["residential"]>) {
  patch((draft) => {
    Object.assign(draft.personal[kind], next);
    if (kind === "residential" && draft.personal.sameAddress) draft.personal.permanent = { ...draft.personal.residential };
  });
}

function choosePlace(current: PdsData["personal"]["residential"], place: PlaceChoice) {
  if (place.barangay) return { barangay: place.barangay, city: place.city, province: place.province };
  if (place.city) {
    const sameCity = current.city.toLocaleUpperCase("en-PH") === place.city.toLocaleUpperCase("en-PH");
    return { city: place.city, province: place.province, barangay: sameCity ? current.barangay : "" };
  }
  const sameProvince = current.province.toLocaleUpperCase("en-PH") === place.province.toLocaleUpperCase("en-PH");
  return { province: place.province, city: sameProvince ? current.city : "", barangay: sameProvince ? current.barangay : "" };
}

function AddressGroup({
  title,
  kind,
  data,
  patch,
  highlight,
}: {
  title: string;
  kind: "residential" | "permanent";
  data: PdsData;
  patch: SectionProps["patch"];
  highlight?: boolean;
}) {
  const address = data.personal[kind];
  async function commit(next: Partial<PdsData["personal"]["residential"]>) {
    const current = { ...address, ...next };
    const params = new URLSearchParams({ mode: "resolve", barangay: current.barangay, city: current.city, province: current.province });
    try {
      const response = await fetch(`/api/addresses?${params}`);
      if (!response.ok) {
        applyAddress(patch, kind, next);
        return;
      }
      const resolved = (await response.json()) as { barangay: string; city: string; province: string };
      applyAddress(patch, kind, { ...next, barangay: resolved.barangay, city: resolved.city, province: resolved.province });
    } catch {
      applyAddress(patch, kind, next);
    }
  }
  return (
    <div className="mt-6">
      <h3 className="text-sm font-semibold text-[#0c2340]">{title}</h3>
      {kind === "permanent" ? (
        <label className="mt-3 flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={data.personal.sameAddress}
            onChange={(event) => {
              const on = event.target.checked;
              patch((draft) => {
                draft.personal.sameAddress = on;
                if (on) draft.personal.permanent = { ...draft.personal.residential };
              });
            }}
          />
          Same as residential address
        </label>
      ) : (
        <p className="mt-1 text-sm text-slate-600">Search barangay, city/municipality, or province. A matching place fills the related fields.</p>
      )}
      {kind === "permanent" && data.personal.sameAddress ? null : (
        <div className={`mt-3 grid gap-3 md:grid-cols-2 ${highlight ? "rounded-lg border border-amber-300 bg-amber-50 p-3" : ""}`}>
          <TextField label="House/Block/Lot No." value={address.house} highlight={highlight} onChange={(value) => applyAddress(patch, kind, { house: value })} />
          <TextField label="Street" value={address.street} highlight={highlight} onChange={(value) => applyAddress(patch, kind, { street: value })} />
          <TextField label="Subdivision/Village" value={address.subdivision} highlight={highlight} onChange={(value) => applyAddress(patch, kind, { subdivision: value })} />
          <PlaceField label="Barangay" kind="barangay" value={address.barangay} province={address.province} city={address.city} highlight={highlight} onSelect={(place) => applyAddress(patch, kind, choosePlace(address, place))} onBlurValue={(value) => void commit({ barangay: value })} />
          <PlaceField label="City/Municipality" kind="city" value={address.city} province={address.province} city={address.city} highlight={highlight} onSelect={(place) => applyAddress(patch, kind, choosePlace(address, place))} onBlurValue={(value) => void commit({ city: value })} />
          <PlaceField label="Province" kind="province" value={address.province} province={address.province} city={address.city} highlight={highlight} onSelect={(place) => applyAddress(patch, kind, choosePlace(address, place))} onBlurValue={(value) => void commit({ province: value })} />
          <TextField label="ZIP code" value={address.zip} highlight={highlight} onChange={(value) => applyAddress(patch, kind, { zip: value })} />
        </div>
      )}
    </div>
  );
}

export function PersonalSection({ data, patch, updateMode }: SectionProps) {
  const personal = data.personal;
  const age = ageFromIso(personal.dateOfBirth);
  return (
    <SectionCard id="personal" title="I. Personal information" highlight={updateMode}>
      <div className="grid gap-3 md:grid-cols-4">
        <TextField label="1. Surname" value={personal.surname} onChange={(value) => patch((draft) => void (draft.personal.surname = value))} />
        <TextField label="2. First name" value={personal.firstName} onChange={(value) => patch((draft) => void (draft.personal.firstName = value))} />
        <TextField label="Name extension (JR, SR)" placeholder="JR / SR / III, or N/A" value={personal.nameExtension} onChange={(value) => patch((draft) => void (draft.personal.nameExtension = value))} />
        <TextField label="Middle name" hint="Leave blank if none. Blank prints as N/A." value={personal.middleName} onChange={(value) => patch((draft) => void (draft.personal.middleName = value))} />
        <TextField label="3. Date of birth" type="date" uppercase={false} value={personal.dateOfBirth} onChange={(value) => patch((draft) => void (draft.personal.dateOfBirth = value))} hint={age == null ? "dd/mm/yyyy" : `Age ${age}`} highlight={updateMode} />
        <div className="md:col-span-2">
          <TextField label="4. Place of birth" value={personal.placeOfBirth} onChange={(value) => patch((draft) => void (draft.personal.placeOfBirth = value))} />
        </div>
        <SelectField label="5. Sex at birth" value={personal.sex} onChange={(value) => patch((draft) => void (draft.personal.sex = value as PdsData["personal"]["sex"]))} options={[{ value: "", label: "Select" }, { value: "MALE", label: "Male" }, { value: "FEMALE", label: "Female" }]} />
        <SelectField label="6. Civil status" highlight={updateMode} value={personal.civilStatus} onChange={(value) => patch((draft) => void (draft.personal.civilStatus = value as PdsData["personal"]["civilStatus"]))} options={[{ value: "", label: "Select" }, { value: "SINGLE", label: "Single" }, { value: "MARRIED", label: "Married" }, { value: "WIDOWED", label: "Widowed" }, { value: "SEPARATED", label: "Separated" }, { value: "OTHER", label: "Other" }]} />
        {personal.civilStatus === "OTHER" ? <TextField label="6. Other civil status" value={personal.civilStatusOther} onChange={(value) => patch((draft) => void (draft.personal.civilStatusOther = value))} /> : null}
        <TextField label="7. Height (m)" placeholder="1.65" value={personal.height} onChange={(value) => patch((draft) => void (draft.personal.height = value))} uppercase={false} />
        <TextField label="8. Weight (kg)" value={personal.weight} onChange={(value) => patch((draft) => void (draft.personal.weight = value))} uppercase={false} />
        <SelectField label="9. Blood type" value={personal.bloodType} onChange={(value) => patch((draft) => void (draft.personal.bloodType = value))} options={[{ value: "", label: "Select" }, ...BLOOD_TYPES.map((type) => ({ value: type, label: type }))]} />
      </div>
      <h3 className="mt-6 text-sm font-semibold text-[#0c2340]">Government ID numbers</h3>
      <div className={`mt-3 grid gap-3 md:grid-cols-3 ${updateMode ? "rounded-lg border border-amber-300 bg-amber-50 p-3" : ""}`}>
        <TextField label="10. UMID ID no." value={personal.gsis} onChange={(value) => patch((draft) => void (draft.personal.gsis = value))} uppercase={false} highlight={updateMode} />
        <TextField label="11. PAG-IBIG ID no." value={personal.pagibig} onChange={(value) => patch((draft) => void (draft.personal.pagibig = value))} uppercase={false} highlight={updateMode} />
        <TextField label="12. PhilHealth no." value={personal.philhealth} onChange={(value) => patch((draft) => void (draft.personal.philhealth = value))} uppercase={false} highlight={updateMode} />
        <TextField label="13. PhilSys card number" placeholder="5139-0629-1648-7032" uppercase={false} value={personal.philsys} onChange={(value) => patch((draft) => void (draft.personal.philsys = value))} highlight={updateMode} />
        <TextField label="14. TIN no." value={personal.tin} onChange={(value) => patch((draft) => void (draft.personal.tin = value))} uppercase={false} highlight={updateMode} />
        <TextField label="15. Agency employee no." value={personal.agencyEmployeeNo} onChange={(value) => patch((draft) => void (draft.personal.agencyEmployeeNo = value))} highlight={updateMode} />
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-3">
        <SelectField label="16. Citizenship" value={personal.citizenship} onChange={(value) => patch((draft) => void (draft.personal.citizenship = value as PdsData["personal"]["citizenship"]))} options={[{ value: "", label: "Select" }, { value: "FILIPINO", label: "Filipino" }, { value: "DUAL", label: "Dual citizenship" }]} />
        {personal.citizenship === "DUAL" ? (
          <>
            <SelectField label="Dual citizenship by" value={personal.dualBy} onChange={(value) => patch((draft) => void (draft.personal.dualBy = value as PdsData["personal"]["dualBy"]))} options={[{ value: "", label: "Select" }, { value: "BIRTH", label: "By birth" }, { value: "NATURALIZATION", label: "By naturalization" }]} />
            <TextField label="Country" value={personal.dualCountry} onChange={(value) => patch((draft) => void (draft.personal.dualCountry = value))} />
          </>
        ) : null}
      </div>
      <AddressGroup title="17. Residential address" kind="residential" data={data} patch={patch} highlight={updateMode} />
      <AddressGroup title="18. Permanent address" kind="permanent" data={data} patch={patch} />
      <div className="mt-4 grid gap-3 md:grid-cols-3">
        <TextField label="19. Telephone no." value={personal.telephone} onChange={(value) => patch((draft) => void (draft.personal.telephone = value))} uppercase={false} />
        <TextField label="20. Mobile no." placeholder="09XXXXXXXXX" value={personal.mobile} onChange={(value) => patch((draft) => void (draft.personal.mobile = value))} uppercase={false} />
        <TextField label="21. E-mail address" type="email" uppercase={false} value={personal.email} onChange={(value) => patch((draft) => void (draft.personal.email = value.toLowerCase()))} />
      </div>
    </SectionCard>
  );
}

export function FamilySection({ data, patch, warnings, sheet = "all" }: SectionProps & { sheet?: "all" | "c1" | "c7" }) {
  const family = data.family;
  const spouses = family.spouses?.length ? family.spouses : [{
    surname: family.spouseSurname,
    firstName: family.spouseFirstName,
    middleName: family.spouseMiddleName,
    extension: family.spouseExtension,
    occupation: family.spouseOccupation,
    employer: family.spouseEmployer,
    businessAddress: family.spouseBusinessAddress,
    telephone: family.spouseTelephone,
  }];
  const spouseRows = spouses.map((spouse, index) => ({ spouse, index })).filter(({ index }) => sheet === "all" || (sheet === "c7" ? index > 0 : index === 0));
  const childRows = family.children.map((child, index) => ({ child, index })).filter(({ index }) => sheet === "all" || (sheet === "c7" ? index >= C1_CHILD_CAPACITY : index < C1_CHILD_CAPACITY));
  const editSpouse = (index: number, key: keyof typeof spouses[number], value: string) => patch((draft) => {
    if (!draft.family.spouses?.length) {
      draft.family.spouses = [{
        surname: draft.family.spouseSurname,
        firstName: draft.family.spouseFirstName,
        middleName: draft.family.spouseMiddleName,
        extension: draft.family.spouseExtension,
        occupation: draft.family.spouseOccupation,
        employer: draft.family.spouseEmployer,
        businessAddress: draft.family.spouseBusinessAddress,
        telephone: draft.family.spouseTelephone,
      }];
    }
    const spouse = draft.family.spouses[index];
    if (!spouse) return;
    spouse[key] = value;
    if (index === 0) syncPrimarySpouse(draft.family);
  });
  return (
    <SectionCard
      id={sheet === "c7" ? "family-c7" : "family"}
      title={sheet === "c7" ? "C7. Family background (continuation)" : "II. Family background"}
      action={sheet === "c7" ? undefined : <NaToggle on={family.spouseNa} label="Not applicable — fill spouse with N/A" onToggle={() => patch((draft) => setSpouseNa(draft, !draft.family.spouseNa))} />}
    >
      <p className="mb-3 text-sm text-slate-600">
        {sheet === "c7"
          ? `These spouses continue after the one spouse on C1. C7 holds ${C7_FAMILY_CAPACITY} more rows, and children who do not fit on C1 continue in the same rows.`
          : `C1 holds one spouse and ${C1_CHILD_CAPACITY} children. Another spouse, or more children, continues on C7.`}
      </p>
      {spouseRows.map(({ spouse, index }) => (
        <div key={index} className="mb-4 rounded-lg border border-stone-200 p-3">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#0c2340]">{index === 0 ? "22. Spouse's name" : `C7 spouse ${index}`}</h3>
            {index > 0 ? <button type="button" className="text-sm text-slate-500" onClick={() => patch((draft) => { draft.family.spouses = draft.family.spouses.filter((_, item) => item !== index); syncPrimarySpouse(draft.family); })}>Remove</button> : null}
          </div>
          <div className="grid gap-3 md:grid-cols-4">
            <TextField disabled={family.spouseNa} label="Spouse's surname" value={spouse.surname} onChange={(value) => editSpouse(index, "surname", value)} />
            <TextField disabled={family.spouseNa} label="Middle name" value={spouse.middleName} onChange={(value) => editSpouse(index, "middleName", value)} />
            <TextField disabled={family.spouseNa} label="First name" value={spouse.firstName} onChange={(value) => editSpouse(index, "firstName", value)} />
            <TextField disabled={family.spouseNa} label="Name extension (JR, SR)" value={spouse.extension} onChange={(value) => editSpouse(index, "extension", value)} />
            <TextField disabled={family.spouseNa} label="Occupation" value={spouse.occupation} onChange={(value) => editSpouse(index, "occupation", value)} />
            <TextField disabled={family.spouseNa} label="Employer / business name" value={spouse.employer} onChange={(value) => editSpouse(index, "employer", value)} />
            <TextField disabled={family.spouseNa} label="Business address" value={spouse.businessAddress} onChange={(value) => editSpouse(index, "businessAddress", value)} />
            <TextField disabled={family.spouseNa} label="Telephone no." uppercase={false} value={spouse.telephone} onChange={(value) => editSpouse(index, "telephone", value)} />
          </div>
        </div>
      ))}
      {family.spouseNa || spouses.length >= SPOUSE_CAPACITY ? null : (
        <button type="button" className="mb-6 text-sm font-semibold text-[#0c2340]" onClick={() => patch((draft) => { draft.family.spouseNa = false; draft.family.spouses.push(emptySpouse()); })}>Add another spouse</button>
      )}
      {sheet === "c7" && childRows.length === 0 ? null : (
        <>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[#0c2340]">23. Name of children</h3>
            {sheet === "c7" ? null : <NaToggle on={family.childrenNa} label="Not applicable — fill children with N/A" onToggle={() => patch((draft) => setChildrenNa(draft, !draft.family.childrenNa))} />}
          </div>
          <div className="mt-3 space-y-3">
            {childRows.map(({ child, index }) => (
              <div key={index} className="grid gap-3 md:grid-cols-[1fr_180px_auto]">
                <TextField disabled={family.childrenNa} label={index >= C1_CHILD_CAPACITY ? `C7 child ${index - C1_CHILD_CAPACITY + 1} full name` : `Child ${index + 1} full name`} value={child.name} onChange={(value) => patch((draft) => void (draft.family.children[index].name = value))} />
                {family.childrenNa ? (
                  <TextField disabled label="Date of birth" value="N/A" onChange={() => undefined} />
                ) : (
                  <TextField label="Date of birth" type="date" uppercase={false} value={child.dateOfBirth} onChange={(value) => patch((draft) => void (draft.family.children[index].dateOfBirth = value))} />
                )}
                <button type="button" className="self-end rounded-md px-3 py-2 text-sm text-slate-500 hover:bg-stone-100" onClick={() => patch((draft) => {
                  draft.family.children = draft.family.children.filter((_, item) => item !== index);
                  if (!draft.family.children.length) draft.family.children = [{ name: "", dateOfBirth: "" }];
                })}>Remove</button>
              </div>
            ))}
          </div>
          {family.childrenNa || sheet === "c7" ? null : (
            <button type="button" className="mt-3 text-sm font-semibold text-[#0c2340]" onClick={() => patch((draft) => { if (draft.family.children.length < C1_CHILD_CAPACITY + C7_FAMILY_CAPACITY) draft.family.children.push({ name: "", dateOfBirth: "" }); })}>Add a child</button>
          )}
        </>
      )}
      {sheet === "c7" ? null : (
        <>
          <h3 className="mt-6 text-sm font-semibold text-[#0c2340]">24. Father's name</h3>
          <div className="mt-3 grid gap-3 md:grid-cols-4">
            <TextField label="Father's surname" value={family.fatherSurname} onChange={(value) => patch((draft) => void (draft.family.fatherSurname = value))} />
            <TextField label="First name" value={family.fatherFirstName} onChange={(value) => patch((draft) => void (draft.family.fatherFirstName = value))} />
            <TextField label="Name extension" value={family.fatherExtension} onChange={(value) => patch((draft) => void (draft.family.fatherExtension = value))} />
            <TextField label="Middle name" value={family.fatherMiddleName} onChange={(value) => patch((draft) => void (draft.family.fatherMiddleName = value))} />
          </div>
          <h3 className="mt-6 text-sm font-semibold text-[#0c2340]">25. Mother's maiden name (apelyido noong dalaga pa)</h3>
          <p className="mt-1 text-sm text-slate-600">Use her surname when she was unmarried, not her married surname.</p>
          <div className="mt-3 grid gap-3 md:grid-cols-3">
            <TextField label="Maiden surname" warning={warningMessage(warnings, "family.motherSurname")} value={family.motherSurname} onChange={(value) => patch((draft) => void (draft.family.motherSurname = value))} />
            <TextField label="First name" value={family.motherFirstName} onChange={(value) => patch((draft) => void (draft.family.motherFirstName = value))} />
            <TextField label="Middle name" value={family.motherMiddleName} onChange={(value) => patch((draft) => void (draft.family.motherMiddleName = value))} />
          </div>
        </>
      )}
    </SectionCard>
  );
}

const LEVELS = [
  ["elementary", "Elementary"],
  ["secondary", "Secondary"],
  ["vocational", "Vocational / trade"],
  ["college", "College"],
  ["graduate", "Graduate studies"],
] as const;

export function EducationSection({ data, patch, warnings, sheet = "all" }: SectionProps & { sheet?: "all" | "c1" | "c8" }) {
  const additional = data.education.additional || [];
  return (
    <SectionCard id={sheet === "c8" ? "education-c8" : "education"} title={sheet === "c8" ? "C8. Educational background (continuation)" : "III. Educational background — 26."}>
      <datalist id="schools">
        {SCHOOLS.map((school) => <option key={school} value={school} />)}
      </datalist>
      <datalist id="education-levels">
        {LEVELS.map(([, label]) => <option key={label} value={label} />)}
      </datalist>
      <p className="mb-3 text-sm text-slate-600">
        {sheet === "c8"
          ? `These schools continue after the five rows on C1. C8 holds ${C8_EDUCATION_CAPACITY} more rows.`
          : "C1 holds elementary, secondary, vocational / trade, college, and graduate studies. Another school continues on C8."}
      </p>
      <div className="space-y-4">
        {sheet === "c8" ? null : LEVELS.map(([key, label]) => {
          const row = data.education[key];
          const na = [row.school, row.degree, row.from, row.to, row.units, row.yearGraduated, row.honors].every((item) => item.trim().toUpperCase() === "N/A" || item.trim().toUpperCase() === "NA");
          return (
            <div key={key} className="rounded-lg border border-stone-200 p-3">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#0c2340]">{label}</h3>
                <NaToggle
                  on={na}
                  label="Not applicable — fill with N/A"
                  onToggle={() => patch((draft) => {
                    draft.education[key] = na
                      ? emptyEducation()
                      : { ...emptyEducation(), school: "N/A", degree: "N/A", from: "N/A", to: "N/A", units: "N/A", yearGraduated: "N/A", honors: "N/A" };
                  })}
                />
              </div>
              <div className="grid gap-3 md:grid-cols-4">
                <div className="md:col-span-2">
                  <TextField disabled={na} list="schools" label="Name of school" placeholder="Full school name" warning={warningMessage(warnings, `education.${key}.school`)} value={row.school} onChange={(value) => patch((draft) => { draft.education[key].school = value; if (key === "elementary") draft.education.elementary.degree = elementaryDegree(draft.education.elementary.degree, elementaryStarted(draft.education.elementary)); })} hint="Spell out the full school name." />
                </div>
                <div className="md:col-span-2">
                  <TextField disabled={na} label="Basic education / degree / course" placeholder={key === "elementary" ? "PRIMARY EDUCATION" : "Degree or course, or N/A"} value={key === "elementary" ? elementaryDegree(row.degree, elementaryStarted(row)) : row.degree} onChange={(value) => patch((draft) => { draft.education[key].degree = value; if (key === "elementary") draft.education.elementary.degree = elementaryDegree(draft.education.elementary.degree, elementaryStarted(draft.education.elementary)); })} />
                </div>
                <TextField disabled={na} label="Period of attendance, from" placeholder="2010" value={attendanceYear(row.from)} onChange={(value) => patch((draft) => { draft.education[key].from = attendanceYear(value); if (key === "elementary") draft.education.elementary.degree = elementaryDegree(draft.education.elementary.degree, elementaryStarted(draft.education.elementary)); })} uppercase={false} />
                <TextField disabled={na} label="Period of attendance, to" placeholder="2016" value={attendanceYear(row.to)} onChange={(value) => patch((draft) => { draft.education[key].to = attendanceYear(value); if (key === "elementary") draft.education.elementary.degree = elementaryDegree(draft.education.elementary.degree, elementaryStarted(draft.education.elementary)); })} uppercase={false} />
                <TextField disabled={na} label="Highest level / units earned" placeholder="Graduated, or units earned" value={row.units} onChange={(value) => patch((draft) => { draft.education[key].units = value; if (key === "elementary") draft.education.elementary.degree = elementaryDegree(draft.education.elementary.degree, elementaryStarted(draft.education.elementary)); })} />
                <TextField disabled={na} label="Year graduated" placeholder="2016" value={attendanceYear(row.yearGraduated)} onChange={(value) => patch((draft) => { draft.education[key].yearGraduated = attendanceYear(value); if (key === "elementary") draft.education.elementary.degree = elementaryDegree(draft.education.elementary.degree, elementaryStarted(draft.education.elementary)); })} uppercase={false} />
                <div className="md:col-span-2">
                  <TextField disabled={na} label="Scholarship / academic honors received" placeholder="With honors, or N/A" value={row.honors} onChange={(value) => patch((draft) => { draft.education[key].honors = value; if (key === "elementary") draft.education.elementary.degree = elementaryDegree(draft.education.elementary.degree, elementaryStarted(draft.education.elementary)); })} />
                </div>
              </div>
            </div>
          );
        })}
        {sheet === "c1" ? null : additional.map((row, index) => (
          <div key={index} className="rounded-lg border border-stone-200 p-3">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#0c2340]">{`C8 row ${index + 1}`}</h3>
              <button type="button" className="text-sm text-slate-500" onClick={() => patch((draft) => { draft.education.additional = draft.education.additional.filter((_, item) => item !== index); })}>Remove</button>
            </div>
            <div className="grid gap-3 md:grid-cols-4">
              <div className="md:col-span-2">
                <TextField list="education-levels" label="Level" placeholder="College" value={row.level} onChange={(value) => patch((draft) => void (draft.education.additional[index].level = value))} />
              </div>
              <div className="md:col-span-2">
                <TextField list="schools" label="Name of school" placeholder="Full school name" warning={warningMessage(warnings, `education.additional.${index}.school`)} value={row.school} onChange={(value) => patch((draft) => void (draft.education.additional[index].school = value))} hint="Spell out the full school name." />
              </div>
              <div className="md:col-span-2">
                <TextField label="Basic education / degree / course" placeholder="Degree or course, or N/A" value={row.degree} onChange={(value) => patch((draft) => void (draft.education.additional[index].degree = value))} />
              </div>
              <TextField label="Period of attendance, from" placeholder="2010" value={attendanceYear(row.from)} onChange={(value) => patch((draft) => void (draft.education.additional[index].from = attendanceYear(value)))} uppercase={false} />
              <TextField label="Period of attendance, to" placeholder="2016" value={attendanceYear(row.to)} onChange={(value) => patch((draft) => void (draft.education.additional[index].to = attendanceYear(value)))} uppercase={false} />
              <TextField label="Highest level / units earned" placeholder="Graduated, or units earned" value={row.units} onChange={(value) => patch((draft) => void (draft.education.additional[index].units = value))} />
              <TextField label="Year graduated" placeholder="2016" value={attendanceYear(row.yearGraduated)} onChange={(value) => patch((draft) => void (draft.education.additional[index].yearGraduated = attendanceYear(value)))} uppercase={false} />
              <div className="md:col-span-2">
                <TextField label="Scholarship / academic honors received" placeholder="With honors, or N/A" value={row.honors} onChange={(value) => patch((draft) => void (draft.education.additional[index].honors = value))} />
              </div>
            </div>
          </div>
        ))}
      </div>
      {additional.length < C8_EDUCATION_CAPACITY ? (
        <button type="button" className="mt-3 text-sm font-semibold text-[#0c2340]" onClick={() => patch((draft) => { draft.education.additional = [...(draft.education.additional || []), emptyEducationEntry()]; })}>Add another educational background</button>
      ) : null}
    </SectionCard>
  );
}
