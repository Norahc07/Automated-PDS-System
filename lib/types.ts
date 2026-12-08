export type IntakeMode = "SELF_SERVICE" | "ASSISTED" | "UPDATE";
export type TicketStatus =
  | "IN_PROGRESS"
  | "WAITING_REVIEW"
  | "VERIFYING"
  | "READY_TO_PRINT"
  | "COMPLETED";

export type Sex = "" | "MALE" | "FEMALE";
export type CivilStatus = "" | "SINGLE" | "MARRIED" | "WIDOWED" | "SEPARATED" | "OTHER";
export type YesNoAnswer = "" | "YES" | "NO";
export type GovtService = "" | "Y" | "N";

export interface Address {
  house: string;
  street: string;
  subdivision: string;
  barangay: string;
  city: string;
  province: string;
  zip: string;
}

export interface YesNo {
  answer: YesNoAnswer;
  details: string;
  dateFiled?: string;
  caseStatus?: string;
}

export interface ChildEntry {
  name: string;
  dateOfBirth: string;
}

export interface EducationLevel {
  school: string;
  degree: string;
  from: string;
  to: string;
  units: string;
  yearGraduated: string;
  honors: string;
}

export interface EducationEntry extends EducationLevel {
  level: string;
}

export interface EligibilityEntry {
  title: string;
  rating: string;
  examDate: string;
  place: string;
  licenseNo: string;
  validity: string;
}

export interface WorkEntry {
  from: string;
  to: string;
  position: string;
  office: string;
  monthlySalary: string;
  salaryGrade: string;
  appointmentStatus: string;
  govtService: GovtService;
  supervisor: string;
  duties: string;
}

export interface VoluntaryEntry {
  org: string;
  from: string;
  to: string;
  hours: string;
  position: string;
}

export interface LearningEntry {
  title: string;
  from: string;
  to: string;
  hours: string;
  type: string;
  conductor: string;
}

export interface ReferenceEntry {
  name: string;
  address: string;
  telephone: string;
}

export interface PersonalInfo {
  surname: string;
  firstName: string;
  middleName: string;
  nameExtension: string;
  dateOfBirth: string;
  placeOfBirth: string;
  sex: Sex;
  civilStatus: CivilStatus;
  civilStatusOther: string;
  height: string;
  weight: string;
  bloodType: string;
  gsis: string;
  pagibig: string;
  philhealth: string;
  philsys: string;
  sss: string;
  tin: string;
  agencyEmployeeNo: string;
  citizenship: "" | "FILIPINO" | "DUAL";
  dualBy: "" | "BIRTH" | "NATURALIZATION";
  dualCountry: string;
  residential: Address;
  permanent: Address;
  sameAddress: boolean;
  telephone: string;
  mobile: string;
  email: string;
}

export interface SpouseEntry {
  surname: string;
  firstName: string;
  middleName: string;
  extension: string;
  occupation: string;
  employer: string;
  businessAddress: string;
  telephone: string;
}

export interface FamilyBackground {
  spouseNa: boolean;
  spouses: SpouseEntry[];
  spouseSurname: string;
  spouseFirstName: string;
  spouseMiddleName: string;
  spouseExtension: string;
  spouseOccupation: string;
  spouseEmployer: string;
  spouseBusinessAddress: string;
  spouseTelephone: string;
  childrenNa: boolean;
  children: ChildEntry[];
  fatherSurname: string;
  fatherFirstName: string;
  fatherMiddleName: string;
  fatherExtension: string;
  motherSurname: string;
  motherFirstName: string;
  motherMiddleName: string;
}

export interface OtherInfo {
  skills: string;
  distinctions: string;
  memberships: string;
  q34a: YesNo;
  q34b: YesNo;
  q35a: YesNo;
  q35b: YesNo;
  q36: YesNo;
  q37: YesNo;
  q38a: YesNo;
  q38b: YesNo;
  q39: YesNo;
  q40a: YesNo;
  q40b: YesNo;
  q40c: YesNo;
  references: [ReferenceEntry, ReferenceEntry, ReferenceEntry];
  govtId: string;
  govtIdNo: string;
  govtIdIssuance: string;
  photoDataUrl: string | null;
  certified: boolean;
  abbreviationsAcknowledged: boolean;
}

export interface PdsData {
  personal: PersonalInfo;
  family: FamilyBackground;
  education: {
    elementary: EducationLevel;
    secondary: EducationLevel;
    vocational: EducationLevel;
    college: EducationLevel;
    graduate: EducationLevel;
    additional: EducationEntry[];
  };
  eligibilityNa: boolean;
  eligibility: EligibilityEntry[];
  workNa: boolean;
  workExperience: WorkEntry[];
  voluntaryNa: boolean;
  voluntaryWork: VoluntaryEntry[];
  learningNa: boolean;
  learningDevelopment: LearningEntry[];
  other: OtherInfo;
  dateAccomplished: string;
}

export interface Client {
  id: string;
  referenceCode: string;
  firstName: string;
  surname: string;
  middleName: string;
  nameExtension: string;
  dateOfBirth: string;
  mobileNumber: string;
  privacyConsentAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PdsRecord {
  id: string;
  clientId: string;
  version: number;
  formRevision: "CS_212_REV_2026";
  data: PdsData;
  createdAt: string;
  updatedAt: string;
}

export interface QueueTicket {
  id: string;
  ticketNumber: string;
  intakeMode: IntakeMode;
  status: TicketStatus;
  clientId: string | null;
  pdsRecordId: string | null;
  assignedStaffId: string | null;
  consentAt: string | null;
  createdAt: string;
  completedAt: string | null;
}

export interface Database {
  clients: Client[];
  records: PdsRecord[];
  tickets: QueueTicket[];
  counters: { S: number; A: number; U: number };
}

export interface FieldWarning {
  path: string;
  message: string;
}
