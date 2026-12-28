import Link from "next/link";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export function DemoNotice() {
  return (
    <Alert>
      <AlertTitle>Accounts are not switched on yet</AlertTitle>
      <AlertDescription>
        Sign-up is not open here. <Link href="/dashboard/hr">Open the sample workspace</Link> instead.
      </AlertDescription>
    </Alert>
  );
}
