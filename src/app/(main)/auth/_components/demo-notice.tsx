import Link from "next/link";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export function DemoNotice() {
  return (
    <Alert>
      <AlertTitle>Accounts are not switched on yet</AlertTitle>
      <AlertDescription>
        This deployment has no database connected. <Link href="/dashboard/hr">Open the sample workspace</Link> instead.
      </AlertDescription>
    </Alert>
  );
}
