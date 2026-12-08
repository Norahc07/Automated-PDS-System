import { elementaryDegree, elementaryStarted, emptyPds, emptyReference } from "@/lib/defaults";
import { C8_EDUCATION_CAPACITY, CHILD_CAPACITY, ELIGIBILITY_CAPACITY, LEARNING_CAPACITY, OTHER_INFO_CAPACITY, SPOUSE_CAPACITY, VOLUNTARY_CAPACITY, WORK_CAPACITY } from "@/lib/sheets";
import { hasNothingFollows, isNothingFollows } from "@/lib/markers";
import { QUESTION_FIELDS, type QuestionKey } from "@/lib/questions";
import type {
  Address,
  ChildEntry,
  CivilStatus,
  EducationEntry,
  EducationLevel,
  EligibilityEntry,
  GovtService,
  LearningEntry,
  PdsData,
  Sex,
  SpouseEntry,
  VoluntaryEntry,
  WorkEntry,
  YesNo,
} from "@/lib/types";

function str(value: unknown, max = 400) {
  if (typeof value !== "string") return "";
  return value.slice(0, max);
}

function cleanInfo(value: unknown) {
  const kept = str(value, 8000)
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !isNothingFollows(line));
  if (!kept.length) return "";
  if (kept.every((line) => line.toUpperCase() === "N/A" || line.toUpperCase() === "NA")) return "N/A";
  return kept.filter((line) => line.toUpperCase() !== "N/A" && line.toUpperCase() !== "NA").slice(0, OTHER_INFO_CAPACITY).join("\n");
}

function flag(value: unknown) {
  return value === true;
}

function address(value: unknown): Address {
  const source = value && typeof value === "object" ? (value as Partial<Address>) : {};
  return {
    house: str(source.house, 120),
    street: str(source.street, 160),
    subdivision: str(source.subdivision, 160),
    barangay: str(source.barangay, 120),
    city: str(source.city, 120),
    province: str(source.province, 120),
    zip: str(source.zip, 12),
  };
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], fallback: T) {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

function yesNo(value: unknown): YesNo {
  const source = value && typeof value === "object" ? (value as Partial<YesNo>) : {};
  return {
    answer: source.answer === "YES" || source.answer === "NO" ? source.answer : "",
    details: str(source.details, 500),
    dateFiled: str(source.dateFiled, 40),
    caseStatus: str(source.caseStatus, 240),
  };
}

function asEducation(value: unknown): EducationLevel {
  const source = value && typeof value === "object" ? (value as Partial<EducationLevel>) : {};
  return {
    school: str(source.school, 240),
    degree: str(source.degree, 240),
    from: str(source.from, 20),
    to: str(source.to, 20),
    units: str(source.units, 80),
    yearGraduated: str(source.yearGraduated, 12),
    honors: str(source.honors, 160),
  };
}

function photo(value: unknown) {
  if (typeof value !== "string") return null;
  if (!value.startsWith("data:image/")) return null;
  if (value.length > 1_500_000) return null;
  return value;
}

export function coercePds(input: unknown): PdsData {
  const base = emptyPds();
  if (!input || typeof input !== "object") return base;
  const source = input as Partial<PdsData>;
  const personal = source.personal && typeof source.personal === "object" ? source.personal : undefined;
  if (personal) {
    base.personal = {
      ...base.personal,
      surname: str(personal.surname, 80),
      firstName: str(personal.firstName, 80),
      middleName: str(personal.middleName, 80),
      nameExtension: str(personal.nameExtension, 20),
      dateOfBirth: str(personal.dateOfBirth, 20),
      placeOfBirth: str(personal.placeOfBirth, 160),
      sex: oneOf<Sex>(personal.sex, ["", "MALE", "FEMALE"], ""),
      civilStatus: oneOf<CivilStatus>(personal.civilStatus, ["", "SINGLE", "MARRIED", "WIDOWED", "SEPARATED", "OTHER"], ""),
      civilStatusOther: str(personal.civilStatusOther, 40),
      height: str(personal.height, 12),
      weight: str(personal.weight, 12),
      bloodType: str(personal.bloodType, 8),
      gsis: str(personal.gsis, 40),
      pagibig: str(personal.pagibig, 40),
      philhealth: str(personal.philhealth, 40),
      philsys: str(personal.philsys, 40),
      sss: str(personal.sss, 40),
      tin: str(personal.tin, 40),
      agencyEmployeeNo: str(personal.agencyEmployeeNo, 40),
      citizenship: oneOf(personal.citizenship, ["", "FILIPINO", "DUAL"] as const, ""),
      dualBy: oneOf(personal.dualBy, ["", "BIRTH", "NATURALIZATION"] as const, ""),
      dualCountry: str(personal.dualCountry, 80),
      residential: address(personal.residential),
      permanent: address(personal.permanent),
      sameAddress: flag(personal.sameAddress),
      telephone: str(personal.telephone, 40),
      mobile: str(personal.mobile, 30),
      email: str(personal.email, 120),
    };
  }
  const family = source.family && typeof source.family === "object" ? source.family : undefined;
  if (family) {
    const children = Array.isArray(family.children) ? family.children.slice(0, CHILD_CAPACITY) : [];
    const listed = Array.isArray(family.spouses) ? family.spouses : [];
    const spouses = (listed.length ? listed : [{
      surname: family.spouseSurname,
      firstName: family.spouseFirstName,
      middleName: family.spouseMiddleName,
      extension: family.spouseExtension,
      occupation: family.spouseOccupation,
      employer: family.spouseEmployer,
      businessAddress: family.spouseBusinessAddress,
      telephone: family.spouseTelephone,
    }]).slice(0, SPOUSE_CAPACITY).map((item) => {
      const row = (item && typeof item === "object" ? item : {}) as Partial<SpouseEntry>;
      return {
        surname: str(row.surname, 80),
        firstName: str(row.firstName, 80),
        middleName: str(row.middleName, 80),
        extension: str(row.extension, 20),
        occupation: str(row.occupation, 120),
        employer: str(row.employer, 180),
        businessAddress: str(row.businessAddress, 240),
        telephone: str(row.telephone, 40),
      };
    });
    const primary = spouses[0] || { surname: "", firstName: "", middleName: "", extension: "", occupation: "", employer: "", businessAddress: "", telephone: "" };
    base.family = {
      ...base.family,
      spouseNa: flag(family.spouseNa),
      spouses: spouses.length ? spouses : base.family.spouses,
      spouseSurname: primary.surname,
      spouseFirstName: primary.firstName,
      spouseMiddleName: primary.middleName,
      spouseExtension: primary.extension,
      spouseOccupation: primary.occupation,
      spouseEmployer: primary.employer,
      spouseBusinessAddress: primary.businessAddress,
      spouseTelephone: primary.telephone,
      childrenNa: flag(family.childrenNa),
      children: children.length
        ? children.map((child) => {
            const row = child as Partial<ChildEntry>;
            return { name: str(row.name, 160), dateOfBirth: str(row.dateOfBirth, 20) };
          })
        : base.family.children,
      fatherSurname: str(family.fatherSurname, 80),
      fatherFirstName: str(family.fatherFirstName, 80),
      fatherMiddleName: str(family.fatherMiddleName, 80),
      fatherExtension: str(family.fatherExtension, 20),
      motherSurname: str(family.motherSurname, 80),
      motherFirstName: str(family.motherFirstName, 80),
      motherMiddleName: str(family.motherMiddleName, 80),
    };
  }
  const educationSource = source.education && typeof source.education === "object" ? source.education : undefined;
  if (educationSource) {
    const extra = Array.isArray(educationSource.additional) ? educationSource.additional : [];
    const elementary = asEducation(educationSource.elementary);
    base.education = {
      elementary: { ...elementary, degree: elementaryDegree(elementary.degree, elementaryStarted(elementary)) },
      secondary: asEducation(educationSource.secondary),
      vocational: asEducation(educationSource.vocational),
      college: asEducation(educationSource.college),
      graduate: asEducation(educationSource.graduate),
      additional: extra.slice(0, C8_EDUCATION_CAPACITY).map((item) => {
        const row = (item && typeof item === "object" ? item : {}) as Partial<EducationEntry>;
        return { level: str(row.level, 80), ...asEducation(row) };
      }).filter((row) => !hasNothingFollows([row.level, row.school, row.degree, row.honors])),
    };
  }
  base.eligibilityNa = flag(source.eligibilityNa);
  if (Array.isArray(source.eligibility) && source.eligibility.length) {
    base.eligibility = source.eligibility.slice(0, ELIGIBILITY_CAPACITY).map((item) => {
      const row = item as Partial<EligibilityEntry>;
      return {
        title: str(row.title, 180),
        rating: str(row.rating, 20),
        examDate: str(row.examDate, 20),
        place: str(row.place, 120),
        licenseNo: str(row.licenseNo, 40),
        validity: str(row.validity, 20),
      };
    }).filter((row) => !hasNothingFollows([row.title, row.place, row.licenseNo]));
    if (!base.eligibility.length) base.eligibility = emptyPds().eligibility;
  }
  base.workNa = flag(source.workNa);
  if (Array.isArray(source.workExperience) && source.workExperience.length) {
    base.workExperience = source.workExperience.slice(0, WORK_CAPACITY).map((item) => {
      const row = item as Partial<WorkEntry>;
      return {
        from: str(row.from, 20),
        to: str(row.to, 20),
        position: str(row.position, 160),
        office: str(row.office, 200),
        monthlySalary: str(row.monthlySalary, 24),
        salaryGrade: str(row.salaryGrade, 12),
        appointmentStatus: str(row.appointmentStatus, 40),
        govtService: oneOf<GovtService>(row.govtService, ["", "Y", "N"], ""),
        supervisor: str(row.supervisor, 120),
        duties: str(row.duties, 2000),
      };
    }).filter((row) => !hasNothingFollows([row.position, row.office, row.monthlySalary, row.salaryGrade, row.appointmentStatus, row.supervisor, row.duties]));
    if (!base.workExperience.length) base.workExperience = emptyPds().workExperience;
  }
  base.voluntaryNa = flag(source.voluntaryNa);
  if (Array.isArray(source.voluntaryWork) && source.voluntaryWork.length) {
    base.voluntaryWork = source.voluntaryWork.slice(0, VOLUNTARY_CAPACITY).map((item) => {
      const row = item as Partial<VoluntaryEntry>;
      return {
        org: str(row.org, 200),
        from: str(row.from, 20),
        to: str(row.to, 20),
        hours: str(row.hours, 12),
        position: str(row.position, 160),
      };
    }).filter((row) => !hasNothingFollows([row.org, row.position]));
    if (!base.voluntaryWork.length) base.voluntaryWork = emptyPds().voluntaryWork;
  }
  base.learningNa = flag(source.learningNa);
  if (Array.isArray(source.learningDevelopment) && source.learningDevelopment.length) {
    base.learningDevelopment = source.learningDevelopment.slice(0, LEARNING_CAPACITY).map((item) => {
      const row = item as Partial<LearningEntry>;
      return {
        title: str(row.title, 200),
        from: str(row.from, 20),
        to: str(row.to, 20),
        hours: str(row.hours, 12),
        type: str(row.type, 40),
        conductor: str(row.conductor, 200),
      };
    }).filter((row) => !hasNothingFollows([row.title, row.type, row.conductor]));
    if (!base.learningDevelopment.length) base.learningDevelopment = emptyPds().learningDevelopment;
  }
  const other = source.other && typeof source.other === "object" ? source.other : undefined;
  if (other) {
    const questions = {} as Record<QuestionKey, YesNo>;
    for (const question of QUESTION_FIELDS) questions[question.key] = yesNo(other[question.key]);
    const references = Array.isArray(other.references) ? other.references : [];
    base.other = {
      ...base.other,
      ...questions,
      skills: cleanInfo(other.skills),
      distinctions: cleanInfo(other.distinctions),
      memberships: cleanInfo(other.memberships),
      references: [0, 1, 2].map((index) => {
        const row = (references[index] || emptyReference()) as Partial<ReturnType<typeof emptyReference>>;
        return {
          name: str(row.name, 120),
          address: str(row.address, 200),
          telephone: str(row.telephone, 40),
        };
      }) as PdsData["other"]["references"],
      govtId: str(other.govtId, 80),
      govtIdNo: str(other.govtIdNo, 40),
      govtIdIssuance: str(other.govtIdIssuance, 120),
      photoDataUrl: photo(other.photoDataUrl),
      certified: flag(other.certified),
      abbreviationsAcknowledged: flag(other.abbreviationsAcknowledged),
    };
  }
  if (typeof source.dateAccomplished === "string" && source.dateAccomplished) {
    base.dateAccomplished = str(source.dateAccomplished, 20);
  }
  return base;
}
