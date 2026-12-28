import Link from "next/link";

import type { Metadata } from "next";

import { APP_CONFIG } from "@/config/app-config";

import { ContactDetails, LegalPage, type LegalSection } from "../_components/legal-page";

export const metadata: Metadata = {
  title: `Terms | ${APP_CONFIG.name}`,
  description: "The agreement between you and us when you use the app, including how we handle your company's data.",
};

const SECTIONS: LegalSection[] = [
  {
    id: "agreement",
    title: "This agreement",
    body: (
      <>
        <ContactDetails />
        <p>
          These terms apply when you create an account or use the app. If you sign up for a company, you confirm that
          you are allowed to agree for it. The app is for businesses, charities and other organisations, not for
          personal use.
        </p>
      </>
    ),
  },
  {
    id: "account",
    title: "Your account",
    body: (
      <ul>
        <li>Give correct details and keep your password to yourself.</li>
        <li>The company owner chooses who has access and what each role can see.</li>
        <li>Remove people's access when they leave.</li>
        <li>Tell us quickly if you think someone else has used your account.</li>
      </ul>
    ),
  },
  {
    id: "use",
    title: "Using the app fairly",
    body: (
      <>
        <p>Please do not:</p>
        <ul>
          <li>break the law, or record information you have no right to keep</li>
          <li>try to see another company's records or get around the security</li>
          <li>copy, resell or overload the service</li>
          <li>upload anything harmful, such as viruses</li>
        </ul>
        <p>We can pause an account that puts others at risk. We will explain why, unless the law stops us.</p>
      </>
    ),
  },
  {
    id: "advice",
    title: "A guide, not advice",
    body: (
      <p>
        The app works out dates, reminders and sums, and points to official guidance. It is not legal, tax, payroll or
        financial advice, and rules change. AI answers can be wrong. Check anything important, and take advice before
        you act on it. You are responsible for your own decisions and legal duties.
      </p>
    ),
  },
  {
    id: "price",
    title: "Prices",
    body: (
      <p>
        The live demo is free. If your plan has a price, we will show it before you agree to pay. We will give you at
        least 30 days' notice of a price change, and you can leave before it starts.
      </p>
    ),
  },
  {
    id: "owns",
    title: "Who owns what",
    body: (
      <p>
        Your records belong to you. You let us store and handle them only to run the app for you. We own the app itself
        and its design.
      </p>
    ),
  },
  {
    id: "data",
    title: "Handling personal data for you",
    body: (
      <>
        <p>
          This part is the data processing agreement that UK data protection law asks for. Your company is the
          controller and we are the processor.
        </p>
        <ul>
          <li>
            <strong>What and why:</strong> we store and display the records you enter, to provide the app, for as long
            as you have an account.
          </li>
          <li>
            <strong>Whose information:</strong> your staff, job applicants, customers, suppliers, donors, landlords,
            tenants and others you choose to record. It can include contact, job, pay, absence, right to work and
            business details.
          </li>
          <li>
            <strong>Your instructions:</strong> we only use it as you ask through the app or in writing, unless the law
            requires something else. We will tell you if we think an instruction breaks the law.
          </li>
          <li>
            <strong>Confidentiality:</strong> anyone we allow to see it must keep it confidential.
          </li>
          <li>
            <strong>Security:</strong> we use suitable measures, described in our{" "}
            <Link href="/privacy#safe">privacy policy</Link>.
          </li>
          <li>
            <strong>Other companies:</strong> you agree that we can use the providers listed in our{" "}
            <Link href="/privacy#helpers">privacy policy</Link>. They must give the same protection, and we are
            responsible for what they do for us. We will tell company owners before we add or replace one, and you can
            object.
          </li>
          <li>
            <strong>Outside the UK:</strong> we only send information abroad with protection that UK law approves.
          </li>
          <li>
            <strong>Helping you:</strong> we will help you answer people who use their rights, keep data secure, assess
            risks and deal with the regulator.
          </li>
          <li>
            <strong>If something goes wrong:</strong> we will tell you about a personal data breach without undue delay
            after we find out, with what we know.
          </li>
          <li>
            <strong>At the end:</strong> we will let you download your records, then delete them within 30 days unless
            the law makes us keep them.
          </li>
          <li>
            <strong>Checks:</strong> we will give you what you need to see that we follow this part, and allow a
            reasonable audit.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "changes",
    title: "Changes and downtime",
    body: (
      <p>
        We keep improving the app, so parts of it will change. We try to keep it running all the time, but cannot
        promise that it will never stop. Keep your own copies of records you cannot do without.
      </p>
    ),
  },
  {
    id: "end",
    title: "Leaving",
    body: (
      <p>
        You can stop using the app at any time by asking us to close your account. We can end this agreement with 30
        days' notice, or straight away if you seriously break these terms.
      </p>
    ),
  },
  {
    id: "liability",
    title: "Our responsibility to you",
    body: (
      <>
        <p>
          Nothing here limits responsibility for death or injury caused by negligence, for fraud, or for anything else
          the law does not allow us to limit.
        </p>
        <p>
          Apart from that, we are not responsible for lost profits or for losses that neither of us could reasonably
          expect. Our total responsibility in any 12 months is limited to what you paid us in those months, or £100 if
          that is more.
        </p>
      </>
    ),
  },
  {
    id: "law",
    title: "The law that applies",
    body: (
      <p>
        The law of England and Wales applies, and its courts decide any dispute. If we change these terms, we will tell
        company owners at least 30 days before an important change starts.
      </p>
    ),
  },
];

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms"
      summary="The agreement between you and us when you use the app, written in plain English. It includes how we handle your company's data."
      sections={SECTIONS}
      other={{ label: "Privacy policy", href: "/privacy" }}
    />
  );
}
