"use client";

import { type SubmitEvent, useId, useState, useTransition } from "react";
import { Button } from "@/components/animate-ui/components/buttons/button";
import { Textarea } from "@/components/ui/textarea";
import { QUESTION_MAX, QuestionFormSchema } from "@/types/community";

interface QuestionComposerProps {
  label: string;
  placeholder: string;
  submitLabel: string;
  /** Returns an error message, or undefined when posted. */
  onSubmit: (body: string) => Promise<string | undefined>;
  onCancel?: () => void;
}

export function QuestionComposer({ label, placeholder, submitLabel, onSubmit, onCancel }: QuestionComposerProps) {
  const id = useId();
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startPosting] = useTransition();

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = QuestionFormSchema.safeParse({ body });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check your message.");
      return;
    }
    setError(null);
    startPosting(async () => {
      const problem = await onSubmit(parsed.data.body);
      if (problem) {
        setError(problem);
        return;
      }
      setBody("");
    });
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <Textarea
        id={id}
        value={body}
        onChange={(event) => setBody(event.target.value)}
        placeholder={placeholder}
        maxLength={QUESTION_MAX}
        rows={3}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className="resize-none bg-bg-base"
      />
      {error && (
        <p id={`${id}-error`} role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" hoverScale={1.02} disabled={pending} className="h-10 rounded-full px-5 font-semibold">
          {pending ? "Posting…" : submitLabel}
        </Button>
        {onCancel && (
          <Button type="button" variant="ghost" hoverScale={1} onClick={onCancel} className="h-10 rounded-full px-4">
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
