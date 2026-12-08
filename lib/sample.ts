import { emptyPds } from "@/lib/defaults";
import { manilaDateISO } from "@/lib/dates";
import { QUESTION_FIELDS } from "@/lib/questions";
import type { PdsData } from "@/lib/types";

export const SAMPLE_EMAIL = "maria.clara.sample@example.com";

export function samplePds(): PdsData {
  const data = emptyPds();
  data.personal = {
    ...data.personal,
    surname: "SANTOS",
    firstName: "MARIA CLARA",
    middleName: "REYES",
    nameExtension: "",
    dateOfBirth: "1994-04-12",
    placeOfBirth: "LUCENA CITY, QUEZON",
    sex: "FEMALE",
    civilStatus: "SINGLE",
    height: "1.60",
    weight: "55",
    bloodType: "O+",
    gsis: "1234567890",
    pagibig: "1234-5678-9012",
    philhealth: "12-345678901-2",
    philsys: "N/A",
    sss: "34-5678901-2",
    tin: "123-456-789-000",
    agencyEmployeeNo: "LC-2048",
    citizenship: "FILIPINO",
    residential: {
      house: "12 SAMPAGUITA STREET",
      street: "PUERTO ROAD",
      subdivision: "",
      barangay: "IBABANG DUPAY",
      city: "LUCENA CITY",
      province: "QUEZON",
      zip: "4301",
    },
    sameAddress: true,
    mobile: "09171234567",
    email: SAMPLE_EMAIL,
  };
  data.personal.permanent = { ...data.personal.residential };
  data.family = {
    ...data.family,
    spouseNa: true,
    spouses: [{ surname: "N/A", firstName: "N/A", middleName: "N/A", extension: "N/A", occupation: "N/A", employer: "N/A", businessAddress: "N/A", telephone: "N/A" }],
    spouseSurname: "N/A",
    spouseFirstName: "N/A",
    spouseMiddleName: "N/A",
    spouseExtension: "N/A",
    spouseOccupation: "N/A",
    spouseEmployer: "N/A",
    spouseBusinessAddress: "N/A",
    spouseTelephone: "N/A",
    children: [{ name: "JUAN MIGUEL SANTOS", dateOfBirth: "2019-05-02" }],
    fatherSurname: "SANTOS",
    fatherFirstName: "ROBERTO",
    fatherMiddleName: "CRUZ",
    motherSurname: "REYES",
    motherFirstName: "TERESA",
    motherMiddleName: "GARCIA",
  };
  data.education.additional = [];
  data.education.elementary = {
    school: "LUCENA EAST ELEMENTARY SCHOOL",
    degree: "PRIMARY EDUCATION",
    from: "2000-06-01",
    to: "2006-03-31",
    units: "GRADUATED",
    yearGraduated: "2006",
    honors: "N/A",
  };
  data.education.secondary = {
    school: "QUEZON NATIONAL HIGH SCHOOL",
    degree: "SECONDARY",
    from: "2006-06-01",
    to: "2010-03-31",
    units: "GRADUATED",
    yearGraduated: "2010",
    honors: "WITH HONORS",
  };
  data.education.college = {
    school: "MANUEL S. ENVERGA UNIVERSITY FOUNDATION",
    degree: "BACHELOR OF SCIENCE IN BUSINESS ADMINISTRATION",
    from: "2010-06-01",
    to: "2014-03-31",
    units: "GRADUATED",
    yearGraduated: "2014",
    honors: "DEAN'S LISTER",
  };
  data.eligibility = [
    {
      title: "CAREER SERVICE PROFESSIONAL",
      rating: "85.46",
      examDate: "2016-08-14",
      place: "LUCENA CITY",
      licenseNo: "N/A",
      validity: "N/A",
    },
  ];
  data.workExperience = [
    {
      from: "2023-01-16",
      to: "PRESENT",
      position: "ADMINISTRATIVE OFFICER II",
      office: "CITY GOVERNMENT OF LUCENA",
      monthlySalary: "32000",
      salaryGrade: "11-1",
      appointmentStatus: "PERMANENT",
      govtService: "Y",
      supervisor: "ANA BAUTISTA",
      duties:
        "Prepares payroll supporting papers, checks daily time records, drafts routine correspondence, and keeps the administrative files of the Office of the City Administrator. Receives walk-in requests and routes them to the assigned staff.",
    },
    {
      from: "2018-06-01",
      to: "2022-12-31",
      position: "ADMINISTRATIVE ASSISTANT",
      office: "SOUTHERN LUZON TRADING COMPANY",
      monthlySalary: "18000",
      salaryGrade: "N/A",
      appointmentStatus: "PRIVATE",
      govtService: "N",
      supervisor: "LUIS MENDOZA",
      duties: "Encoded sales invoices, filed contracts, and prepared the weekly collection report for the operations manager.",
    },
  ];
  data.voluntaryWork = [
    {
      org: "PARISH OF SAINT FERDINAND, LUCENA CITY",
      from: "2017-01-01",
      to: "2019-12-31",
      hours: "120",
      position: "COMMUNITY TUTOR",
    },
  ];
  data.learningDevelopment = [
    {
      title: "SUPERVISORY DEVELOPMENT COURSE",
      from: "2024-07-08",
      to: "2024-07-12",
      hours: "40",
      type: "SUPERVISORY",
      conductor: "CIVIL SERVICE COMMISSION REGIONAL OFFICE IV",
    },
  ];
  data.other.skills = "COMPUTER LITERACY, FILING, BASIC BOOKKEEPING";
  data.other.distinctions = "N/A";
  data.other.memberships = "PHILIPPINE ASSOCIATION OF ADMINISTRATIVE PROFESSIONALS";
  for (const question of QUESTION_FIELDS) data.other[question.key] = { answer: "NO", details: "" };
  data.other.references = [
    { name: "ANA BAUTISTA", address: "LUCENA CITY, QUEZON", telephone: "09181234567" },
    { name: "LUIS MENDOZA", address: "TAYABAS CITY, QUEZON", telephone: "09191234567" },
    { name: "TERESA REYES", address: "LUCENA CITY, QUEZON", telephone: "09201234567" },
  ];
  data.other.govtId = "PHILHEALTH";
  data.other.govtIdNo = "12-345678901-2";
  data.other.govtIdIssuance = "LUCENA CITY, 02/02/2020";
  data.other.certified = true;
  data.dateAccomplished = manilaDateISO();
  return data;
}

export function isSample(data: PdsData) {
  return data.personal.email.trim().toLowerCase() === SAMPLE_EMAIL;
}
