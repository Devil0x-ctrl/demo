import type { ComponentProps } from "react";

import { Input } from "@/components/ui/input";

/** Never saved by the browser or shown on screen. */
export function ApiKeyInput(props: Omit<ComponentProps<typeof Input>, "type">) {
  return (
    <Input
      type="password"
      autoComplete="off"
      autoCorrect="off"
      spellCheck={false}
      data-1p-ignore
      data-lpignore="true"
      {...props}
    />
  );
}
