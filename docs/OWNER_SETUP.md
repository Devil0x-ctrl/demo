# Setup only the owner of the app can do

Customers never see these steps. They see "not available yet" until each one is done.

| What it switches on | What to do |
| --- | --- |
| Saving AI, email, Slack, Teams, Stripe and Donorbox keys | In Vercel, add `APP_ENCRYPTION_KEY`: 32 random bytes in base64 (`openssl rand -base64 32`). Mark it sensitive. Keep a copy somewhere safe, because saved keys cannot be read without it. |
| Sending invoices, proposals and agent reminders for companies that have not connected their own email | In Vercel, add `RESEND_API_KEY` and `INVOICE_FROM_EMAIL`. |
| Google or Microsoft sign-in | Switch the provider on in Supabase, then set `NEXT_PUBLIC_SIGN_IN_WITH` in Vercel to `google`, `azure` or both. |
| New features that need the database | Run the newest file in `supabase/migrations` in the Supabase SQL Editor, once. |

Redeploy after changing anything in Vercel.

Company details for the privacy policy and terms are in `src/config/legal.ts`.
