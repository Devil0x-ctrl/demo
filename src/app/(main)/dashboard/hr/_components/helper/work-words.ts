/** What each kind of record is for: a question someone might ask, and a short answer. */
export const WORK_WORDS: Record<string, [title: string, what: string]> = {
  // Construction
  projects: [
    "Where is every job up to?",
    "Each building job from the first call to handover. It knows the safety rules, so it tells you when HSE must be told or a safety plan is missing.",
  ],
  variations: [
    "Are you paid for extra work?",
    "Clients often ask for changes halfway through. Write each one down with a price, get a yes in writing, then invoice it.",
  ],
  site_diary: [
    "What happened on site today?",
    "A short, dated note of each day: who was there, the weather, deliveries and delays. It protects you if there is an argument later.",
  ],
  site_safety: [
    "Is the site safe?",
    "Risk assessments, safety talks, inspections and accidents in one place. You are told when something must be checked again.",
  ],
  // Lettings
  properties: [
    "Which homes do you look after?",
    "Every home with its landlord, rent, fee and safety dates. It warns you before a gas or electrical check runs out.",
  ],
  tenancies: [
    "Who lives where?",
    "Each tenant, their rent and their deposit. It works out the legal deposit limit and counts down the 30 days you have to protect it.",
  ],
  viewings: [
    "Who is coming to see a home?",
    "Book viewings and note what people thought, so you know who to call back and what to tell the landlord.",
  ],
  repairs: [
    "What is broken, and who is fixing it?",
    "Tenants report problems from their own page. You choose a tradesperson, they quote and book, and big costs go to the landlord to agree.",
  ],
  landlord_leads: [
    "Which landlords could you win?",
    "Landlords who have been in touch, the rent you suggested and when to call them again.",
  ],
  applicants: [
    "Who is looking for a home?",
    "Write down what people need. Open anyone to see your homes that fit them, best match first.",
  ],
  offers: [
    "Who wants which home?",
    "Each offer with the landlord's answer. A yes becomes a tenancy without typing anything twice.",
  ],
  tenancy_notices: [
    "Is this rent rise or notice legal?",
    "Rent increases, people leaving and pet requests. It works out the earliest date you can use and warns you if it is too soon.",
  ],
  key_log: [
    "Who has the keys?",
    "Every set of keys has a number, a holder and a date it is due back. Late ones are easy to see.",
  ],
  inspections: [
    "What state is each home in?",
    "Inventories, routine visits and check-outs, with what you found in each room. A problem can become a repair in one click.",
  ],
  planned_work: [
    "What needs doing every year?",
    "Jobs that repeat, like boiler services and alarm tests. You are reminded 30 days before, then book it from here.",
  ],
  trades: [
    "Who can you send?",
    "The tradespeople you trust, with their insurance and Gas Safe numbers checked, so you never send the wrong person.",
  ],
  client_money: [
    "Where did each payment go?",
    "Every payment in and out of your client account. You normally add these on Rent & landlords, and correct one here.",
  ],
  // Charity
  donations: [
    "Who gave, and can you claim Gift Aid?",
    "Gifts from JustGiving, Donorbox, Stripe and others in one list. Gift Aid is worked out for you, and no gift is counted twice.",
  ],
  grants: [
    "Which funding are you going for?",
    "Each grant with its deadline, the answer and the reports you owe the funder, so nothing is sent late.",
  ],
  volunteers: [
    "Who gives their time?",
    "Your volunteers and trustees, and the checks each role needs, such as a DBS check before someone works with children.",
  ],
  programmes: [
    "What did you run, and who did it help?",
    "Projects and events with their budget, what has been spent and how many people they helped. Funders always ask for this.",
  ],
  // HR firms, consultants, schools, healthcare, law and simple businesses
  client_accounts: [
    "Which companies do you support?",
    "Each client with their monthly fee, the hours used and when the contract is up for renewal.",
  ],
  client_cases: [
    "Which client problems are open?",
    "Employee matters you are handling for clients, each with a next step and a date, so nobody is left waiting.",
  ],
  placements: [
    "Which jobs are you filling?",
    "Vacancies you are filling for clients. Your fee is worked out from the salary, ready to invoice when someone starts.",
  ],
  engagements: [
    "Are your projects still within budget?",
    "Client projects with the hours and fee you agreed. It warns you at 80% of the hours, while you can still do something about it.",
  ],
  courses: [
    "How full is each course?",
    "What you teach, when and where. Bookings are counted against the places, and it warns you if a course is overbooked.",
  ],
  course_bookings: [
    "Who has booked and paid?",
    "Everyone booked on a course, and whether they have paid. You can invoice them from here.",
  ],
  cover_requests: [
    "Which shifts still need someone?",
    "Shifts and clinics without cover, and whether they need a registered person. Never write patient details here.",
  ],
  equipment: [
    "Is your equipment safe to use?",
    "Each item with its last check and how often it needs one. You are reminded 30 days before the next.",
  ],
  service_contracts: [
    "Which contracts bring in the work?",
    "Agreements with the NHS, councils and private customers, with the monthly value and the end date.",
  ],
  matters: [
    "Which client matters are open?",
    "Each matter from enquiry to close. It lists the checks still missing, such as identity and conflicts of interest.",
  ],
  key_dates: [
    "Which deadlines can you not miss?",
    "Court and legal deadlines, each with one person responsible. They show on the home page 30 days before.",
  ],
  leads: [
    "Who might buy from you?",
    "People who have asked about your work, what it could be worth and when to call them back.",
  ],
  jobs: [
    "What work is booked in?",
    "Every job or order with its date, price and stage, so nothing is forgotten and everything is invoiced.",
  ],
  stock: [
    "What is running low?",
    "What you keep in stock and how many are left. It warns you when a count falls below the limit you set.",
  ],
  // People
  journeys: [
    "Is something big changing for someone?",
    "A new baby, a return to work, a house move or a new role. Choose what is happening and the right steps appear.",
  ],
  help_cases: [
    "Do you have a private question for HR?",
    "Staff ask about pay, leave or a worry. Only HR and the person who asked can read it.",
  ],
  articles: [
    "What do people keep asking?",
    "Write the answer once, such as how to book leave or report sickness. Everyone can read it, and so can the assistant.",
  ],
  assets: [
    "Who has the company's things?",
    "Laptops, vehicles, tools and keys, and who has each one. When someone leaves, you are told what to get back.",
  ],
  contractors: [
    "Who works for you but is not staff?",
    "Subcontractors and agency workers, with their day rate, end date and right-to-work check.",
  ],
  recognition: [
    "Did someone do something great?",
    "Write a short thank you and share it, so the whole company can see it.",
  ],
  job_openings: [
    "Which jobs are you hiring for?",
    "Each job with its pay range, approval and interview questions, all agreed before you advertise.",
  ],
  interviews: [
    "How did each interview go?",
    "The same score sheet for every candidate, so you compare people fairly and can show how you decided.",
  ],
  opportunities: [
    "Could someone you already have do it?",
    "Projects, mentoring and jobs, offered to your own people first. It shows who has the right skills.",
  ],
  reviews: [
    "How is each person doing?",
    "Write a fair review with real examples. The person only sees it once you share it.",
  ],
  check_ins: [
    "When did you last talk?",
    "Short, regular chats between a manager and each person. Both see the same notes, and it reminds you when the next one is due.",
  ],
  feedback: [
    "Do you have something helpful to say?",
    "Notes for someone at any time, not just once a year. You decide when to share them.",
  ],
  talent_reviews: [
    "Who is ready for more?",
    "Rate how well each person does now and how far they could go. It is private to HR and feeds the talent grid.",
  ],
  succession: [
    "What if a key person left?",
    "Your most important jobs, and who could step in now or later. Private to HR.",
  ],
  skills: [
    "What can everyone do?",
    "Each person's skills and level. A manager confirms them, and the skills map shows the gaps.",
  ],
  development: [
    "What does someone want to learn?",
    "Goals for learning and the steps to get there, ready to talk about at the next check-in.",
  ],
  training_courses: [
    "Which courses can people take?",
    "Your list of courses, who must do each one and how often. Assign them to people from here.",
  ],
  training: [
    "Is everyone's training up to date?",
    "Who finished which course, and when it runs out. You are told before a certificate expires.",
  ],
  shift_offers: [
    "Can someone not work their shift?",
    "They offer it here, a manager finds someone to cover it, and nobody is caught out on the day.",
  ],
  reward_statements: [
    "What is someone's job really worth?",
    "Salary, pension and benefits added up into one clear figure, to share with the person.",
  ],
  planned_roles: [
    "Which jobs might you add?",
    "Roles you may add or remove in the next year. They feed the workforce plan, so you see the cost before you hire.",
  ],
  // Spending
  bills: [
    "Which bills do you have to pay?",
    "Everything you owe suppliers and when. It spots a bill that looks like one you already have, before you pay twice.",
  ],
  suppliers: [
    "Are these suppliers safe to pay?",
    "Who you buy from, with their bank details checked by phone. That simple check stops most invoice fraud.",
  ],
  purchase_requests: [
    "Can we afford to buy this?",
    "People ask before they buy. Each request is checked against what is left in the budget.",
  ],
  budgets: [
    "How much is left to spend?",
    "What you planned to spend, with approved purchases taken off. It warns you at 80%.",
  ],
  contracts: [
    "Which agreements are you tied into?",
    "Phones, software, rent and suppliers. It works out the last day you can give notice, so nothing renews by surprise.",
  ],
  fixed_assets: [
    "What is the company worth in things?",
    "Vehicles, machines and buildings. Enter what each cost, and its value today is worked out for you.",
  ],
};
