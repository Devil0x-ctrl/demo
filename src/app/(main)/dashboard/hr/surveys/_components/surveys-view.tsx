"use client";

import { type FormEvent, useEffect, useState } from "react";

import { ShieldCheck } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Progress } from "@/components/ui/progress";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { addDays, formatDate, todayKey } from "@/lib/hr/format";
import { findThemes, MINIMUM_ANSWERS, RECOMMEND_QUESTION, SURVEY_TEMPLATES } from "@/lib/hr/survey";
import type { Survey, SurveyResults } from "@/lib/hr/types";

import { useHr } from "../../_components/hr-provider";
import { EmptyState, PageHeader, StatusBadge } from "../../_components/page-kit";
import { ConfirmButton, RecordDialog } from "../../_components/record-dialog";

const SCORES = Array.from({ length: 11 }, (_, score) => score);

function AnswerForm({ survey }: Readonly<{ survey: Survey }>) {
  const { surveys } = useHr();
  const [scores, setScores] = useState<(number | null)[]>(() => survey.questions.map(() => null));
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const complete = scores.filter((score): score is number => score !== null);
    if (complete.length < scores.length) {
      setProblem("Give every question a score.");
      return;
    }
    setProblem(null);
    setSaving(true);
    await surveys.submit(survey.id, complete, comment);
    setSaving(false);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{survey.title}</CardTitle>
        <CardDescription>
          Your name is not kept with your answers. Closes on {formatDate(survey.closes_on)}.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form className="flex flex-col gap-6" onSubmit={(event) => void submit(event)}>
          {survey.questions.map((question, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: questions are fixed once a survey opens
            <fieldset key={index} className="flex flex-col gap-2">
              <legend className="mb-2 font-medium">{question}</legend>
              <div className="flex flex-wrap gap-1">
                {SCORES.map((score) => (
                  <Button
                    key={score}
                    size="icon-sm"
                    variant={scores[index] === score ? "default" : "outline"}
                    aria-pressed={scores[index] === score}
                    aria-label={`${score} out of 10`}
                    onClick={() => {
                      setProblem(null);
                      setScores(scores.map((value, position) => (position === index ? score : value)));
                    }}
                  >
                    {score}
                  </Button>
                ))}
              </div>
              <p className="text-muted-foreground text-xs">0 is not at all. 10 is completely.</p>
            </fieldset>
          ))}
          <Field>
            <FieldLabel htmlFor={`comment-${survey.id}`}>Anything else?</FieldLabel>
            <Textarea
              id={`comment-${survey.id}`}
              maxLength={1000}
              value={comment}
              onChange={(event) => setComment(event.target.value)}
            />
            <FieldDescription>
              HR reads this exactly as you write it. Leave out names and details that give you away.
            </FieldDescription>
          </Field>
          {problem && <FieldError>{problem}</FieldError>}
          <Button type="submit" className="self-start" disabled={saving}>
            {saving && <Spinner data-icon="inline-start" />}
            Send my answers
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

function describeRecommendScore(score: number) {
  if (score >= 30) return "Strong. Most people would recommend working here.";
  if (score >= 0) return "Fair. Slightly more people would recommend you than not.";
  return "Low. More people would warn others off than recommend you.";
}

function Results({ survey }: Readonly<{ survey: Survey }>) {
  const { surveys, data } = useHr();
  const answeredByMe = data.survey_participation.some((row) => row.survey_id === survey.id);
  const [results, setResults] = useState<SurveyResults | null>(null);
  const [failed, setFailed] = useState(false);

  // biome-ignore lint/correctness/useExhaustiveDependencies: load again when the survey changes or this person answers
  useEffect(() => {
    let ignore = false;
    void surveys.results(survey.id).then((loaded) => {
      if (ignore) return;
      setResults(loaded);
      setFailed(loaded === null);
    });
    return () => {
      ignore = true;
    };
  }, [survey.id, survey.status, answeredByMe]);

  if (failed) return <p className="text-sm">The results could not be loaded.</p>;
  if (!results) return <Spinner />;
  if (!results.averages || results.enps === null) {
    return (
      <p className="text-sm">
        {results.answered} answered so far.{" "}
        {survey.status === "open"
          ? "Results appear when you close the survey."
          : `Results stay hidden with fewer than ${MINIMUM_ANSWERS} answers, so nobody can be identified.`}
      </p>
    );
  }

  const averages = results.averages;
  const rated = survey.questions.map((question, index) => ({ question, average: Number(averages[index]) }));
  const lowest = [...rated].sort((a, b) => a.average - b.average)[0];
  const themes = findThemes(results.comments ?? []);

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-lg border p-3">
          <p className="text-muted-foreground text-sm">Recommend score (eNPS)</p>
          <p className="text-2xl font-semibold tabular-nums">{results.enps}</p>
          <p className="text-muted-foreground text-xs">{describeRecommendScore(results.enps)}</p>
        </div>
        <div className="rounded-lg border p-3">
          <p className="text-muted-foreground text-sm">Answered</p>
          <p className="text-2xl font-semibold tabular-nums">{results.answered}</p>
        </div>
        <div className="rounded-lg border p-3">
          <p className="text-muted-foreground text-sm">Start here</p>
          <p className="font-medium">{lowest.question}</p>
          <p className="text-muted-foreground text-xs">Lowest score, {lowest.average} out of 10</p>
        </div>
      </div>
      <ul className="flex flex-col gap-3">
        {rated.map(({ question, average }, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: questions are fixed once a survey opens
          <li key={index} className="flex flex-col gap-1">
            <div className="flex justify-between gap-4 text-sm">
              <span>{question}</span>
              <span className="font-medium tabular-nums">{average}</span>
            </div>
            <Progress value={average * 10} aria-label={question} />
          </li>
        ))}
      </ul>
      {themes.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="font-medium">What people mention most</h3>
          <ul className="flex flex-col gap-2">
            {themes.map(({ theme, count, idea }) => (
              <li key={theme} className="bg-muted rounded-lg p-3 text-sm">
                <span className="font-medium">
                  {theme} · {count} {count === 1 ? "comment" : "comments"}
                </span>
                <br />
                {idea}
              </li>
            ))}
          </ul>
        </div>
      )}
      {results.comments && results.comments.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="font-medium">Comments</h3>
          <ul className="flex flex-col gap-2">
            {results.comments.map((comment, index) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: two people can write the same comment
              <li key={index} className="border-l-2 pl-3 text-sm break-words">
                {comment}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function SurveysView() {
  const { data, can, insert, update, remove, surveys } = useHr();
  const today = todayKey();
  const answered = new Set(data.survey_participation.map((row) => row.survey_id));
  const isRunning = (survey: Survey) => survey.status === "open" && survey.closes_on >= today;
  const toAnswer = data.surveys.filter((survey) => isRunning(survey) && !answered.has(survey.id));
  const sorted = [...data.surveys].sort((a, b) => b.closes_on.localeCompare(a.closes_on));

  const toSurvey = (values: Record<string, string>) => ({
    title: values.title,
    closes_on: values.closes_on,
    questions: values.questions
      .split("\n")
      .map((question) => question.trim())
      .filter(Boolean),
  });
  const checkSurvey = (values: Record<string, string>) => {
    const { questions, title } = toSurvey(values);
    if (title.length < 2 || title.length > 160) return "Give the survey a short name.";
    if (values.closes_on < today) return "Choose a closing date in the future.";
    if (questions.length < 1 || questions.length > 20) return "Write between 1 and 20 questions.";
    if (questions.some((question) => question.length > 300)) return "Keep each question under 300 characters.";
    if (questions[0] !== RECOMMEND_QUESTION) return `Keep this as the first question: ${RECOMMEND_QUESTION}`;
    return null;
  };
  const fields = [
    { name: "title", label: "Survey name", required: true, wide: true },
    { name: "closes_on", label: "Closes on", type: "date" as const, required: true, min: today },
    {
      name: "questions",
      label: "Questions",
      type: "textarea" as const,
      required: true,
      help: "One on each line. People score each one from 0 to 10.",
    },
  ];

  return (
    <>
      <PageHeader section="People" title="Staff surveys" description="Find out how people really feel, without names.">
        {can.manageHr &&
          SURVEY_TEMPLATES.map((template) => (
            <RecordDialog
              key={template.id}
              label={template.label}
              title={`New survey: ${template.label.toLowerCase()}`}
              description={template.description}
              fields={fields}
              initial={{ title: "", closes_on: addDays(today, 14), questions: template.questions.join("\n") }}
              validate={checkSurvey}
              buttonProps={{ variant: template.id === "pulse" ? "default" : "outline" }}
              onSubmit={async (values) =>
                Boolean(await insert("surveys", [{ ...toSurvey(values), status: "draft" }], "Survey saved as a draft"))
              }
            />
          ))}
      </PageHeader>
      <Alert>
        <ShieldCheck />
        <AlertTitle>Answers are private</AlertTitle>
        <AlertDescription>
          Nobody can see who said what. Results only appear after a survey closes, and only with {MINIMUM_ANSWERS} or
          more answers.
        </AlertDescription>
      </Alert>

      {toAnswer.map((survey) => (
        <AnswerForm key={survey.id} survey={survey} />
      ))}

      {!can.manageHr && toAnswer.length === 0 && (
        <EmptyState title="Nothing to answer" description="New surveys show here." />
      )}
      {can.manageHr && sorted.length === 0 && (
        <EmptyState title="No surveys yet" description="Start with Quick check. It takes people one minute." />
      )}
      {can.manageHr &&
        sorted.map((survey) => (
          <Card key={survey.id}>
            <CardHeader>
              <CardTitle>{survey.title}</CardTitle>
              <CardDescription>
                <StatusBadge
                  status={survey.status === "open" ? "active" : survey.status}
                  label={{ draft: "Draft", open: "Open", closed: "Closed" }[survey.status]}
                />{" "}
                {survey.questions.length} questions, closes on {formatDate(survey.closes_on)}
              </CardDescription>
              <CardAction className="flex flex-wrap justify-end gap-2">
                {survey.status === "draft" && (
                  <>
                    <RecordDialog
                      label="Edit"
                      title="Edit survey"
                      fields={fields}
                      initial={{
                        title: survey.title,
                        closes_on: survey.closes_on,
                        questions: survey.questions.join("\n"),
                      }}
                      validate={checkSurvey}
                      buttonProps={{ size: "sm", variant: "outline" }}
                      onSubmit={async (values) =>
                        Boolean(await update("surveys", survey.id, toSurvey(values), "Saved"))
                      }
                    />
                    <ConfirmButton
                      label="Open to everyone"
                      title="Open this survey?"
                      description="Everyone who can log in can answer it. The questions can no longer be changed."
                      confirmLabel="Open survey"
                      buttonProps={{ variant: "default" }}
                      onConfirm={() => surveys.setStatus(survey.id, "open")}
                    />
                  </>
                )}
                {survey.status === "open" && (
                  <ConfirmButton
                    label="Close now"
                    title="Close this survey?"
                    description="Nobody else can answer, and it cannot be opened again."
                    confirmLabel="Close survey"
                    buttonProps={{ variant: "outline" }}
                    onConfirm={() => surveys.setStatus(survey.id, "closed")}
                  />
                )}
                {survey.status !== "open" && (
                  <ConfirmButton
                    label="Delete"
                    title={`Delete ${survey.title}?`}
                    description="Its answers are deleted too. This cannot be undone."
                    confirmLabel="Delete survey"
                    onConfirm={() => remove("surveys", survey.id, "Survey deleted")}
                  />
                )}
              </CardAction>
            </CardHeader>
            {survey.status !== "draft" && (
              <CardContent>
                <Results survey={survey} />
              </CardContent>
            )}
          </Card>
        ))}
    </>
  );
}
