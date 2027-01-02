/**
 * Once a month, someone compares the rules in the app with Acas and GOV.UK, then changes the date here.
 * The steps are in docs/monthly-law-check.md.
 */
export const LAW_CHECK: { checkedOn: string; checkedBy: string | null } = {
  checkedOn: "2027-01-02",
  // The name of the person who does it. Not shown until it is filled in.
  checkedBy: null,
};
/** After this many days the app says the rules are due another look. */
export const LAW_CHECK_DAYS = 45;
