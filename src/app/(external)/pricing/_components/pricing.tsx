import Link from "next/link";

import { AppLogo } from "@/components/app-logo";
import { APP_CONFIG } from "@/config/app-config";
import { LEGAL } from "@/config/legal";
import { AI_ANSWERS, MONTHLY_PRICE, MOST_PEOPLE, TRIAL_DAYS } from "@/config/pricing";

import landing from "../../_components/landing.module.css";
import { PriceFinder } from "./price-finder";
import styles from "./pricing.module.css";

const QUESTIONS = [
  {
    ask: "Who counts as a person?",
    answer:
      "Someone on your staff list who works for you now. Subcontractors, customers, tenants, landlords and people who have left are free.",
  },
  {
    ask: "Do I pay more for extra features?",
    answer:
      "No. Construction and lettings tools, hiring, expenses, proposals, invoices and the AI assistant are all in the one price.",
  },
  {
    ask: "What happens after the free trial?",
    answer: `You choose whether to carry on. We do not ask for a card at the start, so nothing is taken by surprise after ${TRIAL_DAYS} days.`,
  },
  {
    ask: "Is AI included?",
    answer: `Yes, ${AI_ANSWERS} longer answers a month for the whole company. Simple questions about your own records do not count towards that. If you need more, connect your own AI account or ask us.`,
  },
  {
    ask: "How do I pay?",
    answer:
      "By invoice, or by card where the app shows a payment button. You pay a month at a time, or a year at once and get two months free.",
  },
  {
    ask: "We have more people than that. Can we use it?",
    answer: `Yes. Tell us how many people you have through the contact page and we will agree a price before you start. The £${MONTHLY_PRICE} price is for companies with up to ${MOST_PEOPLE} staff.`,
  },
  {
    ask: "Can I leave?",
    answer: "Yes, at any time if you pay monthly. You can download your records before you go.",
  },
];

export function Pricing() {
  return (
    <div className={landing.page}>
      <div className={landing.wrap}>
        <header className={landing.top}>
          <Link href="/" className={landing.brand}>
            <AppLogo />
            {APP_CONFIG.name}
          </Link>
          <nav aria-label="Main">
            <Link prefetch={false} href="/demo">
              Live demo
            </Link>
            <Link prefetch={false} href="/auth/v2/login">
              Log in
            </Link>
          </nav>
        </header>

        <main>
          <section className={styles.opening}>
            <h1>£{MONTHLY_PRICE} a month for the whole company</h1>
            <p>Up to {MOST_PEOPLE} staff, with a login for everyone. Every tool is included, whatever your trade.</p>
          </section>

          <PriceFinder />

          <section className={landing.section}>
            <h2>Questions about price</h2>
            <div className={landing.questions}>
              {QUESTIONS.map(({ ask, answer }) => (
                <details key={ask}>
                  <summary>{ask}</summary>
                  <p>{answer}</p>
                </details>
              ))}
            </div>
          </section>
        </main>

        <footer className={landing.end}>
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
