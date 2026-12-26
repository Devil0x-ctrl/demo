export type AgentId = "assistant" | "analytics" | "compensation" | "market-pricing" | "hrbp";

export const AGENT_IDS: readonly AgentId[] = ["assistant", "analytics", "compensation", "market-pricing", "hrbp"];

export const AGENTS: Record<AgentId, { title: string; intro: string; focus: string; suggestions: string[] }> = {
  assistant: {
    title: "HR assistant",
    intro: "Ask about your people, leave, rotas, hours and compliance. It can also prepare changes for you to approve.",
    focus: "Help with day-to-day HR work across the whole workspace.",
    suggestions: [
      "What needs my attention today?",
      "Is anything overdue in our work this week?",
      "Who is off in the next two weeks?",
      "What should we fix on the UK employer check?",
      "Create an onboarding checklist for our newest starter",
    ],
  },
  analytics: {
    title: "Analytics agent",
    intro: "Ask questions about headcount, turnover, absence and people costs. Answers use your live records.",
    focus:
      "Analyse workforce data. State the period and the definition behind each figure, and point out small samples.",
    suggestions: [
      "How has headcount changed this year?",
      "Which department has taken the most leave?",
      "Compare salary cost by department",
    ],
  },
  compensation: {
    title: "Compensation agent",
    intro: "Test pay review ideas against current salaries before you decide.",
    focus:
      "Help plan pay reviews. Use calculatePayReview for every calculation. Never recommend pay using protected characteristics, and suggest an equal pay check for larger reviews.",
    suggestions: [
      "What would a 3% rise for everyone cost?",
      "Compare a 2% and a 4% rise for Operations",
      "Who has no pay rate recorded?",
    ],
  },
  "market-pricing": {
    title: "Market pricing agent",
    intro: "Work through how your pay compares with benchmarks you provide.",
    focus:
      "Help compare pay with market data the user supplies. You have no live salary feed, so never state a market salary as fact. Ask for the source, date and sample size of any benchmark.",
    suggestions: [
      "Which roles should we benchmark first?",
      "What makes a salary benchmark reliable?",
      "List our current salaries by job title",
    ],
  },
  hrbp: {
    title: "HRBP agent",
    intro: "Prepare fair, structured conversations and follow-up plans. Use initials for sensitive cases.",
    focus:
      "Coach managers through people issues: check facts, company policy and consistency, hear the employee, agree proportionate steps, follow up. Refer to the Acas Code of Practice where it is relevant. Recommend qualified HR or legal advice for dismissal, discrimination, whistleblowing, grievance, safeguarding or health matters.",
    suggestions: [
      "Prepare a return-to-work conversation",
      "Plan a first conversation about missed deadlines",
      "Draft questions for a probation review",
    ],
  },
};

export const isAgentId = (value: unknown): value is AgentId => AGENT_IDS.includes(value as AgentId);
