# Setup: accounts, database and AI

Without a database the app runs as a **sample workspace**: records are made up and saved in one browser. Follow these steps to switch on real accounts.

## 1. Create the database

1. Create a project at [supabase.com](https://supabase.com/dashboard). Pick a UK or EU region that suits your data-protection needs.
2. Open **SQL Editor** and run each file in `supabase/migrations/` **in number order**, one at a time.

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

On Vercel the assistant signs in to AI Gateway by itself. The team needs AI Gateway credit or a payment method. Set `HR_AI_MODEL` to use a different model.

Each company can send 200 AI requests a day. Change `daily_limit` in the `use_ai_request` database function to adjust this.

## 5. Turn on invoice and proposal emails

Without this step, people can still print or save a PDF, copy a private link, or send from their own email app.

1. Create an account at [resend.com](https://resend.com) and verify a domain you own.
2. In Vercel, add `RESEND_API_KEY` as a secret, `INVOICE_FROM_EMAIL` (an address on that domain) and `NEXT_PUBLIC_SITE_URL` (your public address). Redeploy.

New companies can send 10 invoices and proposals a day in total, rising to 50 after a week. Change this in the `claim_invoice_email` and `claim_proposal_email` database functions.

Preview deployments sit behind a Vercel login, so customers cannot open invoice or proposal links from them. Send real ones from production.

## 6. Before real employee data

- Create two test companies and confirm that neither can see the other.
- Test each role: owner, administrator, HR manager, line manager, payroll and employee.
- Turn on database backups and practise restoring one.
- Agree data-processing terms with Vercel, Supabase and the AI provider. HR records, including names, are sent to the AI provider when someone asks a question.
- Complete a data protection impact assessment. See the ICO's guidance on employment records and AI.

## What this app does not do

- Calculate tax, National Insurance, pension or statutory pay, or submit anything to HMRC. Pay runs are gross pay only.
- Perform right-to-work checks. It records checks you have completed.
- Send emails or notifications about shifts, leave or invitations. Only invoices and proposals can be emailed. HR help desk replies and surveys show inside the app.
- Create credit notes, take card payments, or file VAT or CIS returns. Ask an accountant to check your first invoices.
- Take subscription payments.
