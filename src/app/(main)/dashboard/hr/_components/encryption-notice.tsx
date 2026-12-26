"use client";

import { useState } from "react";

import { Copy, KeyRound } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";

const createLock = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))));

/** Shown until the server has the secret that locks saved keys. */
export function EncryptionNotice() {
  const [value, setValue] = useState<string | null>(null);
  return (
    <Alert>
      <KeyRound />
      <AlertTitle>One setup step first</AlertTitle>
      <AlertDescription className="flex flex-col gap-3">
        <p>
          Keys are locked before they are saved, and this app does not have its lock yet. In Vercel, open Settings, then
          Environment Variables. Add one called APP_ENCRYPTION_KEY, mark it as sensitive, then redeploy.
        </p>
        {value ? (
          <div className="flex w-full gap-2">
            <Input
              readOnly
              aria-label="Value for APP_ENCRYPTION_KEY"
              value={value}
              onFocus={(event) => event.target.select()}
            />
            <Button
              variant="outline"
              size="icon"
              aria-label="Copy value"
              onClick={() =>
                void navigator.clipboard.writeText(value).then(
                  () => toast.add({ type: "success", title: "Copied. Paste it into Vercel only." }),
                  () =>
                    toast.add({
                      type: "error",
                      title: "Copy it by hand",
                      description: "Your browser blocked copying.",
                    }),
                )
              }
            >
              <Copy />
            </Button>
          </div>
        ) : (
          <Button size="sm" variant="outline" className="w-fit" onClick={() => setValue(createLock())}>
            Make a value for me
          </Button>
        )}
      </AlertDescription>
    </Alert>
  );
}
