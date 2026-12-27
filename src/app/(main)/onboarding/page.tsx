import { redirect } from "next/navigation";

import type { Metadata } from "next";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { getLiveWorkspace } from "@/lib/hr/workspace";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { CreateCompanyForm } from "./_components/create-company-form";
import { signOut } from "./actions";

export const metadata: Metadata = { title: "Join or set up a company" };

export default async function OnboardingPage() {
  if (!isSupabaseConfigured()) redirect("/dashboard/hr");

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/v2/login");

  // Someone who was invited joins that company straight away.
  const { error } = await supabase.rpc("accept_my_invites");
  if (error) throw new Error(`Invitations could not be checked: ${error.message}`);
  if (await getLiveWorkspace(supabase)) redirect("/dashboard/hr");

  const { data: canCreate, error: checkError } = await supabase.rpc("can_create_organisation");
  if (checkError) throw new Error(`Access could not be checked: ${checkError.message}`);

  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>{canCreate ? "Set up your company" : "You need an invitation"}</CardTitle>
          <CardDescription>
            {canCreate
              ? `You will be the owner. If your employer already uses this workspace, ask them to invite ${user.email}, then reload this page.`
              : `Ask your employer to invite ${user.email}, then reload this page. Your role decides what you can see.`}
          </CardDescription>
        </CardHeader>
        {canCreate && (
          <CardContent>
            <CreateCompanyForm />
          </CardContent>
        )}
        <CardFooter>
          <form action={signOut}>
            <Button type="submit" variant="ghost" size="sm">
              Sign out
            </Button>
          </form>
        </CardFooter>
      </Card>
    </main>
  );
}
