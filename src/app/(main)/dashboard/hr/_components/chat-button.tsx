"use client";

import { useState } from "react";

import { usePathname } from "next/navigation";

import { MessageCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ROLE_LABELS } from "@/lib/hr/permissions";

import { useAskStore } from "./ask-store";
import { createHrChat, HrChat } from "./hr-chat";
import { useHr } from "./hr-provider";

/** The chat on every page. The conversation is kept while moving around the app. */
export function ChatButton() {
  const { workspace } = useHr();
  const pathname = usePathname();
  const [chat] = useState(createHrChat);
  const { question, isOpen, setOpen } = useAskStore();

  // These pages already have a chat of their own.
  if (pathname.startsWith("/dashboard/hr/ai-workspace")) return null;

  return (
    <Sheet open={isOpen} onOpenChange={setOpen}>
      <SheetTrigger
        render={
          <Button
            size="lg"
            // Lets a look leave the button out until there is a conversation to go back to.
            data-asked={question ? "" : undefined}
            className="fixed right-4 bottom-4 z-40 rounded-full shadow-lg sm:right-6 sm:bottom-6 print:hidden"
          />
        }
      >
        <MessageCircle data-icon="inline-start" />
        Ask AI
      </SheetTrigger>
      <SheetContent className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>Ask AI</SheetTitle>
          <SheetDescription>Answers match your role: {ROLE_LABELS[workspace.role]}</SheetDescription>
        </SheetHeader>
        <HrChat agent="assistant" chat={chat} inPanel opening={question} />
      </SheetContent>
    </Sheet>
  );
}
