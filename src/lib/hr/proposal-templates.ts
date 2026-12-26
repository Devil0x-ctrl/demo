import type { InvoiceLine, WorkValues } from "./types";
import { num, roundPounds, text } from "./work/helpers";

export interface PriceQuestion {
  name: string;
  label: string;
  /** Filled in from the linked project or property. */
  from?: string;
  /** Filled in when the record has no answer. */
  start?: number;
  max?: number;
}

export interface PriceHelper {
  questions: PriceQuestion[];
  build: (answers: Record<string, number>, vatRate: number) => InvoiceLine[];
}

export interface ProposalTemplate {
  id: string;
  industry: string;
  label: string;
  description: string;
  /** The record this is usually written for, and the kinds it suits. */
  module?: string;
  kinds?: string[];
  introduction: string;
  scope: string[];
  exclusions: string[];
  vatRate?: 0 | 5 | 20;
  vatNote?: string;
  price?: PriceHelper;
}

export const DEFAULT_TERMS =
  "The price covers only the work listed here. Any change or extra work is agreed in writing, with its price, before it starts.";

const line = (
  description: string,
  quantity: number,
  unit_price: number,
  vat_rate: number,
  is_labour = true,
): InvoiceLine => ({ description, quantity, unit_price: roundPounds(unit_price), vat_rate, is_labour });

/** Floor area times a price for each square metre, split into labour and materials. */
const byArea = (work: string): PriceHelper => ({
  questions: [
    { name: "area", label: "Area (m²)", from: "floor_area" },
    { name: "rate", label: "Your price for each m² (£)" },
    { name: "labour", label: "How much is labour? (%)", start: 50, max: 100 },
  ],
  build: ({ area, rate, labour }, vatRate) => {
    const labourRate = roundPounds((rate * labour) / 100);
    return [
      line(`${work}: labour`, area, labourRate, vatRate),
      line(`${work}: materials`, area, rate - labourRate, vatRate, false),
    ].filter((row) => row.unit_price > 0);
  },
});

const byPercent = (work: string, baseLabel: string, from: string, periods?: string): PriceHelper => ({
  questions: [
    { name: "base", label: baseLabel, from },
    { name: "percent", label: "Your fee (%)", from: "fee_percent", max: 100 },
    ...(periods ? [{ name: "periods", label: periods, start: 12 }] : []),
  ],
  build: ({ base, percent, periods: count }, vatRate) => [
    line(`${work} (${percent}%)`, periods ? count : 1, (base * percent) / 100, vatRate),
  ],
});

const byUnit = (
  work: string,
  unitLabel: string,
  priceLabel: string,
  from?: string,
  priceFrom?: string,
): PriceHelper => ({
  questions: [
    { name: "units", label: unitLabel, from },
    { name: "price", label: priceLabel, from: priceFrom },
  ],
  build: ({ units, price }, vatRate) => [line(work, units, price, vatRate)],
});

const NEW_HOME_VAT =
  "Building a new house or flat can be 0% VAT if conditions are met. Check they apply before you send this.";
const REDUCED_VAT =
  "Some conversions, and homes empty for 2 years or more, can be charged at 5%. Change the VAT rate below if yours qualifies.";

export const PROPOSAL_TEMPLATES: ProposalTemplate[] = [
  {
    id: "new_build",
    industry: "construction",
    label: "New build",
    description: "New houses, flats or buildings",
    module: "projects",
    kinds: ["new_build"],
    introduction:
      "Thank you for asking us to price your new build. This proposal sets out what we will build and what it will cost.",
    scope: [
      "Site set-up, welfare and safety arrangements",
      "Groundworks, foundations and drainage",
      "Structure, walls and roof",
      "Windows, doors and external finishes",
      "Electrics, plumbing and heating",
      "Plastering, joinery and decoration",
      "Clearing the site and handing over",
    ],
    exclusions: [
      "Planning and building control fees",
      "Utility connection charges",
      "Unexpected ground conditions",
      "Furniture and landscaping",
    ],
    vatRate: 0,
    vatNote: NEW_HOME_VAT,
    price: byArea("New build"),
  },
  {
    id: "extension",
    industry: "construction",
    label: "Extension",
    description: "Adding rooms or space",
    module: "projects",
    kinds: ["extension"],
    introduction: "Thank you for inviting us to look at your extension. Here is what we will do and what it will cost.",
    scope: [
      "Foundations and drainage changes",
      "Walls, floor and roof",
      "Opening through to the existing building",
      "Windows and doors",
      "Electrics, plumbing and heating",
      "Plastering and making good",
    ],
    exclusions: [
      "Planning and building control fees",
      "Party wall agreements",
      "Kitchens, bathrooms and flooring unless listed",
    ],
    price: byArea("Extension"),
  },
  {
    id: "loft_conversion",
    industry: "construction",
    label: "Loft conversion",
    description: "Turning a loft into rooms",
    module: "projects",
    kinds: ["loft"],
    introduction: "Thank you for asking us about your loft conversion. This sets out the work and the price.",
    scope: [
      "Structural supports and floor",
      "Stairs",
      "Roof windows or dormer",
      "Insulation and fire safety work",
      "Electrics, plumbing and heating",
      "Plastering and joinery",
    ],
    exclusions: [
      "Planning and building control fees",
      "Party wall agreements",
      "Decoration and flooring unless listed",
    ],
    price: byArea("Loft conversion"),
  },
  {
    id: "conversion",
    industry: "construction",
    label: "Conversion",
    description: "Changing how a building is used",
    module: "projects",
    kinds: ["conversion"],
    introduction: "Thank you for asking us to price this conversion. The work and price are set out below.",
    scope: [
      "Strip-out and safe disposal",
      "Structural changes",
      "New layout, walls and doors",
      "Fire, sound and heat insulation",
      "Electrics, plumbing and heating",
      "Finishes and handover",
    ],
    exclusions: ["Planning and building control fees", "Asbestos removal unless listed", "Furniture"],
    vatNote: REDUCED_VAT,
    price: byArea("Conversion"),
  },
  {
    id: "refurbishment",
    industry: "construction",
    label: "Refurbishment",
    description: "Kitchens, bathrooms and renovation",
    module: "projects",
    kinds: ["refurbishment", "maintenance"],
    introduction: "Thank you for showing us round. Here is our price for the work we discussed.",
    scope: [
      "Protecting the areas we work in",
      "Removing old fittings",
      "Repairs and preparation",
      "Fitting the new items listed",
      "Decoration and making good",
      "Removing our waste",
    ],
    exclusions: ["Hidden damage found during the work", "Asbestos removal unless listed"],
    vatNote: REDUCED_VAT,
  },
  {
    id: "commercial_fit_out",
    industry: "construction",
    label: "Commercial fit-out",
    description: "Shops, offices and units",
    module: "projects",
    kinds: ["fit_out"],
    introduction: "Thank you for the chance to price your fit-out. This covers the work needed to get you open.",
    scope: [
      "Strip-out",
      "Partitions, ceilings and doors",
      "Lighting, power and data",
      "Heating and ventilation",
      "Floors and decoration",
      "Snagging and handover",
    ],
    exclusions: ["Landlord approvals", "Furniture, signs and IT equipment unless listed"],
    price: byArea("Fit-out"),
  },
  {
    id: "groundworks_roofing",
    industry: "construction",
    label: "Groundworks or roofing",
    description: "Trade work priced by area",
    module: "projects",
    kinds: ["groundworks", "roofing"],
    introduction: "Thank you for asking us to price this work. Our price and what it covers are below.",
    scope: [
      "Safe access and site set-up",
      "Removing and clearing old materials",
      "Supplying and laying new materials",
      "Checking and finishing",
      "Clearing the site",
    ],
    exclusions: ["Problems hidden until work starts", "Permits and road closures"],
    price: byArea("Work"),
  },
  {
    id: "full_management",
    industry: "lettings",
    label: "Full management",
    description: "Everything handled for the landlord",
    module: "properties",
    kinds: ["flat", "house", "bungalow", "studio", "room", "hmo", "commercial"],
    introduction:
      "Thank you for talking to us about managing your property. Here is what we would do for you each month.",
    scope: [
      "Advertising and viewings",
      "Referencing and right to rent checks",
      "Preparing the tenancy agreement",
      "Registering the deposit",
      "Collecting rent and sending statements",
      "Arranging repairs and safety checks",
      "Regular property visits",
    ],
    exclusions: ["The cost of repairs and safety checks", "Legal costs", "Empty periods"],
    price: byPercent("Full management", "Monthly rent (£)", "monthly_rent", "Months"),
  },
  {
    id: "rent_collection",
    industry: "lettings",
    label: "Rent collection",
    description: "You collect, the landlord manages",
    module: "properties",
    introduction: "Thank you for asking about our rent collection service. This is what it covers.",
    scope: [
      "Setting up the rent payments",
      "Collecting rent each month",
      "Sending a monthly statement",
      "Chasing late rent",
    ],
    exclusions: ["Repairs and property visits", "Legal action for unpaid rent"],
    price: byPercent("Rent collection", "Monthly rent (£)", "monthly_rent", "Months"),
  },
  {
    id: "tenant_find",
    industry: "lettings",
    label: "Tenant find",
    description: "Find a tenant, then hand over",
    module: "properties",
    introduction: "Thank you for asking us to find a tenant for your property. Here is how it works.",
    scope: [
      "Photos and advertising",
      "Accompanied viewings",
      "Referencing and right to rent checks",
      "Preparing the tenancy agreement",
      "Move-in and handover to you",
    ],
    exclusions: ["Managing the tenancy", "Safety certificates unless listed"],
    price: byPercent("Tenant find", "Yearly rent (£)", "yearly_rent"),
  },
  {
    id: "sale_agency",
    industry: "lettings",
    label: "Selling a property",
    description: "Estate agency service for an owner",
    module: "properties",
    introduction:
      "Thank you for asking us to sell your property. This sets out our service and our fee, which is due on completion.",
    scope: [
      "Valuation advice",
      "Photos, floor plan and advertising",
      "Accompanied viewings",
      "Negotiating offers",
      "Keeping the sale moving to completion",
    ],
    exclusions: ["Solicitor's fees", "Energy certificate unless listed"],
    price: byPercent("Sales fee", "Asking price (£)", "asking_price"),
  },
  {
    id: "hr_retainer",
    industry: "hr_services",
    label: "HR retainer",
    description: "Ongoing monthly support",
    module: "client_accounts",
    kinds: ["retainer"],
    introduction: "Thank you for talking to us about HR support. This is what you would get each month.",
    scope: [
      "Phone and email advice",
      "Help with employee issues",
      "Contracts and letters",
      "Yearly review of your policies",
      "Updates when employment law changes",
    ],
    exclusions: ["Tribunal representation", "On-site meetings unless listed"],
    price: byUnit("Monthly HR support", "Months", "Monthly fee (£)", undefined, "monthly_fee"),
  },
  {
    id: "recruitment",
    industry: "hr_services",
    label: "Recruitment",
    description: "A fee based on the salary",
    module: "placements",
    introduction: "Thank you for asking us to fill this role. Here is what we will do and how our fee works.",
    scope: [
      "Agreeing the brief with you",
      "Advertising and searching",
      "Screening candidates",
      "Sending you a shortlist",
      "Arranging interviews",
      "Managing the offer",
    ],
    exclusions: ["Job board costs unless listed", "Background checks unless listed"],
    price: byPercent("Recruitment fee", "Yearly salary (£)", "salary"),
  },
  {
    id: "payroll_service",
    industry: "hr_services",
    label: "Payroll service",
    description: "Priced for each employee",
    module: "client_accounts",
    kinds: ["payroll"],
    introduction: "Thank you for asking about payroll. This covers everything from payslips to HMRC reporting.",
    scope: [
      "Running payroll each pay day",
      "Payslips for every employee",
      "Reporting to HMRC",
      "Pension contribution files",
      "Starters, leavers and year-end forms",
    ],
    exclusions: ["Paying staff from your bank account", "Correcting earlier years"],
    price: byUnit("Payroll, each employee, one month", "Employees", "Price each a month (£)", "employees"),
  },
  {
    id: "hr_project",
    industry: "hr_services",
    label: "HR project",
    description: "Handbook, audit or restructure",
    module: "client_accounts",
    kinds: ["project"],
    introduction: "Thank you for the opportunity to help with this project. The steps and cost are below.",
    scope: [
      "First meeting and review of what you have",
      "Written findings",
      "Drafting the documents agreed",
      "One round of changes",
      "Helping you explain it to staff",
    ],
    exclusions: ["Legal advice on disputes", "Extra rounds of changes"],
  },
  {
    id: "partnership",
    industry: "charity",
    label: "Company partnership",
    description: "Ask a business to support you",
    introduction: "Thank you for your interest in supporting our work. Here is what a partnership could look like.",
    scope: [
      "The project your support would fund",
      "Volunteering days for your team",
      "Regular updates on the difference you make",
      "Thanking you in our news and events",
    ],
    exclusions: ["Using our logo without agreeing it first"],
  },
  {
    id: "commissioned_service",
    industry: "charity",
    label: "Service for a funder",
    description: "A council or funder pays you to deliver",
    module: "programmes",
    kinds: ["service"],
    introduction: "This proposal explains the service we would run, who it would help and what it would cost.",
    scope: [
      "Who we will help and how they join",
      "What each person receives",
      "Safeguarding and staff training",
      "How we measure results",
      "Reports to you",
    ],
    exclusions: ["People outside the agreed area", "Costs above the agreed budget"],
    price: byUnit("Service for each person", "People helped", "Cost for each person (£)", "people_helped"),
  },
  {
    id: "event_sponsorship",
    industry: "charity",
    label: "Event sponsorship",
    description: "Ask for sponsors for an event",
    module: "programmes",
    kinds: ["event"],
    introduction: "We would love you to sponsor our event. Here is what you would get.",
    scope: ["Your name on event materials", "A mention on the day", "Places for your team", "Photos afterwards"],
    exclusions: ["Printing extra materials for you"],
  },
  {
    id: "one_off_job",
    industry: "general",
    label: "One-off job",
    description: "A single piece of work",
    module: "jobs",
    kinds: ["one_off", "booking"],
    introduction: "Thank you for getting in touch. Here is our price for the work you asked about.",
    scope: ["The work we discussed", "All materials listed in the price", "Tidying up when we finish"],
    exclusions: ["Anything not listed above"],
  },
  {
    id: "service_contract",
    industry: "general",
    label: "Repeat service",
    description: "Regular work on a contract",
    module: "jobs",
    kinds: ["repeat"],
    introduction: "Thank you for asking about a regular service. This is what we would do each time and what it costs.",
    scope: ["A visit on the days agreed", "The tasks listed for each visit", "One contact for any problems"],
    exclusions: ["Extra visits", "Parts and materials unless listed"],
    price: byUnit("Service visit", "Visits", "Price for each visit (£)", undefined, "price"),
  },
  {
    id: "product_supply",
    industry: "general",
    label: "Supplying products",
    description: "Priced by quantity",
    module: "jobs",
    kinds: ["order"],
    introduction: "Thank you for your enquiry. Here is our quotation for the goods you need.",
    scope: ["The goods listed", "Packing"],
    exclusions: ["Installation unless listed"],
    price: byUnit("Goods", "Quantity", "Price each (£)", "quantity"),
  },
  {
    id: "consulting_project",
    industry: "business_consulting",
    label: "Consulting project",
    description: "A fixed piece of work",
    module: "engagements",
    kinds: ["project", "review"],
    introduction: "Thank you for the time you spent with us. This is how we suggest tackling the problem.",
    scope: [
      "Kick-off meeting and plan",
      "Interviews and review of your information",
      "Findings and recommendations",
      "Presentation to your team",
      "A plan for what to do next",
    ],
    exclusions: ["Travel costs unless listed", "Putting the recommendations in place"],
    price: byUnit("Consultant days", "Days", "Day rate (£)"),
  },
  {
    id: "consulting_retainer",
    industry: "business_consulting",
    label: "Monthly retainer",
    description: "Ongoing advice",
    module: "engagements",
    kinds: ["retainer"],
    introduction: "Thank you for asking about ongoing support. Here is what we would provide each month.",
    scope: ["An agreed number of hours each month", "A monthly review meeting", "Phone and email advice in between"],
    exclusions: ["Hours above the monthly allowance"],
    price: byUnit("Monthly retainer", "Months", "Monthly fee (£)", undefined, "fee"),
  },
  {
    id: "training_course",
    industry: "education",
    label: "Training for a group",
    description: "A course for a company or school",
    module: "courses",
    introduction: "Thank you for asking us to train your team. Here is what the course covers and what it costs.",
    scope: [
      "Agreeing what learners need",
      "Delivering the course",
      "Course materials for each learner",
      "Feedback and certificates of attendance",
    ],
    exclusions: ["Room hire and refreshments unless listed", "Exam fees unless listed"],
    price: byUnit("Training place", "Learners", "Price for each learner (£)", "places", "price"),
  },
  {
    id: "care_contract",
    industry: "healthcare",
    label: "Service contract",
    description: "Regular services for an organisation",
    module: "service_contracts",
    introduction:
      "This proposal sets out the service we would provide, how it would be staffed and what it would cost.",
    scope: [
      "The service and opening hours",
      "Staff numbers and qualifications",
      "Safeguarding and quality checks",
      "Cover for absence",
      "Monthly reports",
    ],
    exclusions: ["Services outside the agreed hours", "Equipment unless listed"],
    price: byUnit("Service for one month", "Months", "Monthly price (£)", undefined, "monthly_value"),
  },
  {
    id: "fixed_fee_matter",
    industry: "legal_services",
    label: "Fixed fee",
    description: "One price for the matter",
    module: "matters",
    introduction:
      "Thank you for asking us to act for you. This is an estimate of the work and our fee. A client care letter follows if you go ahead.",
    scope: [
      "First meeting and advice",
      "Preparing the documents listed",
      "Dealing with the other side",
      "Updates at each stage",
    ],
    exclusions: ["Court fees, search fees and other costs paid to others", "Work caused by a dispute"],
    price: byUnit("Fixed fee", "Number of matters", "Fee (£)", undefined, "fixed_fee"),
  },
  {
    id: "hourly_matter",
    industry: "legal_services",
    label: "Hourly rate",
    description: "An estimate of hours",
    module: "matters",
    introduction:
      "Thank you for asking us to act for you. This is an estimate, and we will tell you before we go over it. A client care letter follows if you go ahead.",
    scope: ["Reviewing your papers", "Advice in writing", "Letters and calls on your behalf", "Updates on time spent"],
    exclusions: ["Court fees, search fees and other costs paid to others"],
    price: byUnit("Professional time", "Hours", "Hourly rate (£)", undefined, "hourly_rate"),
  },
];

export const GENERAL_TEMPLATE: ProposalTemplate = {
  id: "blank",
  industry: "",
  label: "Start from blank",
  description: "Write your own",
  introduction: "",
  scope: [],
  exclusions: [],
};

export const templatesFor = (industry: string | null) => [
  ...PROPOSAL_TEMPLATES.filter((template) => template.industry === industry),
  GENERAL_TEMPLATE,
];

export const findTemplate = (id: string) =>
  PROPOSAL_TEMPLATES.find((template) => template.id === id) ?? GENERAL_TEMPLATE;

/** The template that best fits a record, going by what kind of thing it is. */
export function suggestTemplate(
  industry: string | null,
  module: string,
  values: WorkValues,
): ProposalTemplate | undefined {
  const fits = templatesFor(industry).filter((template) => template.module === module);
  if (module === "properties") {
    const wanted = text(values.listing) === "sale" ? "sale_agency" : text(values.service);
    return fits.find((template) => template.id === wanted) ?? fits[0];
  }
  if (module === "matters") {
    return fits.find(
      (template) => template.id === (text(values.fee_type) === "hourly" ? "hourly_matter" : "fixed_fee_matter"),
    );
  }
  return fits.find((template) => template.kinds?.includes(text(values.kind))) ?? fits.at(0);
}

/** Answers already known from the linked record. */
export function startingAnswers(helper: PriceHelper, values: WorkValues | undefined): Record<string, string> {
  const known: WorkValues = { ...values, yearly_rent: num(values?.monthly_rent) * 12 };
  return Object.fromEntries(
    helper.questions.map((question) => {
      const value = question.from ? num(known[question.from]) : 0;
      return [question.name, String(value || (question.start ?? ""))];
    }),
  );
}
