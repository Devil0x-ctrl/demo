/** Sign-in buttons the site can show. Each one also has to be switched on in Supabase. */
const SIGN_IN_PROVIDERS = { google: "Google", azure: "Microsoft" } as const;
export type SignInProvider = keyof typeof SIGN_IN_PROVIDERS;

/** Reads a list such as "google,azure" from the settings, so no button appears before it works. */
export const getSignInProviders = (): { id: SignInProvider; label: string }[] => {
  const wanted = (process.env.NEXT_PUBLIC_SIGN_IN_WITH ?? "").toLowerCase().split(/[\s,]+/);
  return (Object.keys(SIGN_IN_PROVIDERS) as SignInProvider[])
    .filter((id) => wanted.includes(id))
    .map((id) => ({ id, label: SIGN_IN_PROVIDERS[id] }));
};
