import Link from "next/link";

import { ForgotPasswordForm } from "../../_components/password-forms";

export default function ForgotPasswordPage() {
  return (
    <div className="mx-auto flex w-full flex-col justify-center gap-6 sm:w-[350px]">
      <div className="flex flex-col gap-2 text-center">
        <h1 className="text-3xl font-medium">Reset your password</h1>
        <p className="text-muted-foreground text-sm">We will email you a link to choose a new one.</p>
      </div>
      <ForgotPasswordForm />
      <Link
        prefetch={false}
        href="/auth/v2/login"
        className="text-muted-foreground text-center text-sm hover:underline"
      >
        Back to login
      </Link>
    </div>
  );
}
