import {
  BriefcaseBusiness,
  Building2,
  HardHat,
  HeartHandshake,
  KeyRound,
  type LucideIcon,
  Scale,
  School,
  Stethoscope,
  Store,
} from "lucide-react";

export interface SuggestedRecord {
  name: string;
  why: string;
  source: string;
}

export interface Industry {
  value: string;
  label: string;
  description: string;
  icon: LucideIcon;
  /** Licences and memberships to consider, on top of the ones every employer needs. */
  records: SuggestedRecord[];
  /** Extra starter tasks: title and days from the first day. */
  starterTasks: [title: string, days: number][];
  /** Offers Construction Industry Scheme options on invoices. */
  usesCis?: boolean;
}

/** Applies to nearly every employer in Great Britain. */
export const COMMON_RECORDS: SuggestedRecord[] = [
  {
    name: "Employers' liability insurance",
    why: "Required as soon as you employ someone, with cover of at least £5 million.",
    source: "https://www.gov.uk/employers-liability-insurance",
  },
  {
    name: "ICO data protection fee",
    why: "Due every year if you use personal information, unless you are exempt.",
    source: "https://ico.org.uk/fee/",
  },
];

export const INDUSTRIES: Industry[] = [
  {
    value: "construction",
    label: "Construction",
    description: "Builders, trades and site teams",
    icon: HardHat,
    usesCis: true,
    records: [
      {
        name: "Construction Industry Scheme registration",
        why: "Contractors must register. Registered subcontractors have less tax deducted from their pay.",
        source: "https://www.gov.uk/what-is-the-construction-industry-scheme",
      },
      {
        name: "Public liability insurance",
        why: "Usually optional by law, but many clients and sites ask for it.",
        source: "https://www.gov.uk/employers-liability-insurance",
      },
    ],
    starterTasks: [
      ["Complete site safety induction", 0],
      ["Check skills cards, tickets and training records", -1],
      ["Issue protective equipment", 0],
    ],
  },
  {
    value: "lettings",
    label: "Lettings agency",
    description: "Letting agents and property managers",
    icon: KeyRound,
    records: [
      {
        name: "Property redress scheme membership",
        why: "Letting agents and property managers in England or Wales must join one.",
        source: "https://www.gov.uk/redress-scheme-estate-agencies",
      },
      {
        name: "Client money protection scheme membership",
        why: "Required for private rented sector agents in England who hold clients' money.",
        source: "https://www.gov.uk/client-money-protection-scheme-property-agents",
      },
    ],
    starterTasks: [
      ["Explain how client money must be handled", 0],
      ["Explain the complaints process and redress scheme", 3],
      ["Train on right-to-rent checks", 7],
    ],
  },
  {
    value: "hr_services",
    label: "HR & recruitment firm",
    description: "HR consultants, payroll bureaus and recruiters",
    icon: BriefcaseBusiness,
    records: [],
    starterTasks: [
      ["Sign confidentiality agreement for client data", 0],
      ["Train on handling client employee records", 5],
    ],
  },
  {
    value: "charity",
    label: "Charity",
    description: "Charities, trusts and community groups",
    icon: HeartHandshake,
    records: [
      {
        name: "Charity annual return",
        why: "Track the date if your charity has to send one to its regulator.",
        source: "https://www.gov.uk/send-charity-annual-return",
      },
    ],
    starterTasks: [
      ["Decide whether the role needs a DBS check", -7],
      ["Read and discuss the safeguarding policy", 0],
    ],
  },
  {
    value: "general",
    label: "Simple business",
    description: "Shops, offices, trades and services",
    icon: Store,
    records: [],
    starterTasks: [],
  },
  {
    value: "business_consulting",
    label: "Business consultancy",
    description: "Consultancies and professional services",
    icon: Building2,
    records: [],
    starterTasks: [["Sign confidentiality agreement", 0]],
  },
  {
    value: "education",
    label: "Education",
    description: "Schools, colleges and training providers",
    icon: School,
    records: [],
    starterTasks: [["Decide which safeguarding checks the role needs", -7]],
  },
  {
    value: "healthcare",
    label: "Healthcare",
    description: "Clinics, care providers and healthcare teams",
    icon: Stethoscope,
    records: [],
    starterTasks: [["Check professional registration and DBS requirements", -7]],
  },
  {
    value: "legal_services",
    label: "Legal services",
    description: "Law firms and legal practices",
    icon: Scale,
    records: [],
    starterTasks: [["Sign confidentiality agreement", 0]],
  },
];

/** The two we know best come first wherever people choose. Every other kind is still offered. */
const isMain = ({ value }: Industry) => ["construction", "lettings"].includes(value);
export const MAIN_INDUSTRIES = INDUSTRIES.filter(isMain);
export const OTHER_INDUSTRIES = INDUSTRIES.filter((industry) => !isMain(industry));

export const findIndustry = (value: string | null) => INDUSTRIES.find((industry) => industry.value === value);

export const suggestedRecords = (value: string | null) => [...COMMON_RECORDS, ...(findIndustry(value)?.records ?? [])];
