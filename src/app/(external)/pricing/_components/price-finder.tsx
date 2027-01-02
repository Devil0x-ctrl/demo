"use client";

import { useId, useState } from "react";

import Link from "next/link";

import { Check } from "lucide-react";

import { AI_ANSWERS, MONTHLY_PRICE, MOST_PEOPLE, TRIAL_DAYS, YEARLY_PRICE } from "@/config/pricing";

import landing from "../../_components/landing.module.css";
import styles from "./pricing.module.css";

const TRADES = [
  { id: "construction", label: "Construction" },
  { id: "lettings", label: "Lettings" },
  { id: "general", label: "Another business" },
] as const;
type Trade = (typeof TRADES)[number]["id"];

const EVERYONE = [
  "Staff records, leave, rotas and clocking in",
  "Who is cleared to start work, and the UK employer check",
  "Hours, expenses and pay figures ready for payroll",
  "Hiring, reviews and training",
  "Proposals, invoices with your logo, and bills",
  "Cash flow for the next 13 weeks",
  `AI assistant, with ${AI_ANSWERS} longer answers a month`,
];

const FOR_TRADE: Record<Trade, string[]> = {
  construction: [
    "CSCS cards and right to work for every subcontractor",
    "CIS and the VAT reverse charge on invoices",
    "Building projects, with HSE and safety plan warnings",
    "Extra work priced, agreed and invoiced",
    "Site diary, inspections and toolbox talks",
  ],
  lettings: [
    "Homes, tenancies, viewings and offers",
    "Rent owed, and what is ready for each landlord",
    "Repairs, with private links for tenants and trades",
    "Safety dates, deposits and rent rise dates",
  ],
  general: ["Enquiries, jobs and stock, or the pages for your kind of work"],
};

const pounds = (value: number) => `£${value.toLocaleString("en-GB")}`;

/** One price, and what it covers for each trade. The answer is set out like one of the app's own invoices. */
export function PriceFinder() {
  const id = useId();
  const [trade, setTrade] = useState<Trade>("construction");
  const [isYearly, setIsYearly] = useState(false);

  return (
    <section className={styles.finder} aria-labelledby={`${id}-title`}>
      <div className={styles.controls}>
        <h2 id={`${id}-title`}>One plan</h2>

        <fieldset className={styles.choices}>
          <legend>What do you do?</legend>
          {TRADES.map((option) => (
            <label key={option.id}>
              <input
                type="radio"
                name={`${id}-trade`}
                checked={trade === option.id}
                onChange={() => setTrade(option.id)}
              />
              <span>{option.label}</span>
            </label>
          ))}
        </fieldset>

        <fieldset className={styles.choices}>
          <legend>How would you like to pay?</legend>
          <label>
            <input type="radio" name={`${id}-pay`} checked={!isYearly} onChange={() => setIsYearly(false)} />
            <span>Monthly</span>
          </label>
          <label>
            <input type="radio" name={`${id}-pay`} checked={isYearly} onChange={() => setIsYearly(true)} />
            <span>Yearly, 2 months free</span>
          </label>
        </fieldset>
      </div>

      <div className={styles.bill} aria-live="polite">
        <p className={styles.billTitle}>Your price</p>
        <dl>
          <div>
            <dt>Everything, up to {MOST_PEOPLE} staff</dt>
            <dd>{pounds(isYearly ? YEARLY_PRICE : MONTHLY_PRICE)}</dd>
          </div>
          <div className={styles.total}>
            <dt>{isYearly ? "Once a year" : "Each month"}</dt>
            <dd>{pounds(isYearly ? YEARLY_PRICE : MONTHLY_PRICE)}</dd>
          </div>
        </dl>
        <p className={styles.note}>
          {isYearly && `You save ${pounds(MONTHLY_PRICE * 12 - YEARLY_PRICE)} a year. `}Any VAT is extra. The first{" "}
          {TRIAL_DAYS} days are free.
        </p>
        <Link
          prefetch={false}
          className={landing.button}
          href={`/demo/open?as=owner&business=${trade}&next=%2Fdashboard%2Fhr`}
        >
          Try the live demo
        </Link>
      </div>

      <div className={styles.included}>
        <h3>What you get</h3>
        <ul>
          {[...FOR_TRADE[trade], ...EVERYONE].map((item) => (
            <li key={item}>
              <Check aria-hidden="true" />
              {item}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
