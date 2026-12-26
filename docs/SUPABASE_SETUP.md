# Supabase setup — HR SaaS UK

## Current status

The repository now includes an initial PostgreSQL schema, tenant-scoped Row Level Security policies, an organisation onboarding RPC, and an environment template. It is prepared for a new Supabase project but is not connected to one yet. No live employee data should be entered until the authentication and access-control tests are complete.

## 1. Create the project

1. Create a new project in the Supabase dashboard and name it `hr-saas-uk`.
2. Set a strong database password and store it in a password manager.
3. Choose a region after reviewing available UK/EU hosting regions, data-processing terms and your residency requirements.
4. Wait for provisioning to finish.

## 2. Apply the database migration

Open **SQL Editor** and run:

`supabase/migrations/202612260001_initial_hr_schema.sql`

It creates profiles, organisations, memberships, employees, contracts, shifts, timesheets, leave types and requests, pay rates, pay runs, documents, candidates and audit logs. RLS is enabled on every application table. New auth users receive a profile row. The `create_organisation` RPC creates an organisation and assigns the signed-in user as its first owner.

Run this in a new development project first. Test two users in two organisations and verify that neither can read or modify the other's records.

## 3. Configure local environment

Copy `.env.example` to `.env.local` and enter the Project URL and publishable key from **Project Settings → API**:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

The configuration helper accepts the legacy anon key during transition. Never commit `.env.local`. Never expose a service-role key in browser code or a `NEXT_PUBLIC_*` variable.

## 4. Configure Vercel

In Vercel → Project → Settings → Environment Variables, add the same public URL and publishable key for the appropriate Development, Preview and Production environments. Prefer separate Supabase projects for development/staging and production. Redeploy after adding environment variables.

## 5. Authentication integration still required

The existing login and registration forms are still template forms; they do not authenticate users. The next code step is to install the official SDK packages and update the lockfile:

`npm install @supabase/supabase-js @supabase/ssr`

Then implement the official Supabase SSR browser/server clients, session refresh using the Next.js request proxy, server-side dashboard protection, sign-up/sign-in/sign-out, password recovery and organisation onboarding. This repository intentionally does not contain a hand-rolled authentication or session implementation.

After registration, the authenticated user should create an organisation through `rpc('create_organisation', { org_name })`. Do not let the browser assign itself an owner role by inserting a membership directly.

## 6. Security and compliance checks before real data

- Enable email confirmation and configure a production email sender.
- Configure password reset and account recovery URLs.
- Test tenant isolation with multiple organisations and users.
- Test role access for owner, admin, HR manager, manager, payroll and employee.
- Store employee documents in private Storage buckets and use short-lived signed URLs.
- Define retention, deletion, access-request and breach-response processes.
- Restrict payroll and contract information by role.
- Add audit events for employee, contract, leave and payroll changes.
- Configure backups and test restoration.
- Review UK GDPR, the Data Protection Act 2018, ICO employment-record guidance and data-processing agreements.
- Do not treat this schema as a payroll calculator or HMRC RTI filing engine. Statutory calculations and submissions need a separately validated payroll implementation or compliant provider.

## Important

This is a database foundation, not a completed production HR system. Authentication, UI-to-database workflows, storage, audit-event generation, automated tests and payroll compliance remain to be implemented and verified.
