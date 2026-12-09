"use client";

import { MessageCircleReply, Trash2 } from "lucide-react";
import { useState } from "react";
import { formatDateTime } from "@/lib/format";
import type { EventAnswer, EventQuestion } from "@/types/community";
import { QuestionComposer } from "./questionComposer";
import { ReportDialog } from "./reportDialog";

interface PostProps {
  post: EventAnswer;
  signedIn: boolean;
  timeZone: string;
  onDelete: (id: string) => void;
  deleting: boolean;
}

function Post({ post, signedIn, timeZone, onDelete, deleting }: PostProps) {
  return (
    <div className="space-y-1.5">
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
        <span className="font-semibold">{post.author_name}</span>
        {post.by_organizer && <span className="rounded-full bg-accent-lime px-2 py-0.5 text-xs font-semibold text-bg-base">Organizer</span>}
        <span className="text-xs text-text-primary/60">{formatDateTime(post.created_at, timeZone)}</span>
      </p>
      {/* Plain text: user content is never rendered as HTML. */}
      <p className="text-sm leading-relaxed whitespace-pre-line text-text-primary/90">{post.body}</p>
      <div className="flex gap-4">
        {post.is_mine ? (
          <button
            type="button"
            disabled={deleting}
            onClick={() => onDelete(post.id)}
            className="inline-flex items-center gap-1 text-xs text-text-primary/60 transition-colors hover:text-danger focus-visible:text-danger focus-visible:outline-none disabled:opacity-50"
          >
            <Trash2 className="size-3.5" aria-hidden="true" />
            Delete
          </button>
        ) : (
          signedIn && <ReportDialog target="question" targetId={post.id} compact />
        )}
      </div>
    </div>
  );
}

interface QuestionItemProps {
  question: EventQuestion;
  signedIn: boolean;
  timeZone: string;
  onAnswer: (questionId: string, body: string) => Promise<string | undefined>;
  onDelete: (id: string) => void;
  deleting: boolean;
}

export function QuestionItem({ question, signedIn, timeZone, onAnswer, onDelete, deleting }: QuestionItemProps) {
  const [replying, setReplying] = useState(false);

  return (
    <li className="space-y-4 rounded-2xl bg-bg-surface p-4">
      <Post post={question} signedIn={signedIn} timeZone={timeZone} onDelete={onDelete} deleting={deleting} />
      {question.answers.length > 0 && (
        <ul className="space-y-4 border-l border-text-primary/15 pl-4" aria-label="Answers">
          {question.answers.map((answer) => (
            <li key={answer.id}>
              <Post post={answer} signedIn={signedIn} timeZone={timeZone} onDelete={onDelete} deleting={deleting} />
            </li>
          ))}
        </ul>
      )}
      {signedIn &&
        (replying ? (
          <div className="pl-4">
            <QuestionComposer
              label={`Answer ${question.author_name}`}
              placeholder="Write an answer"
              submitLabel="Post answer"
              onSubmit={async (body) => {
                const problem = await onAnswer(question.id, body);
                if (!problem) setReplying(false);
                return problem;
              }}
              onCancel={() => setReplying(false)}
            />
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setReplying(true)}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent-lime hover:underline focus-visible:underline focus-visible:outline-none"
          >
            <MessageCircleReply className="size-4" aria-hidden="true" />
            Answer
          </button>
        ))}
    </li>
  );
}
