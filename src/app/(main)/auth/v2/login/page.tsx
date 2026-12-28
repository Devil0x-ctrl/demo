import Link from "next/link";

import { Globe } from "lucide-react";

import { LegalLinks } from "@/components/legal-links";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { APP_CONFIG } from "@/config/app-config";

import { LoginForm } from "../../_components/login-form";

export default async function LoginV2({ searchParams }: PageProps<"/auth/v2/login">) {
  const { next, notice } = await searchParams;

  return (
    <>
      <div className="mx-auto flex w-full flex-col justify-center space-y-8 sm:w-[350px]">
        <div className="space-y-2 text-center">
          <h1 className="text-3xl font-medium">Login to your account</h1>
          <p className="text-muted-foreground text-sm">Please enter your details to login.</p>
        </div>
        <div className="space-y-4">
          {notice === "link" && (
            <Alert>
              <AlertDescription>
                That link has expired or was opened in a different browser. Log in, or ask for a new link.
              </AlertDescription>
            </Alert>
          )}
          <LoginForm next={typeof next === "string" ? next : undefined} />
        </div>
      </div>

      <div className="absolute top-5 flex w-full justify-end px-10">
        <div className="text-muted-foreground text-sm">
          Don&apos;t have an account?{" "}
          <Link prefetch={false} className="text-foreground" href="register">
            Register
          </Link>
        </div>
      </div>

      <div className="absolute bottom-5 flex w-full justify-between px-10">
        <div className="flex flex-wrap gap-x-4 text-sm">
          {APP_CONFIG.copyright}
          <LegalLinks />
        </div>
        <div className="flex items-center gap-1 text-sm">
          <Globe className="text-muted-foreground size-4" />
          ENG
        </div>
      </div>
    </>
  );
}
