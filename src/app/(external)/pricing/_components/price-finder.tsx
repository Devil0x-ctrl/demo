"use client";

import { useId, useState } from "react";

import Link from "next/link";

import { Check } from "lucide-react";

import { LEGAL } from "@/config/legal";
import { MOST_PEOPLE, priceFor, TRADES, TRIAL_DAYS, type Trade } from "@/config/pricing";

import landing from "../../_components/landing.module.css";
import styles from "./pricing.module.css";

const EVERYONE = [
  "Staff records, leave, rotas and clocking in",
  "Who is cleared to start work, and the UK employer check",
  "Hours, expenses and pay figures ready for payroll",
  "Hiring, reviews and training",
  "Proposals, invoices with your logo, and bills",
  "Cash flow for the next 13 weeks",
];

const FOR_TRADE: Record<Trade, string[]> = {
  construction: [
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

/** Two questions in, one clear price out. The answer is set out like one of the app's own invoices. */
export function PriceFinder() {
  const id = useId();
  const [trade, setTrade] = useState<Trade>("construction");
  const [people, setPeople] = useState(12);
  const [isYearly, setIsYearly] = useState(false);
  const quote = priceFor(people, trade);
  const isTooMany = people > MOST_PEOPLE;

  return (
    <section className={styles.finder} aria-labelledby={`${id}-title`}>
      <div className={styles.controls}>
        <h2 id={`${id}-title`}>Find your price</h2>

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

        <div className={styles.people}>
          <label htmlFor={`${id}-people`}>How many people work for you?</label>
          <output htmlFor={`${id}-people`}>{isTooMany ? `More than ${MOST_PEOPLE}` : people}</output>
          <input
            id={`${id}-people`}
            type="range"
            min={1}
            max={MOST_PEOPLE + 1}
            value={people}
            aria-valuetext={isTooMany ? `More than ${MOST_PEOPLE} people` : `${people} people`}
            onChange={(event) => setPeople(Number(event.target.value))}
          />
        </div>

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
        {quote ? (
          <>
            <p className={styles.billTitle}>Your price</p>
            <dl>
              <div>
                <dt>The whole app, up to {quote.size.upTo} people</dt>
                <dd>{pounds(quote.size.price)}</dd>
              </div>
              {quote.tools && (
                <div>
                  <dt>{quote.tools}</dt>
                  <dd>{pounds(quote.monthly - quote.size.price)}</dd>
                </div>
              )}
              <div className={styles.total}>
                <dt>{isYearly ? "Once a year" : "Each month"}</dt>
                <dd>{pounds(isYearly ? quote.yearly : quote.monthly)}</dd>
              </div>
            </dl>
            <p className={styles.note}>
              {isYearly
                ? `You save ${pounds(quote.monthly * 12 - quote.yearly)} a year.`
                : `About ${pounds(Math.round(quote.monthly / people))} for each person you have.`}{" "}
              Any VAT is extra. The first {TRIAL_DAYS} days are free.
            </p>
            <Link
              prefetch={false}
              className={landing.button}
              href={`/demo/open?as=owner&business=${trade}&next=%2Fdashboard%2Fhr`}
            >
              Try the live demo
            </Link>
          </>
        ) : (
          <>
            <p className={styles.billTitle}>Let us work it out together</p>
            <p className={styles.note}>Companies with more than {MOST_PEOPLE} people usually need help moving over.</p>
            <a className={landing.button} href={LEGAL.contactUrl}>
              Talk to us
            </a>
          </>
        )}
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
