import { Clock3 } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

/** Shown while the people who run the app have not finished setting something up. Customers cannot do it themselves. */
export function NotReadyNotice({ what }: Readonly<{ what: string }>) {
  return (
    <Alert>
      <Clock3 />
      <AlertTitle>{what} is not available yet</AlertTitle>
      <AlertDescription>We are still setting it up. Everything else on this page works as normal.</AlertDescription>
    </Alert>
  );
}
