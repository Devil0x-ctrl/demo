import type { SurveyResults } from "./types";

export interface SurveyAnswer {
  survey_id: string;
  scores: number[];
  comment: string;
}

/** Fewer answers than this could give away who said what. The database uses the same number. */
export const MINIMUM_ANSWERS = 5;

/** The first question of every survey. It is used for the recommend score. */
export const RECOMMEND_QUESTION = "How likely are you to recommend working here to a friend?";

export const SURVEY_TEMPLATES: { id: string; label: string; description: string; questions: string[] }[] = [
  {
    id: "pulse",
    label: "Quick check",
    description: "Five questions, one minute",
    questions: [
      RECOMMEND_QUESTION,
      "I have a fair amount of work.",
      "My manager supports me.",
      "I have what I need to do my job.",
      "I feel valued here.",
    ],
  },
  {
    id: "full",
    label: "Full survey",
    description: "Ten questions about working here",
    questions: [
      RECOMMEND_QUESTION,
      "I have a fair amount of work.",
      "My manager supports me.",
      "I have what I need to do my job.",
      "I feel valued here.",
      "I can grow and learn here.",
      "I can speak up without worrying.",
      "People are treated fairly here.",
      "I feel safe at work.",
      "I know where the company is going.",
    ],
  },
  {
    id: "starter",
    label: "New starters",
    description: "How the first weeks went",
    questions: [
      RECOMMEND_QUESTION,
      "The job is what I expected.",
      "I was made to feel welcome.",
      "I got the training I needed.",
      "I know who to ask for help.",
    ],
  },
  { id: "blank", label: "Write my own", description: "Start with one question", questions: [RECOMMEND_QUESTION] },
];

export function summariseSurvey(answers: SurveyAnswer[], isClosed: boolean): SurveyResults {
  const answered = answers.length;
  if (!isClosed || answered < MINIMUM_ANSWERS) return { answered, averages: null, enps: null, comments: null };
  const count = answers[0].scores.length;
  const averages = Array.from({ length: count }, (_, index) => {
    const total = answers.reduce((sum, answer) => sum + answer.scores[index], 0);
    return Math.round((total / answered) * 10) / 10;
  });
  const promoters = answers.filter((answer) => answer.scores[0] >= 9).length;
  const detractors = answers.filter((answer) => answer.scores[0] <= 6).length;
  return {
    answered,
    averages,
    enps: Math.round((100 * (promoters - detractors)) / answered),
    // Alphabetical, so the order says nothing about who answered when.
    comments: answers
      .map((answer) => answer.comment.trim())
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b)),
  };
}

const THEMES: [theme: string, words: string[], idea: string][] = [
  [
    "Workload",
    ["busy", "workload", "overtime", "tired", "stress", "hours", "staff", "cover"],
    "Look at rotas and overtime, and agree what can stop.",
  ],
  [
    "Pay",
    ["pay", "salary", "wage", "bonus", "money"],
    "Compare pay with similar jobs, and explain how pay is decided.",
  ],
  ["Managers", ["manager", "boss", "support", "listen", "feedback"], "Start short, regular check-ins."],
  [
    "Tools & equipment",
    ["equipment", "tools", "van", "computer", "system", "broken", "software"],
    "List what is broken and fix the worst first.",
  ],
  [
    "Growth",
    ["training", "learn", "career", "promotion", "develop"],
    "Offer training and share opportunities inside the company.",
  ],
  ["Communication", ["communication", "told", "news", "update", "change"], "Send a short weekly update."],
];

/** Groups comments by the words they use, so the main worries stand out. */
export function findThemes(comments: string[]) {
  return THEMES.map(([theme, words, idea]) => ({
    theme,
    idea,
    count: comments.filter((comment) => {
      const said = new Set(comment.toLowerCase().match(/[a-z]+/g) ?? []);
      return words.some((word) => said.has(word) || said.has(`${word}s`));
    }).length,
  }))
    .filter(({ count }) => count > 0)
    .sort((a, b) => b.count - a.count);
}
