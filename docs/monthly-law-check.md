# Monthly law check

Do this in the first week of each month. It takes about an hour.

| Rule in the app | Where it is used | Official page |
| --- | --- | --- |
| Unfair dismissal after six months, tribunal time limits, holiday records, harassment | `src/lib/hr/employer-check.ts`, front page | https://www.acas.org.uk/employment-rights-act-2025 |
| Right to work, including subcontractors, and fines | `src/lib/hr/clearance.ts`, front page | https://www.gov.uk/government/publications/right-to-work-checks-employers-guide |
| CIS rates and tax months | `src/lib/hr/invoice.ts`, `src/lib/hr/xero.ts` | https://www.gov.uk/what-is-the-construction-industry-scheme |
| VAT reverse charge for building work | `src/lib/hr/invoice.ts` | https://www.gov.uk/guidance/vat-domestic-reverse-charge-for-building-and-construction-services |
| Employers' liability insurance | `src/lib/hr/employer-check.ts` | https://www.gov.uk/employers-liability-insurance |
| Minimum wage and National Insurance, every April | search the code for the figures | https://www.gov.uk/national-minimum-wage-rates |
| Lettings: deposits, safety, rent rises | `src/lib/hr/work/lettings.ts` | https://www.gov.uk/renting-out-a-property |

1. Open each page and look at its "last updated" date. If it has not changed since last time, move on.
2. If something changed, write down what, and fix the app before the date it starts.
3. Put today's date and your name in `src/config/law-checks.ts`.
