import Link from "next/link";

import type { Metadata } from "next";

import { APP_CONFIG } from "@/config/app-config";
import { LEGAL } from "@/config/legal";

import { ContactDetails, LegalPage, type LegalSection } from "../_components/legal-page";

export const metadata: Metadata = {
  title: `Privacy policy | ${APP_CONFIG.name}`,
  description: "What we collect, why, who helps us store it and what you can ask us to do.",
};

const SECTIONS: LegalSection[] = [
  { id: "who", title: "Who we are", body: <ContactDetails /> },
  {
    id: "roles",
    title: "Who is responsible for your information",
    body: (
      <>
        <p>
          <strong>Records your employer or agent keeps here.</strong> If your employer, letting agent or charity uses
          this app, they decide what is recorded about you and why. In law they are the controller. We store it for them
          and follow their instructions, which makes us the processor. Ask them first if you want to see, correct or
          delete something.
        </p>
        <p>
          <strong>Your own account.</strong> We are the controller for the details used to run your login, support you
          and keep the app secure.
        </p>
      </>
    ),
  },
  {
    id: "what",
    title: "What is kept",
    body: (
      <>
        <p>For your account:</p>
        <ul>
          <li>your name, email address and a scrambled form of your password that we cannot read</li>
          <li>the company you belong to and your role in it</li>
          <li>when important records are changed and files are downloaded, and by whom</li>
          <li>messages you send us through the contact page, with your name and email address</li>
          <li>technical records made when you use the app, such as your IP address, browser and any errors</li>
        </ul>
        <p>For companies that use the app, depending on what they choose to record:</p>
        <ul>
          <li>staff details, jobs, leave, rotas, hours, pay, expenses, training, reviews and documents</li>
          <li>right to work checks</li>
          <li>job applicants, customers, suppliers, donors, landlords and tenants</li>
          <li>invoices, proposals and other business records</li>
        </ul>
        <p>
          Some of this can be sensitive, such as sickness absence. Companies should only record what they need and can
          lawfully keep.
        </p>
      </>
    ),
  },
  {
    id: "why",
    title: "Why we use it, and our legal reasons",
    body: (
      <ul>
        <li>
          <strong>To give you the app you signed up for.</strong> We need this to carry out our contract with you or
          your company.
        </li>
        <li>
          <strong>To keep it safe, fix problems and stop misuse.</strong> This is in our legitimate interests, and
          yours.
        </li>
        <li>
          <strong>To answer you when you contact us.</strong> This is in our legitimate interests.
        </li>
        <li>
          <strong>To keep records the law asks for,</strong> such as accounts for tax. This is a legal duty.
        </li>
      </ul>
    ),
  },
  {
    id: "not",
    title: "What we do not do",
    body: (
      <ul>
        <li>We do not sell your information.</li>
        <li>We do not show adverts or use advertising trackers.</li>
        <li>We do not use your company's records to train AI.</li>
        <li>We do not make automatic decisions about people. The app points things out, and a person decides.</li>
      </ul>
    ),
  },
  {
    id: "helpers",
    title: "Who helps us",
    body: (
      <>
        <p>We use these companies to run the app. They only get what they need for their part.</p>
        <ul>
          <li>
            <strong>Supabase</strong> stores the database, files and logins.
          </li>
          <li>
            <strong>Vercel</strong> runs the website and keeps short-term technical records. Its AI service is used only
            when built-in AI is switched on.
          </li>
          <li>
            <strong>Resend</strong> delivers emails, where email sending is switched on.
          </li>
        </ul>
        <p>
          Companies can also connect services of their own, such as an AI provider, Slack, Microsoft Teams, Stripe,
          Donorbox or Zapier. Information then goes to that service under the company's own agreement with it.
        </p>
        <p>We may also have to share information when the law requires it.</p>
      </>
    ),
  },
  {
    id: "ai",
    title: "AI",
    body: (
      <>
        <p>
          AI answers are based on records the person asking is already allowed to see, and only on the subjects their
          role and company allow. Documents, bank details and private HR questions are never sent.
        </p>
        <p>
          When a company connects its own AI account, the question and the records needed to answer it go to the AI
          company it chose. AI can be wrong, so check important answers.
        </p>
      </>
    ),
  },
  {
    id: "where",
    title: "Where information is kept",
    body: (
      <p>
        Our providers may store or handle information outside the UK, including in the United States. UK law allows this
        only with approved protection, such as the UK's data bridge or standard contract terms. Ask us if you want to
        know what covers a particular provider.
      </p>
    ),
  },
  {
    id: "long",
    title: "How long it is kept",
    body: (
      <ul>
        <li>Company records stay until the company deletes them or closes its account.</li>
        <li>
          When a company asks us to close its account, we give it the chance to download its records, then delete them
          within 30 days. Copies in backups are removed as those backups expire.
        </li>
        <li>We keep our own billing and legal records for as long as the law asks.</li>
      </ul>
    ),
  },
  {
    id: "safe",
    title: "How it is protected",
    body: (
      <>
        <ul>
          <li>Connections to the app are encrypted.</li>
          <li>Each company's records are kept apart, and the database checks every request.</li>
          <li>People only see what their role allows.</li>
          <li>Keys for connected services are locked before they are saved.</li>
          <li>Private links for customers are long and random, and stay out of search engines.</li>
        </ul>
        <p>
          No system is completely safe. If something goes wrong that puts you at risk, we will tell the companies
          affected without undue delay so that they can tell you and the regulator.
        </p>
      </>
    ),
  },
  {
    id: "rights",
    title: "Your rights",
    body: (
      <>
        <p>You can ask to:</p>
        <ul>
          <li>see the information held about you, and get a copy</li>
          <li>correct something that is wrong</li>
          <li>delete it, or limit how it is used</li>
          <li>object to how it is used</li>
          <li>move it to another service</li>
        </ul>
        <p>
          It is free, and you will normally get an answer within one month. For records kept by your employer or agent,
          ask them. We will help them to answer you.
        </p>
      </>
    ),
  },
  {
    id: "complain",
    title: "If you are unhappy",
    body: (
      <>
        <p>
          Tell us through our <Link href={LEGAL.contactUrl}>contact page</Link>. We will confirm that we have your
          complaint within 30 days, look into it and tell you the result.
        </p>
        <p>
          You can also complain to the{" "}
          <a href="https://ico.org.uk/make-a-complaint/" target="_blank" rel="noreferrer">
            Information Commissioner's Office
          </a>
          , the UK's data protection regulator.
        </p>
      </>
    ),
  },
  {
    id: "cookies",
    title: "Cookies",
    body: (
      <>
        <p>We only use cookies the app needs to work, so there is no cookie banner:</p>
        <ul>
          <li>to keep you logged in</li>
          <li>to remember how you like the app to look, for up to a year</li>
          <li>to run the live demo</li>
        </ul>
        <p>In the live demo, the made-up records and your changes stay in your own browser.</p>
      </>
    ),
  },
  {
    id: "changes",
    title: "Changes to this policy",
    body: (
      <p>
        The date at the top shows when this page last changed. If a change matters to you, we will tell company owners
        before it starts.
      </p>
    ),
  },
];

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy policy"
      summary="This page explains what information the app keeps, why, who helps us store it, and what you can ask us to do."
      sections={SECTIONS}
      other={{ label: "Terms", href: "/terms" }}
    />
  );
}
