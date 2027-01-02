/** What the app costs, in whole pounds before VAT. Change it here and every page follows. */
export const MONTHLY_PRICE = 49;
/** Paying for a year costs ten months. */
export const YEARLY_PRICE = MONTHLY_PRICE * 10;
export const MOST_PEOPLE = 50;
export const TRIAL_DAYS = 30;
/** Longer answers from the built-in AI, for the whole company. The database keeps the count and sets the same limit. */
export const AI_ANSWERS = 300;

/**
 * Payment pages made in Stripe or GoCardless, such as https://buy.stripe.com/abc.
 * Until these are filled in, people ask for an invoice instead.
 */
export const PAYMENT_LINKS: { monthly: string | null; yearly: string | null } = { monthly: null, yearly: null };

/** Tells the payment company which customer paid. */
export function paymentUrl(link: string, organisationId: string): string {
  const url = new URL(link);
  if (url.hostname.endsWith("stripe.com")) url.searchParams.set("client_reference_id", organisationId);
  return url.toString();
}
