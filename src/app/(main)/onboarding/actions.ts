"use server";

import { redirect } from "next/navigation";

import { createSupabaseServerClient } from "@/lib/supabase/server";

export interface CreateCompanyState {
  error: string | null;
}

export async function createCompany(_previous: CreateCompanyState, form: FormData): Promise<CreateCompanyState> {
  const name = String(form.get("name") ?? "").trim();
  if (name.length < 2 || name.length > 160) return { error: "Enter your company name." };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("create_organisation", { org_name: name });
  if (error) return { error: "Your company could not be created. Please try again." };
  redirect("/dashboard/hr/organisation");
}

export async function signOut() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/auth/v2/login");
}
