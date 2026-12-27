# Setup: accounts, database and AI

Without a database the app runs as a **sample workspace**: records are made up and saved in one browser. Follow these steps to switch on real accounts.

## 1. Create the database

1. Create a project at [supabase.com](https://supabase.com/dashboard). Pick a UK or EU region that suits your data-protection needs.
2. Open **SQL Editor** and run each file in `supabase/migrations/` **in number order**, one at a time.
3. Still in the SQL Editor, approve yourself as a company owner, using the email you will sign up with:

   ```sql
   insert into public.approved_company_owners (email) values ('you@example.com');
   ```

Only approved emails can create a company. Everyone else needs an invitation from **Company → Access & roles**, with the role you choose. Without one they see no company data. Add `'*'` to the list when you are ready to let anyone start a company.

## 2. Connect Vercel

In Vercel, open the project, then **Settings → Environment Variables**. Add these from your Supabase project's API settings:

| Name | Value |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key |

Never add the service-role or secret key. The app does not use it. Redeploy after saving.

Use separate Supabase projects for previews and production once you hold real data.

## 3. Turn on login emails

In Supabase, open **Authentication → URL Configuration**:

- **Site URL:** your production address
- **Redirect URLs:** `https://<your address>/auth/callback**`, plus one for each preview address you test with

Keep email confirmation switched on. Invitations rely on it to prove who owns an address. Add your own email provider under **Authentication → SMTP** before inviting staff.

## 4. Turn on AI

1. Make the lock for saved keys. Open **Company → AI & security** in the app and choose **Make a value for me**, or run `openssl rand -base64 32`.
2. In Vercel, add it as `APP_ENCRYPTION_KEY`, mark it as sensitive, and redeploy. Keep a safe copy: if it changes, every saved key has to be added again.
3. Back on **AI & security**, an owner, administrator or IT person pastes an API key from Anthropic, OpenAI, Google, Mistral, xAI, Groq or OpenRouter. A key added by IT waits for an owner or administrator to approve it.

Without a company key, the assistant uses Vercel AI Gateway, which needs credit or a payment method on the Vercel team. `HR_AI_MODEL` changes its model.

Each company can send 200 AI requests a day. Change `daily_limit` in the `use_ai_request` database function to adjust this. Each person's own limit is on the AI & security page.

### How company data is protected

- The database only returns records the person's role allows. The server then removes anything outside their AI topics before the AI is involved.
- Bank details, card numbers, National Insurance numbers, passwords and keys are hidden in both directions. Links to unknown sites are removed from answers.
- API keys are encrypted (AES-256-GCM) before they reach the database. The database never holds the lock.
- Spreadsheet downloads follow the company's rule and are logged.

No software can stop someone writing down what they are allowed to see. A pattern filter can also miss something, which is why the role limits come first.

## 5. Turn on invoice and proposal emails

Without this step, people can still print or save a PDF, copy a private link, or send from their own email app.

1. Create an account at [resend.com](https://resend.com) and verify a domain you own.
2. In Vercel, add `RESEND_API_KEY` as a secret, `INVOICE_FROM_EMAIL` (an address on that domain) and `NEXT_PUBLIC_SITE_URL` (your public address). Redeploy.

New companies can send 10 invoices and proposals a day in total, rising to 50 after a week. Change this in the `claim_invoice_email` and `claim_proposal_email` database functions.

Preview deployments sit behind a Vercel login, so customers cannot open invoice or proposal links from them. Send real ones from production.

## 6. Connect other services

Open **Company → Integrations**. Slack, Teams and Companies House need `APP_ENCRYPTION_KEY` from step 4.

| Service | What you need |
| --- | --- |
| Slack | An Incoming Webhook address |
| Microsoft Teams | A Workflows webhook address |
| Companies House | A free live REST API key |
| Google, Outlook and Apple calendars | Nothing. Each person makes a private link on Leave or Shifts. Use the production address, because previews sit behind a Vercel login |
| UK bank holidays | Nothing. Choose the nation |
| Xero | Nothing. Export the file from Invoices and import it in Xero |

**Google and Microsoft sign-in:** switch the provider on in Supabase under **Authentication → Providers**, then set `NEXT_PUBLIC_SIGN_IN_WITH` in Vercel to `google`, `azure` or `google,azure`, and redeploy. For Microsoft, follow Supabase's guide so that only verified email addresses are accepted.

## 7. Before real employee data

- Create two test companies and confirm that neither can see the other.
- Test each role: owner, administrator, HR manager, line manager, payroll, legal, IT and employee.
- Turn on database backups and practise restoring one.
- Agree data-processing terms with Vercel, Supabase and the AI provider. HR records, including names, are sent to the AI provider when someone asks a question.
- Complete a data protection impact assessment. See the ICO's guidance on employment records and AI.

## What this app does not do

- Calculate tax, National Insurance, pension or statutory pay, or submit anything to HMRC. Pay runs are gross pay only.
- Perform right-to-work checks. It records checks you have completed.
- Send emails about shifts, leave or invitations. Only invoices and proposals can be emailed. Slack and Teams can announce new requests. HR help desk replies and surveys show inside the app.
- Create credit notes, take card payments, or file VAT or CIS returns. Ask an accountant to check your first invoices.
- Take subscription payments.
- Sync with Xero, Sage, QuickBooks or HMRC by itself. Those need an approved developer account with each company.

## The live demo

The login page has a **Try live demo** button. The address `/demo` does the same and can be linked from any site. For forms that ask for test credentials, use `demo@ninjabyte.co` with the password `NinjaDemo2026!`.

These details are public on purpose. They open made-up data in the visitor's own browser, not an account in the database, so visitors cannot change the password, see real records or affect each other. Never create a real login with that password.

## Donations from other platforms

Already set up? Run `supabase/migrations/202612270011_donation_platforms.sql` once in the SQL Editor. Saved records are not changed.

- **Files:** any CSV or Excel export works. The file is read in the browser and is not uploaded.
- **Donorbox and Stripe:** need `APP_ENCRYPTION_KEY` in Vercel, so keys can be locked. Stripe only accepts restricted keys with read access to Charges and Balance transactions.
- **Zapier and webhooks:** each platform gets its own private link. A link can only add donations.
- Linked accounts are checked when someone opens the Donations page, at most once an hour. The last 120 days are read again each time, so refunds are noticed.
