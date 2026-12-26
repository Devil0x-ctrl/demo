# Supabase setup — HR SaaS UK

## Status

The repository contains the first database migration and environment-variable template. No Supabase project has been created or connected yet. Do not add real employee data until authentication, tenant isolation, backups and access controls have been verified.

## 1. Create the project

1. Create a new project in the Supabase dashboard.
2. Name it `hr-saas-uk`.
3. Choose a strong database password and store it in a password manager.
4. Select a region appropriate for your organisation's data residency and contractual requirements. For a UK-focused service, review available UK/EU regions and the applicable data-processing terms before choosing.
5. Wait for the database to finish provisioning.

## 2. Apply the schema

Open **SQL Editor** in the new project and run the migration:

`supabase/migrations/202612260001_initial_hr_schema.sql`

The migration creates organisation membership, employee, contract, shift, timesheet, leave, pay-rate, pay-run, document, candidate and audit-log tables. Row Level Security is enabled on each application table. The organisation-creation RPC creates the first owner membership for the authenticated user.

Review the migration in a non-production project first. In particular, test that a user in Organisation A cannot read or mutate Organisation B records.

## 3. Add local environment variables

Copy `.env.example` to `.env.local`, then enter the project URL and publishable/anon key from **Project Settings → API**:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

Never commit `.env.local`. Never put a service-role key in a `NEXT_PUBLIC_*` variable or client-side code.

## 4. Add Vercel environment variables

In Vercel → Project → Settings → Environment Variables, add the same two values to Development, Preview and Production as appropriate. Keep separate Supabase projects for development/staging and production when possible. Redeploy after setting variables.

## 5. Authentication integration

The existing login and registration forms are still template forms and are not connected to Supabase. The next implementation step is to add the supported Supabase SSR client packages, wire the auth forms to server actions, add session refresh through the Next.js request proxy, and protect dashboard routes. Do not treat the current demo login as secure authentication.

After registration, the authenticated user should create an organisation through `rpc('create_organisation', { org_name })`; do not allow the browser to assign itself an owner role by inserting a membership directly.

## 6. Security and compliance checklist

- Enable email confirmation and configure the production email sender.
- Configure password reset and account recovery URLs.
- Verify RLS isolation with at least two test organisations and users.
- Use private Storage buckets and signed URLs for employee documents.
- Define retention and deletion rules before uploading employee documents.
- Restrict access to payroll and contract information by role.
- Add audit events for changes to employee, contract, leave and payroll records.
- Configure backups and test restoration.
- Review UK GDPR, the Data Protection Act 2018, ICO employment-record guidance and data-processing agreements.
- Do not use this schema as a payroll calculator or HMRC RTI filing engine. Statutory calculations and submissions need a separately validated payroll implementation or compliant provider.

## 7. Install the application SDK

When implementing the client integration, add the current supported packages using the package manager so the lockfile is updated together:

`npm install @supabase/supabase-js @supabase/ssr`

Then implement typed browser and server clients using the official Supabase SSR pattern. This repository intentionally does not contain a hand-rolled auth/session implementation.
