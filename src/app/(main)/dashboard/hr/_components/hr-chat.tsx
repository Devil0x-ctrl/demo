"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";

import { Chat, useChat } from "@ai-sdk/react";
import { DefaultChatTransport, getToolName, isToolUIPart, lastAssistantMessageIsCompleteWithToolCalls } from "ai/ui";
import { cn } from "cn";
import { ArrowUp, Bot, RotateCcw, SearchCheck, Square } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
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
import { AGENTS, type AgentId, ROLE_SUGGESTIONS } from "@/lib/hr/ai/agents";
import type { HrAgentMessage } from "@/lib/hr/ai/create-agent";
import { allowedTopics, TOPICS } from "@/lib/hr/ai/topics";
import { formatDate, titleCase } from "@/lib/hr/format";
import type { OrgRole } from "@/lib/hr/types";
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
  getMyDetails: "Checked your own details",
  searchHelp: "Searched policies and help",
  getCompliance: "Checked licences and insurance",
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

const OWN_INTRO = "Ask about your own leave, shifts, training and goals, how things work here, or the subjects below.";
const DISMISSED = "The user said no. Nothing was changed.";
const FAILED = "The change could not be saved. Nothing was changed.";

/** Holds one conversation. Keep it above the chat to continue the same one elsewhere. */
export const createHrChat = () =>
  new Chat<HrAgentMessage>({
    transport: new DefaultChatTransport({ api: "/api/hr/chat" }),
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithToolCalls,
  });

interface HrChatProps {
  agent: AgentId;
  chat?: Chat<HrAgentMessage>;
  /** Fills a side panel instead of standing on the page as a card. */
  inPanel?: boolean;
  /** Sample workspace only: answers as this role would see it. */
  testRole?: OrgRole;
  /** Asks this as soon as the chat opens, once for each new object. */
  opening?: { text: string } | null;
}

export function HrChat({ agent, chat, inPanel = false, testRole, opening }: Readonly<HrChatProps>) {
  const { workspace, data: ownData, demo, can, insert, update } = useHr();
  const data = testRole && demo ? demo.viewAs(testRole).data : ownData;
  const { nameOf, find } = usePeople();
  const [input, setInput] = useState("");
  const { title, intro } = AGENTS[agent];
  const role = testRole ?? workspace.role;
  // Most roles cannot read the rules, but the rules still apply to them.
  const rule = (demo?.progress.all ?? ownData).ai_role_rules.find((row) => row.role === role);
  const topics = allowedTopics(role, rule?.topics ?? null);
  const suggestions = (agent === "assistant" ? ROLE_SUGGESTIONS[role] : undefined) ?? AGENTS[agent].suggestions;
  const [ownChat] = useState(createHrChat);

  const { messages, sendMessage, status, stop, error, setMessages, addToolOutput, regenerate, clearError } =
    useChat<HrAgentMessage>({ chat: chat ?? ownChat });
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
    ...(workspace.mode === "demo" ? { sampleData, industry: workspace.organisation.industry, role, rule } : {}),
  };

  const ask = (text: string) => {
    if (!text.trim() || busy) return;
    clearError();
    setInput("");
    void sendMessage({ text: text.trim() }, { body });
  };

  const opened = useRef<object | null>(null);
  useEffect(() => {
    if (!opening || opened.current === opening) return;
    opened.current = opening;
    ask(opening.text);
  });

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
    <Card className={cn(inPanel && "min-h-0 flex-1 rounded-none border-0 pt-0 shadow-none ring-0")}>
      <CardHeader>
        {!inPanel && (
          <CardTitle className="flex items-center gap-2">
            <Bot className="size-4" aria-hidden="true" />
            {title}
          </CardTitle>
        )}
        <CardDescription>{agent === "assistant" && !topics.includes("people") ? OWN_INTRO : intro}</CardDescription>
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
      <CardContent className={cn("flex flex-col gap-4", inPanel && "min-h-0 flex-1 overflow-y-auto")}>
        {messages.length === 0 ? (
          <div className="flex flex-col gap-4">
            {agent === "assistant" && (
              <div className="flex flex-wrap items-center gap-1.5 text-sm">
                <span className="text-muted-foreground">You can ask about:</span>
                {["Your own details", "Policies and help", ...topics.map((topic) => TOPICS[topic])].map((topic) => (
                  <Badge key={topic} variant="secondary">
                    {topic}
                  </Badge>
                ))}
              </div>
            )}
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
          </div>
        ) : (
          <div className={cn(inPanel ? "min-h-64 flex-1" : "h-[28rem]")}>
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
                                role={testRole}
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
        {error && workspace.mode === "demo" && (
          <p className="text-muted-foreground text-sm">
            The demo answers simple questions from its own records. {error.message}
          </p>
        )}
        {error && workspace.mode === "live" && (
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
          including names, are sent to your company's AI provider to answer you.
        </p>
      </CardContent>
    </Card>
  );
}
