/** Suggestions for each industry. People can always type something else. */
export interface Tailoring {
  departments: string[];
  jobTitles: string[];
  places: string[];
  expenses: string[];
  documents: string[];
  goals: string[];
}

const COMMON: Tailoring = {
  departments: ["Management", "Finance", "Administration"],
  jobTitles: ["Manager", "Administrator", "Bookkeeper"],
  places: ["Head office", "Working from home"],
  expenses: ["Travel", "Mileage", "Accommodation", "Meals", "Equipment", "Training", "Recruitment"],
  documents: ["Contract", "Compliance", "Policy", "Performance", "Training"],
  goals: ["Complete training", "Improve customer feedback"],
};

const BY_INDUSTRY: Record<string, Partial<Tailoring>> = {
  construction: {
    departments: ["Site team", "Contracts", "Estimating", "Health & safety"],
    jobTitles: [
      "Site manager",
      "Bricklayer",
      "Carpenter",
      "Electrician",
      "Plumber",
      "Groundworker",
      "Labourer",
      "Quantity surveyor",
      "Estimator",
      "Apprentice",
    ],
    places: ["Site", "Yard"],
    expenses: ["Materials", "Tool hire", "Fuel", "Protective equipment", "Parking & tolls"],
    documents: ["Skills card (CSCS)", "Trade ticket", "First aid certificate", "Driving licence"],
    goals: ["Renew skills card", "Complete first aid training", "Finish snagging within a week"],
  },
  lettings: {
    departments: ["Lettings", "Property management", "Sales", "Client accounts"],
    jobTitles: [
      "Lettings negotiator",
      "Property manager",
      "Branch manager",
      "Inventory clerk",
      "Sales negotiator",
      "Client accounts manager",
    ],
    places: ["Branch", "On viewings"],
    expenses: ["Key cutting", "Advertising", "Property signs", "Parking & tolls", "Fuel"],
    documents: ["Lettings qualification", "Driving licence", "DBS check"],
    goals: ["Reduce empty days", "Renew every safety check on time", "Take on new landlords"],
  },
  hr_services: {
    departments: ["Advisory", "Recruitment", "Payroll"],
    jobTitles: ["HR adviser", "HR consultant", "Recruitment consultant", "Payroll specialist", "Resourcer"],
    places: ["Client site"],
    expenses: ["Job adverts", "Client meetings", "Software"],
    documents: ["CIPD certificate", "Confidentiality agreement"],
    goals: ["Reply to clients within one day", "Fill vacancies faster"],
  },
  charity: {
    departments: ["Fundraising", "Services", "Volunteering", "Safeguarding"],
    jobTitles: [
      "Fundraiser",
      "Project worker",
      "Volunteer coordinator",
      "Service manager",
      "Community outreach worker",
      "Chief executive",
    ],
    places: ["Community centre", "Outreach", "Charity shop"],
    expenses: ["Volunteer expenses", "Event costs", "Venue hire", "Activity materials"],
    documents: ["DBS check", "Safeguarding certificate", "Funding agreement"],
    goals: ["Apply for three grants", "Recruit new volunteers", "Complete safeguarding training"],
  },
  general: {
    departments: ["Sales", "Operations", "Customer service"],
    jobTitles: ["Shop assistant", "Sales adviser", "Supervisor", "Driver", "Customer service adviser"],
    places: ["Shop", "Warehouse", "On the road"],
    expenses: ["Stock", "Fuel", "Postage", "Software"],
    documents: ["Driving licence"],
    goals: ["Increase repeat customers"],
  },
  business_consulting: {
    departments: ["Consulting", "Business development", "Research"],
    jobTitles: ["Consultant", "Senior consultant", "Analyst", "Project manager", "Partner"],
    places: ["Client site"],
    expenses: ["Client meetings", "Software", "Research"],
    documents: ["Confidentiality agreement", "Professional certificate"],
    goals: ["Keep projects within hours", "Win two new clients"],
  },
  education: {
    departments: ["Teaching", "Student support", "Admissions"],
    jobTitles: ["Tutor", "Teacher", "Teaching assistant", "Course leader", "Admissions officer", "Exams officer"],
    places: ["Classroom", "Online"],
    expenses: ["Teaching materials", "Exam fees", "Venue hire", "Software"],
    documents: ["DBS check", "Teaching qualification", "Safeguarding certificate"],
    goals: ["Improve learner feedback", "Complete safeguarding training"],
  },
  healthcare: {
    departments: ["Clinical", "Care", "Reception", "Governance"],
    jobTitles: [
      "Registered nurse",
      "Healthcare assistant",
      "Care worker",
      "Practice manager",
      "Receptionist",
      "Physiotherapist",
    ],
    places: ["Clinic", "Ward", "Home visits"],
    expenses: ["Uniform", "Clinical supplies", "Professional registration", "Parking & tolls"],
    documents: ["DBS check", "Professional registration", "Mandatory training", "Immunisation confirmation"],
    goals: ["Complete mandatory training", "Reduce uncovered shifts"],
  },
  legal_services: {
    departments: ["Conveyancing", "Family", "Private client", "Commercial", "Disputes"],
    jobTitles: [
      "Solicitor",
      "Paralegal",
      "Legal secretary",
      "Trainee solicitor",
      "Legal executive",
      "Practice manager",
    ],
    places: ["Court", "Client site"],
    expenses: ["Court fees", "Search fees", "Client meetings", "Practising certificate"],
    documents: ["Practising certificate", "Confidentiality agreement"],
    goals: ["Send client care letters within two days", "Complete yearly training"],
  },
};

/** The industry's own suggestions first, then the ones that suit everyone. */
export function tailoringFor(industry: string | null): Tailoring {
  const own = BY_INDUSTRY[industry ?? ""] ?? {};
  const join = (key: keyof Tailoring) => [...new Set([...(own[key] ?? []), ...COMMON[key]])];
  return {
    departments: join("departments"),
    jobTitles: join("jobTitles"),
    places: join("places"),
    expenses: [...join("expenses"), "Other"],
    documents: [...join("documents"), "Other"],
    goals: join("goals"),
  };
}
