import Link from "next/link";

import { cn } from "cn";

/** Opens in a new tab, so a half-finished form is never lost. */
export function LegalLinks({ className }: Readonly<{ className?: string }>) {
  const link = "underline-offset-4 hover:underline";
  return (
    <nav aria-label="Legal" className={cn("text-muted-foreground flex gap-4 text-sm", className)}>
      <Link prefetch={false} target="_blank" className={link} href="/privacy">
        Privacy
      </Link>
      <Link prefetch={false} target="_blank" className={link} href="/terms">
        Terms
      </Link>
    </nav>
  );
}

export function AgreeNote() {
  const link = "text-foreground underline underline-offset-4";
  return (
    <p className="text-muted-foreground text-center text-xs">
      By creating an account you agree to our{" "}
      <Link prefetch={false} target="_blank" className={link} href="/terms">
        terms
      </Link>
      . Our{" "}
      <Link prefetch={false} target="_blank" className={link} href="/privacy">
        privacy policy
      </Link>{" "}
      explains how we look after your information.
    </p>
  );
}
