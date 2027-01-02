import Link from "next/link";

import { AppLogo } from "@/components/app-logo";
import { APP_CONFIG } from "@/config/app-config";
import { LEGAL } from "@/config/legal";
import { MOST_PEOPLE, SIZES, TRADE_PRICE, TRIAL_DAYS } from "@/config/pricing";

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
      "No. Leave, rotas, hiring, expenses, proposals and invoices are in every price. Only the construction and lettings tools are added on top, because they do far more.",
  },
  {
    ask: "What happens after the free trial?",
    answer: `You choose whether to carry on. We do not ask for a card at the start, so nothing is taken by surprise after ${TRIAL_DAYS} days.`,
  },
  {
    ask: "Is AI included?",
    answer:
      "Simple questions about your own records are answered at no extra cost. For longer answers you can connect your own AI account and pay that company directly.",
  },
  {
    ask: "Can I leave?",
    answer: "Yes, at any time if you pay monthly. You can download your records before you go.",
  },
];

const sizeLabel = (index: number) => `${index === 0 ? 1 : SIZES[index - 1].upTo + 1} to ${SIZES[index].upTo} people`;

export function Pricing() {
  return (
    <div className={landing.page}>
      <p className={styles.notice}>Example page. These prices are not final, and nothing can be bought here yet.</p>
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
            <h1>One price for the whole company</h1>
            <p>
              Tell us your trade and how many people you have. The price covers everything for your trade, and a login
              for everyone.
            </p>
          </section>

          <PriceFinder />

          <section className={landing.section}>
            <h2>All the prices</h2>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">Your team</th>
                  <th scope="col">Any business</th>
                  <th scope="col">Construction or lettings</th>
                </tr>
              </thead>
              <tbody>
                {SIZES.map(({ upTo, price }, index) => (
                  <tr key={upTo}>
                    <th scope="row">{sizeLabel(index)}</th>
                    <td>£{price} a month</td>
                    <td>£{price + TRADE_PRICE} a month</td>
                  </tr>
                ))}
                <tr>
                  <th scope="row">More than {MOST_PEOPLE}</th>
                  <td colSpan={2}>
                    <a href={LEGAL.contactUrl}>Talk to us</a>
                  </td>
                </tr>
              </tbody>
            </table>
            <p className={landing.lead}>Prices are for the whole company, not for each person. Any VAT is extra.</p>
          </section>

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
            <a href={LEGAL.contactUrl}>Contact us</a>
          </nav>
        </footer>
      </div>
    </div>
  );
}
