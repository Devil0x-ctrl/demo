import Image, { type StaticImageData } from "next/image";
import Link from "next/link";

import { AppLogo } from "@/components/app-logo";
import { APP_CONFIG } from "@/config/app-config";
import { LEGAL } from "@/config/legal";
import { MONTHLY_PRICE, MOST_PEOPLE, TRIAL_DAYS } from "@/config/pricing";
import { demoLink } from "@/lib/demo/people";

import styles from "./landing.module.css";
import { Planner } from "./planner";
import checkShot from "./shots/check.webp";
import clearedShot from "./shots/cleared.webp";
import invoiceShot from "./shots/invoice.webp";

const DEMO = "/demo";
const CHECK = demoLink("owner", "/dashboard/hr/employer-check");

/** Dates from Acas, https://www.acas.org.uk/employment-rights-act-2025, and the Home Office right-to-work guide. Read on 2 January 2027. */
const CHANGES = [
  {
    date: "2027-01-01",
    label: "1 January 2027",
    law: "Employees can claim unfair dismissal after six months, not two years. The limit on compensation has gone.",
    app: "Tells you before each person on probation reaches six months.",
  },
  {
    date: "2026-10-30",
    label: "30 October 2026",
    law: "Employers must take all reasonable steps to prevent sexual harassment, including by customers.",
    app: "Flags it when none of your published policies covers harassment.",
  },
  {
    date: "2026-10-01",
    label: "1 October 2026",
    law: "Right-to-work checks also cover individual subcontractors who start from this date. Fines go up to £45,000 a person.",
    app: "Shows who is cleared to start, who is not, and keeps the proof.",
  },
  {
    date: "2026-10-01",
    label: "1 October 2026",
    law: "People have six months, not three, to take most claims to a tribunal.",
    app: "Keeps contracts, reviews and decisions with the person they belong to.",
  },
  {
    date: "2026-04-06",
    label: "6 April 2026",
    law: "Employers must keep holiday and holiday pay records for six years.",
    app: "Records each holiday as it is approved, ready to download.",
  },
] as const;

const SHOTS: { image: StaticImageData; alt: string; title: string; text: string }[] = [
  {
    image: checkShot,
    alt: "The employer check, with each rule marked as done or to do",
    title: "It reads your records and tells you what is missing",
    text: "Contracts, right to work, insurance, policies and long hours, checked against what UK law expects. Each gap has a button that takes you to the fix.",
  },
  {
    image: clearedShot,
    alt: "A list of employees and subcontractors, each marked as cleared or not cleared to work",
    title: "Know who can start on Monday",
    text: "Employees and subcontractors in one list. Anyone without a right-to-work check is at the top, then anyone missing a contract, training or a card. If you let someone start early, it asks why and keeps the answer.",
  },
  {
    image: invoiceShot,
    alt: "An invoice with the company's logo, ready to send",
    title: "The rest of the office work is here too",
    text: "Rota, timesheets, expenses, proposals and invoices use the same people and customers, so nothing is typed in twice.",
  },
];

const PEOPLE = [
  { as: "owner", name: "The owner", sees: "Everything, and what needs a decision today" },
  { as: "manager", name: "A site or line manager", sees: "Their own team's leave, rota and hours. No pay" },
  { as: "employee", name: "An employee", sees: "Their own shifts, leave, expenses and training" },
] as const;

const TRADES = [
  { value: "construction", name: "Construction", sees: "Projects, variations, site safety, CIS on invoices" },
  { value: "lettings", name: "Lettings agencies", sees: "Tenancies, repairs, rent and safety certificates" },
] as const;

const QUESTIONS = [
  {
    ask: "Does it run my payroll?",
    answer:
      "It gets payroll ready: hours, pay rates, expenses and time off in one place, checked and approved, then downloaded for your accountant or payroll software. It does not send anything to HMRC.",
  },
  {
    ask: "Is this legal advice?",
    answer:
      "No. It compares your records with published Acas and GOV.UK guidance for England, Scotland and Wales, and links to the source of each rule. Get advice before you dismiss someone.",
  },
  {
    ask: "Who can see our information?",
    answer:
      "Each company's records are kept apart in the database itself, not just on screen. Inside your company, each person sees only what their role allows. The AI assistant follows the same rules.",
  },
  {
    ask: "What can the assistant answer?",
    answer:
      "Questions about your own records, in plain words: who is off next week, which invoices are late, how much holiday someone has left. Anything it writes, such as a payment reminder, waits for you to send it.",
  },
  {
    ask: "Can I try it without signing up?",
    answer:
      "Yes. The demo opens straight away with a made-up company. Everything you change stays in your own browser.",
  },
];

/** What a stranger sees first: what it is, a tool they can use at once, then the product itself. */
export function Landing() {
  return (
    <div className={styles.page}>
      <div className={styles.wrap}>
        <header className={styles.top}>
          <Link href="/" className={styles.brand}>
            <AppLogo />
            {APP_CONFIG.name}
          </Link>
          <nav aria-label="Main">
            <a href="#law" className={styles.hideOnPhone}>
              What changed
            </a>
            <a href="#product" className={styles.hideOnPhone}>
              The app
            </a>
            <Link prefetch={false} href="/pricing" className={styles.hideOnPhone}>
              Price
            </Link>
            <Link prefetch={false} href="/auth/v2/login">
              Log in
            </Link>
          </nav>
        </header>

        <main>
          <section className={styles.opening}>
            <h1>Know everyone on your site is cleared to work</h1>
            <div>
              <p>
                For UK building firms with no HR team. Right to work, contracts, CSCS cards and training for staff and
                subcontractors in one list, and the app tells you who should not start yet. Hours, leave and CIS
                invoices are in the same place.
              </p>
              <div className={styles.actions}>
                <Link prefetch={false} href={DEMO} className={styles.button}>
                  Open the live demo
                </Link>
                <Link prefetch={false} href="/auth/v2/register" className={`${styles.button} ${styles.plain}`}>
                  Create an account
                </Link>
              </div>
            </div>
          </section>

          <Planner />

          <section id="law" className={styles.section}>
            <h2>The rules moved four times in nine months</h2>
            <p className={styles.lead}>These are already in force. The app keeps track of each one for you.</p>
            <ol className={styles.changes}>
              {CHANGES.map((change) => (
                <li key={change.law}>
                  <time dateTime={change.date}>{change.label}</time>
                  <p>{change.law}</p>
                  <span>{change.app}</span>
                </li>
              ))}
            </ol>
            <div className={styles.actions}>
              <Link prefetch={false} href={CHECK} className={styles.button}>
                See the check on a sample company
              </Link>
            </div>
          </section>

          <section id="product" className={styles.section}>
            <h2>One set of records does the whole job</h2>
            <div className={styles.shots}>
              {SHOTS.map((shot) => (
                <figure key={shot.title}>
                  <Image src={shot.image} alt={shot.alt} sizes="(min-width: 60rem) 50rem, 100vw" />
                  <figcaption>
                    <h3>{shot.title}</h3>
                    <p>{shot.text}</p>
                  </figcaption>
                </figure>
              ))}
            </div>
          </section>

          <section className={styles.section}>
            <h2>See it as someone in your company</h2>
            <p className={styles.lead}>
              No sign-up. Pick a person or a trade and the sample company opens as they see it.
            </p>
            <div className={styles.people}>
              <div>
                <h3>By person</h3>
                <ul>
                  {PEOPLE.map((person) => (
                    <li key={person.as}>
                      <Link prefetch={false} href={demoLink(person.as)}>
                        <strong>{person.name}</strong>
                        <span>{person.sees}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3>By trade</h3>
                <ul>
                  {TRADES.map((trade) => (
                    <li key={trade.value}>
                      <Link prefetch={false} href={demoLink("owner", "/dashboard/hr", trade.value)}>
                        <strong>{trade.name}</strong>
                        <span>{trade.sees}</span>
                      </Link>
                    </li>
                  ))}
                  <li>
                    <Link prefetch={false} href="/demo">
                      <strong>Something else</strong>
                      <span>Charities, HR firms, care, schools, shops and offices</span>
                    </Link>
                  </li>
                </ul>
              </div>
            </div>
          </section>

          <section id="price" className={styles.section}>
            <h2>
              £{MONTHLY_PRICE} a month for up to {MOST_PEOPLE} staff
            </h2>
            <p className={styles.lead}>
              One price for the whole company, with every tool and the AI assistant included. Try it free for{" "}
              {TRIAL_DAYS} days, without a card.
            </p>
            <div className={styles.actions}>
              <Link prefetch={false} href="/pricing" className={styles.button}>
                See what you get
              </Link>
            </div>
          </section>

          <section id="questions" className={styles.section}>
            <h2>Questions people ask first</h2>
            <div className={styles.questions}>
              {QUESTIONS.map((question) => (
                <details key={question.ask}>
                  <summary>{question.ask}</summary>
                  <p>{question.answer}</p>
                </details>
              ))}
            </div>
          </section>
        </main>

        <footer className={styles.end}>
          <p>
            {APP_CONFIG.copyright} Made by {LEGAL.brand}.
          </p>
          <nav aria-label="More">
            <Link prefetch={false} href="/privacy">
              Privacy
            </Link>
            <Link prefetch={false} href="/terms">
              Terms
            </Link>
            <Link prefetch={false} href={LEGAL.contactUrl}>
              Contact us
            </Link>
          </nav>
        </footer>
      </div>
    </div>
  );
}
