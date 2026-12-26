"use client";

import { type FormEvent, useState } from "react";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, getToolName, isToolUIPart, lastAssistantMessageIsCompleteWithToolCalls } from "ai/ui";
import { ArrowUp, Bot, RotateCcw, SearchCheck, Square } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupTextarea } from "@/components/ui/input-group";
import { Message, MessageContent } from "@/components/ui/message";
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "@/components/ui/message-scroller";
import { Trace, TraceIcon, TraceLine, TraceTitle } from "@/components/ui/trace";
import { AGENTS, type AgentId } from "@/lib/hr/ai/agents";
import type { HrAgentMessage } from "@/lib/hr/ai/create-agent";
import { formatDate, titleCase } from "@/lib/hr/format";
import { findModule } from "@/lib/hr/work";

import { AssistantText } from "./assistant-text";
import { useHr } from "./hr-provider";
import { QuickAnswerCard } from "./quick-answer-card";
import { shiftConflict, toShift } from "./shift-form";
import { usePeople } from "./use-people";

const TOOL_LABELS: Record<string, string> = {
  getAttentionItems: "Checked what needs attention",
  findEmployees: "Searched employees",
  getLeave: "Checked leave",
  getLeaveBalance: "Checked leave balance",
  getWorkforceReport: "Read workforce figures",
  getHoursAndCover: "Checked hours and cover",
  getRightToWork: "Checked right-to-work dates",
  getEmployerCheck: "Ran the UK employer check",
  getRecords: "Looked at your records",
  getPlans: "Worked out your plans",
  getPay: "Checked pay rates",
  calculatePayReview: "Calculated pay review",
};

interface ProposalProps {
  title: string;
  lines: string[];
  confirmLabel: string;
  outcome: string | null;
  onConfirm: () => void;
  onDismiss: () => void;
}

function Proposal({ title, lines, confirmLabel, outcome, onConfirm, onDismiss }: ProposalProps) {
  const [busy, setBusy] = useState(false);
  return (
    <Card size="sm" className="max-w-lg">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{outcome ?? "Nothing changes until you approve this."}</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="flex flex-col gap-1">
          {lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </CardContent>
      {!outcome && (
        <CardFooter className="gap-2">
          <Button
            size="sm"
            disabled={busy}
            onClick={() => {
              setBusy(true);
              onConfirm();
            }}
          >
            {confirmLabel}
          </Button>
          <Button size="sm" variant="outline" disabled={busy} onClick={onDismiss}>
            No thanks
          </Button>
        </CardFooter>
      )}
    </Card>
  );
}

const DISMISSED = "The user said no. Nothing was changed.";
const FAILED = "The change could not be saved. Nothing was changed.";

export function HrChat({ agent }: Readonly<{ agent: AgentId }>) {
  const { workspace, data, can, insert, update } = useHr();
  const { nameOf, find } = usePeople();
  const [input, setInput] = useState("");
  const { title, intro, suggestions } = AGENTS[agent];

  const { messages, sendMessage, status, stop, error, setMessages, addToolOutput, regenerate, clearError } =
    useChat<HrAgentMessage>({
      transport: new DefaultChatTransport({ api: "/api/hr/chat" }),
      sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithToolCalls,
    });
  const busy = status === "submitted" || status === "streaming";
  // The sample workspace only exists in this browser, so its records travel with each question.
  // Invoices, customers and bank details are left out: the assistant has no use for them.
  const {
    billing_profiles: _billing,
    customers: _customers,
    invoices: _invoices,
    proposals: _proposals,
    people_records: people,
    ...others
  } = data;
  const isPrivate = (module: string) => findModule(module)?.keepFromAi;
  const sampleData = { ...others, people_records: people.filter((row) => !isPrivate(row.module)) };
  const body = {
    agent,
    ...(workspace.mode === "demo" ? { sampleData, industry: workspace.organisation.industry } : {}),
  };

  const ask = (text: string) => {
    if (!text.trim() || busy) return;
    clearError();
    setInput("");
    void sendMessage({ text: text.trim() }, { body });
  };

  type ToolPart = Extract<HrAgentMessage["parts"][number], { toolCallId: string }>;

  const renderTool = (part: ToolPart) => {
    const outcome = part.state === "output-available" && typeof part.output === "string" ? part.output : null;
    // Proposals only appear once the assistant has finished writing them.

    if (
      part.type === "tool-proposeLeaveDecision" &&
      (part.state === "input-available" || part.state === "output-available")
    ) {
      const { input: proposal, toolCallId } = part;
      const request = data.leave_requests.find((row) => row.id === proposal.leaveRequestId);
      const answer = (output: string) =>
        void addToolOutput({ tool: "proposeLeaveDecision", toolCallId, output, options: { body } });
      return (
        <Proposal
          title={`${proposal.decision === "approved" ? "Approve" : "Decline"} leave?`}
          // Shown from the real record, not from what the assistant wrote.
          lines={
            request
              ? [
                  nameOf(request.employee_id),
                  `${formatDate(request.starts_on)} – ${formatDate(request.ends_on)}, ${Number(request.requested_days)} working days`,
                  ...(proposal.note ? [`Note: ${proposal.note}`] : []),
                ]
              : ["This request could not be found."]
          }
          confirmLabel={proposal.decision === "approved" ? "Approve leave" : "Decline leave"}
          outcome={outcome}
          onDismiss={() => answer(DISMISSED)}
          onConfirm={async () => {
            if (!request || request.status !== "pending" || !can.review) return answer(FAILED);
            const saved = await update("leave_requests", request.id, {
              status: proposal.decision,
              review_note: proposal.note ?? null,
            });
            answer(saved ? `Leave ${proposal.decision}.` : FAILED);
          }}
        />
      );
    }

    if (part.type === "tool-proposeShift" && (part.state === "input-available" || part.state === "output-available")) {
      const { input: proposal, toolCallId } = part;
      const person = find(proposal.employeeId);
      const values = {
        employee_id: proposal.employeeId,
        date: proposal.date,
        start: proposal.start,
        end: proposal.end,
        unpaid_break_minutes: String(proposal.unpaidBreakMinutes),
      };
      const answer = (output: string) =>
        void addToolOutput({ tool: "proposeShift", toolCallId, output, options: { body } });
      return (
        <Proposal
          title="Add a draft shift?"
          lines={[
            person ? nameOf(person.id) : "This employee could not be found.",
            `${formatDate(proposal.date)}, ${proposal.start}–${proposal.end}`,
            `${proposal.unpaidBreakMinutes} minute unpaid break`,
          ]}
          confirmLabel="Add draft shift"
          outcome={outcome}
          onDismiss={() => answer(DISMISSED)}
          onConfirm={async () => {
            if (!person || !can.review) return answer(FAILED);
            const conflict = shiftConflict(data, values);
            if (conflict) return answer(`${conflict} Nothing was changed.`);
            const saved = await insert("shifts", [
              { ...toShift(values), role_title: person.job_title, location: person.location, status: "draft" },
            ]);
            answer(saved ? "Draft shift added. It still needs publishing on the rota." : FAILED);
          }}
        />
      );
    }

    if (
      part.type === "tool-proposeOnboardingTasks" &&
      (part.state === "input-available" || part.state === "output-available")
    ) {
      const { input: proposal, toolCallId } = part;
      const person = find(proposal.employeeId);
      const answer = (output: string) =>
        void addToolOutput({ tool: "proposeOnboardingTasks", toolCallId, output, options: { body } });
      return (
        <Proposal
          title={`Add ${proposal.phase} tasks for ${person ? nameOf(person.id) : "an unknown employee"}?`}
          lines={proposal.tasks.map((task) => `${task.title}, due ${formatDate(task.dueOn)}`)}
          confirmLabel={`Add ${proposal.tasks.length} tasks`}
          outcome={outcome}
          onDismiss={() => answer(DISMISSED)}
          onConfirm={async () => {
            if (!person || !can.review) return answer(FAILED);
            const saved = await insert(
              "onboarding_tasks",
              proposal.tasks.map((task) => ({
                employee_id: person.id,
                phase: proposal.phase,
                title: task.title,
                due_on: task.dueOn,
                completed_at: null,
              })),
            );
            answer(saved ? `${proposal.tasks.length} tasks added.` : FAILED);
          }}
        />
      );
    }

    const running = part.state === "input-streaming" || part.state === "input-available";
    const name = getToolName(part);
    return (
      <TraceLine status={running ? "running" : part.state === "output-error" ? "error" : undefined}>
        <TraceIcon>
          <SearchCheck />
        </TraceIcon>
        <TraceTitle>{TOOL_LABELS[name] ?? titleCase(name)}</TraceTitle>
      </TraceLine>
    );
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Bot className="size-4" aria-hidden="true" />
          {title}
        </CardTitle>
        <CardDescription>{intro}</CardDescription>
        {messages.length > 0 && (
          <CardAction>
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => {
                clearError();
                setMessages([]);
              }}
            >
              New conversation
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {messages.length === 0 ? (
          <div className="flex flex-wrap gap-2">
            {suggestions.map((suggestion) => (
              <Button
                key={suggestion}
                variant="outline"
                size="sm"
                className="h-auto min-h-7 max-w-full whitespace-normal text-left"
                onClick={() => ask(suggestion)}
              >
                {suggestion}
              </Button>
            ))}
          </div>
        ) : (
          <div className="h-[28rem]">
            <MessageScrollerProvider autoScroll>
              <MessageScroller>
                <MessageScrollerViewport>
                  <MessageScrollerContent>
                    {messages.map((message, position) => (
                      <MessageScrollerItem
                        key={message.id}
                        messageId={message.id}
                        scrollAnchor={message.role === "user"}
                      >
                        <Message align={message.role === "user" ? "end" : "start"}>
                          <MessageContent>
                            {message.parts.map((part, index) => {
                              if (part.type === "text" && part.text) {
                                return (
                                  <Bubble
                                    // biome-ignore lint/suspicious/noArrayIndexKey: message parts are append-only
                                    key={`${message.id}-${index}`}
                                    variant={message.role === "user" ? "default" : "ghost"}
                                  >
                                    <BubbleContent>
                                      {message.role === "user" ? part.text : <AssistantText text={part.text} />}
                                    </BubbleContent>
                                  </Bubble>
                                );
                              }
                              return isToolUIPart(part) ? (
                                <Trace key={part.toolCallId}>{renderTool(part as ToolPart)}</Trace>
                              ) : null;
                            })}
                          </MessageContent>
                        </Message>
                        {message.role === "user" &&
                          (position < messages.length - 1
                            ? messages[position + 1].role === "user"
                            : Boolean(error)) && (
                            <div className="mt-4">
                              <QuickAnswerCard
                                question={message.parts
                                  .map((part) => (part.type === "text" ? part.text : ""))
                                  .join(" ")}
                              />
                            </div>
                          )}
                      </MessageScrollerItem>
                    ))}
                    {status === "submitted" && (
                      <MessageScrollerItem messageId="thinking">
                        <Trace>
                          <TraceLine status="running">
                            <TraceTitle>Thinking</TraceTitle>
                          </TraceLine>
                        </Trace>
                      </MessageScrollerItem>
                    )}
                  </MessageScrollerContent>
                </MessageScrollerViewport>
                <MessageScrollerButton />
              </MessageScroller>
            </MessageScrollerProvider>
          </div>
        )}
        {error && (
          <Alert>
            <AlertTitle>AI is not available, so you have a built-in answer</AlertTitle>
            <AlertDescription>{error.message || "Please try again."}</AlertDescription>
            <Button
              size="sm"
              variant="outline"
              className="mt-2 w-fit"
              onClick={() => {
                clearError();
                void regenerate({ body });
              }}
            >
              <RotateCcw data-icon="inline-start" />
              Try again
            </Button>
          </Alert>
        )}
        <form
          onSubmit={(event: FormEvent) => {
            event.preventDefault();
            ask(input);
          }}
        >
          <InputGroup>
            <InputGroupTextarea
              aria-label={`Message the ${title}`}
              placeholder="Ask a question"
              value={input}
              maxLength={4000}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  ask(input);
                }
              }}
            />
            <InputGroupAddon align="block-end" className="justify-end">
              {busy ? (
                <InputGroupButton variant="default" size="icon-sm" aria-label="Stop" onClick={() => void stop()}>
                  <Square />
                </InputGroupButton>
              ) : (
                <InputGroupButton
                  type="submit"
                  variant="default"
                  size="icon-sm"
                  aria-label="Send"
                  disabled={!input.trim()}
                >
                  <ArrowUp />
                </InputGroupButton>
              )}
            </InputGroupAddon>
          </InputGroup>
        </form>
        <p className="text-muted-foreground text-xs">
          AI can be wrong. Check important figures, and keep decisions about people with a person. Relevant records,
          including names, are sent to the AI provider to answer you.
        </p>
      </CardContent>
    </Card>
  );
}
