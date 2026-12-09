"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Button } from "@/components/animate-ui/components/buttons/button";
import type { EventQuestion } from "@/types/community";
import { EmptyState } from "../shared/emptyState";
import { askQuestionAction, deleteQuestionAction } from "./actions";
import { QuestionComposer } from "./questionComposer";
import { QuestionItem } from "./questionItem";

interface QuestionsPanelProps {
  slug: string;
  questions: EventQuestion[];
  signedIn: boolean;
  timeZone: string;
}

/** Q&A per event (PRD §3F, §13.2): fans ask, anyone signed in can answer; the organizer's answers are marked. */
export function QuestionsPanel({ slug, questions: initial, signedIn, timeZone }: QuestionsPanelProps) {
  const [questions, setQuestions] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [deleting, startDeleting] = useTransition();

  async function post(body: string, parentId?: string) {
    const answer = await askQuestionAction(slug, body, parentId);
    if (!answer.ok) return answer.error;
    setQuestions(answer.data);
    return undefined;
  }

  function remove(id: string) {
    setError(null);
    startDeleting(async () => {
      const answer = await deleteQuestionAction(slug, id);
      if (!answer.ok) {
        setError(answer.error);
        return;
      }
      setQuestions((list) =>
        list
          .filter((question) => question.id !== id)
          .map((question) => ({
            ...question,
            answers: question.answers.filter((item) => item.id !== id),
          })),
      );
    });
  }

  return (
    <div className="space-y-5">
      {signedIn ? (
        <div className="rounded-[20px] bg-bg-surface p-5">
          <p className="mb-3 font-semibold">Ask about this event</p>
          <QuestionComposer
            label="Your question"
            placeholder="Parking, entry rules, age limits… ask the organizer and other fans."
            submitLabel="Post question"
            onSubmit={(body) => post(body)}
          />
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] bg-bg-surface p-5">
          <p className="text-sm text-text-primary/80">Sign in to ask the organizer or answer other fans.</p>
          <Button asChild variant="outline" hoverScale={1.02} className="h-10 rounded-full px-5 font-semibold">
            <Link href={`/login?next=${encodeURIComponent(`/events/${slug}?tab=qa`)}`}>Sign in</Link>
          </Button>
        </div>
      )}
      {error && (
        <p role="alert" className="rounded-2xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger">
          {error}
        </p>
      )}
      {questions.length === 0 ? (
        <EmptyState title="No questions yet" description="Be the first to ask about this event." />
      ) : (
        <ul className="space-y-3">
          {questions.map((question) => (
            <QuestionItem
              key={question.id}
              question={question}
              signedIn={signedIn}
              timeZone={timeZone}
              onAnswer={(id, body) => post(body, id)}
              onDelete={remove}
              deleting={deleting}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
