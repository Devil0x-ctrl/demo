interface SectorWords {
  /** People who work for the company without being staff. */
  outsideHelp: string;
  customers: string;
  /** Papers staff must keep up to date. */
  papers: string;
  spending: string;
  skill: string;
  offer: string;
  charge: string;
  licences: string;
  places: string;
}

const ANY: SectorWords = {
  outsideHelp: "freelancers and agency workers",
  customers: "customers",
  papers: "contracts and driving licences",
  spending: "stock, fuel and postage",
  skill: "drive the van or close the shop",
  offer: "a quote for a customer",
  charge: "what you sold or fixed",
  licences: "employers' liability insurance",
  places: "the shop, the workshop or the road",
};

const WORDS: Record<string, SectorWords> = {
  construction: {
    outsideHelp: "groundworkers and scaffolders",
    customers: "clients",
    papers: "skills cards and trade tickets",
    spending: "materials, tool hire and fuel",
    skill: "put up scaffolding or give first aid",
    offer: "a price for an extension",
    charge: "labour and materials",
    licences: "CIS registration and public liability insurance",
    places: "each site",
  },
  lettings: {
    outsideHelp: "cleaners and handymen",
    customers: "landlords",
    papers: "driving licences and lettings qualifications",
    spending: "key cutting, signs and parking",
    skill: "write an inventory or value a home",
    offer: "a management offer for a landlord",
    charge: "management fees and repairs",
    licences: "your redress scheme and client money protection",
    places: "the branch and viewings",
  },
  hr_services: {
    outsideHelp: "associate advisers",
    customers: "clients",
    papers: "CIPD certificates and confidentiality agreements",
    spending: "job adverts and client meetings",
    skill: "run a mediation or a payroll",
    offer: "a monthly HR package for a client",
    charge: "monthly support and placements",
    licences: "professional indemnity insurance",
    places: "the office and client sites",
  },
  charity: {
    outsideHelp: "freelance trainers and event crew",
    customers: "funders and partners",
    papers: "DBS checks and safeguarding certificates",
    spending: "venue hire and activity materials",
    skill: "lead a youth session or write a grant bid",
    offer: "an offer to run a service for a council",
    charge: "services and room hire",
    licences: "your annual return date",
    places: "the centre and outreach",
  },
  business_consulting: {
    outsideHelp: "associate consultants",
    customers: "clients",
    papers: "confidentiality agreements",
    spending: "client meetings, travel and software",
    skill: "run a workshop or build a forecast",
    offer: "a project for a client",
    charge: "days and fixed fees",
    licences: "professional indemnity insurance",
    places: "the office and client sites",
  },
  education: {
    outsideHelp: "supply teachers and tutors",
    customers: "schools, parents and employers",
    papers: "DBS checks and teaching qualifications",
    spending: "books, exam fees and venue hire",
    skill: "teach first aid or mark exams",
    offer: "a course for an employer",
    charge: "course places and exam fees",
    licences: "awarding body approval",
    places: "each classroom and online",
  },
  healthcare: {
    outsideHelp: "agency nurses and carers",
    customers: "the NHS, councils and private customers",
    papers: "professional registrations and DBS checks",
    spending: "uniforms and clinical supplies",
    skill: "give medication or take blood",
    offer: "a care service for a council",
    charge: "shifts and visits",
    licences: "your care regulator registration",
    places: "the clinic and home visits",
  },
  legal_services: {
    outsideHelp: "agency paralegals and consultants",
    customers: "clients",
    papers: "practising certificates",
    spending: "court and search fees",
    skill: "handle a lease or appear in court",
    offer: "a fixed-fee estimate for a client",
    charge: "your time and search fees",
    licences: "professional indemnity insurance",
    places: "the office and court",
  },
};

export const sectorWords = (industry: string | null): SectorWords => WORDS[industry ?? ""] ?? ANY;
export const many = (count: number, one: string, more = `${one}s`) => `${count} ${count === 1 ? one : more}`;
