import type { WorkRecord } from "../types";
import { needsLandlord, num, text } from "../work";
import { managedMoney, rentAccounts } from "./money";
import { SAFETY_COLUMNS, safetyProperties, safetyRow } from "./safety";

const MOST = 25;

/** The lettings picture for the AI. No phone numbers, emails, bank details, notes or free text. */
export function lettingsSummary(records: WorkRecord[], today: string) {
  const titleOf = (id: unknown) => records.find((row) => row.id === id)?.title ?? null;
  const money = managedMoney(records);
  return {
    today,
    rentOwed: rentAccounts(records, today)
      .filter((account) => account.owed > 0)
      .slice(0, MOST)
      .map((account) => ({
        tenancy: account.tenancy.title,
        property: account.property?.title ?? null,
        monthlyRent: account.rent,
        owed: account.owed,
        unpaidSince: account.since,
        daysLate: account.daysLate,
      })),
    landlordsMoney: {
      readyToPay: money.reduce((total, home) => total + home.toPay, 0),
      yourFeesDue: money.reduce((total, home) => total + Math.max(0, home.feeDue), 0),
      byProperty: money
        .filter((home) => home.held !== 0)
        .slice(0, MOST)
        .map((home) => ({ property: home.property.title, held: home.held, readyToPay: home.toPay })),
    },
    openRepairs: records
      .filter((row) => row.module === "repairs" && row.status !== "completed")
      .slice(0, MOST)
      .map((row) => ({
        repair: row.title,
        property: titleOf(row.parent_id),
        urgency: row.data.priority,
        stage: row.status,
        fixBy: row.data.fix_by,
        isLate: text(row.data.fix_by) < today,
        quote: row.data.quote ?? null,
        waitingForLandlord: needsLandlord(
          row.data,
          num(records.find((home) => home.id === row.parent_id)?.data.spend_limit),
        ),
      })),
    safetyDates: safetyProperties(records)
      .flatMap((home) =>
        safetyRow(home, records, today)
          .filter((cell) => ["late", "missing", "soon"].includes(cell.state))
          .map((cell) => ({
            property: home.title,
            check: SAFETY_COLUMNS.find((column) => column.id === cell.id)?.label,
            state: cell.state,
            due: cell.due,
          })),
      )
      .slice(0, 40),
    homesToLet: records
      .filter(
        (row) =>
          row.module === "properties" && row.data.listing === "rent" && ["preparing", "available"].includes(row.status),
      )
      .slice(0, MOST)
      .map(({ title, data }) => ({
        property: title,
        kind: data.kind,
        area: data.area ?? null,
        monthlyRent: data.monthly_rent,
        bedrooms: data.bedrooms ?? null,
        furnished: data.furnished ?? null,
        availableFrom: data.available_from ?? null,
        petsWelcome: data.pets_ok ?? null,
        councilTaxBand: data.council_tax ?? null,
        energyRating: data.epc_rating ?? null,
        bestThings: data.best_bits ?? null,
      })),
  };
}
