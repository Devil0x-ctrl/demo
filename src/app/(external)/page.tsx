import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import type { Metadata } from "next";

import { APP_CONFIG } from "@/config/app-config";

import { Landing } from "./_components/landing";

const title = `${APP_CONFIG.name}: HR for small UK employers who have no HR team`;
const description =
  "Staff records, leave, rotas and payroll prep, checked against UK employment law. See when the new six-month dismissal rule reaches your staff, free and with no sign-up.";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: "/" },
  openGraph: { title, description, type: "website", locale: "en_GB", siteName: APP_CONFIG.name },
};

/** People who are logged in go straight to work. Everyone else sees what this is. */
export default async function Home() {
  const isLoggedIn = (await cookies()).getAll().some(({ name }) => /^sb-.+-auth-token(\.0)?$/.test(name));
  if (isLoggedIn) redirect("/dashboard/hr");
  return <Landing />;
}
