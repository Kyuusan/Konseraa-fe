import { z } from "zod";

// Q&A per event and content reports (PRD §3F, §3G). Shapes follow
// konsera-backend models.EventQuestion and models.ContentReport.

const IsoDateTime = z.iso.datetime({ offset: true });

export const QUESTION_MIN = 2;
export const QUESTION_MAX = 1000;

const QuestionBaseSchema = z.object({
  id: z.uuid(),
  body: z.string(),
  author_name: z.string(),
  author_avatar_url: z.string().nullable(),
  /** Written by the account that owns the event's organizer. */
  by_organizer: z.boolean(),
  /** Only true when the viewer is signed in and wrote it. */
  is_mine: z.boolean(),
  created_at: IsoDateTime,
});
export const EventQuestionSchema = QuestionBaseSchema.extend({
  answers: z
    .array(QuestionBaseSchema)
    .nullish()
    .transform((value) => value ?? []),
});
export type EventQuestion = z.infer<typeof EventQuestionSchema>;
export type EventAnswer = z.infer<typeof QuestionBaseSchema>;

export const QuestionFormSchema = z.object({
  body: z.string().trim().min(QUESTION_MIN, "Write at least 2 characters.").max(QUESTION_MAX, `Keep it under ${QUESTION_MAX} characters.`),
});
export type QuestionForm = z.infer<typeof QuestionFormSchema>;

export const REPORT_TARGETS = ["review", "question", "event", "booking"] as const;
export type ReportTarget = (typeof REPORT_TARGETS)[number];

export const REPORT_REASONS = ["spam", "inappropriate", "misleading", "ticket_problem", "other"] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export const REPORT_REASON_LABELS: Record<ReportReason, string> = {
  spam: "Spam or advertising",
  inappropriate: "Offensive or inappropriate",
  misleading: "Misleading or false information",
  ticket_problem: "Problem with my tickets or order",
  other: "Something else",
};

/** Which reasons make sense for each kind of report. */
export const REASONS_FOR: Record<ReportTarget, ReportReason[]> = {
  review: ["spam", "inappropriate", "misleading", "other"],
  question: ["spam", "inappropriate", "misleading", "other"],
  event: ["misleading", "inappropriate", "spam", "other"],
  booking: ["ticket_problem", "other"],
};

export const ReportFormSchema = z.object({
  target_type: z.enum(REPORT_TARGETS),
  target_id: z.uuid(),
  reason: z.enum(REPORT_REASONS),
  details: z.string().trim().max(QUESTION_MAX, `Keep it under ${QUESTION_MAX} characters.`).optional(),
});
export type ReportForm = z.infer<typeof ReportFormSchema>;

export const REPORT_STATUSES = ["open", "resolved", "dismissed"] as const;

export const ContentReportSchema = z.object({
  id: z.uuid(),
  target_type: z.enum(REPORT_TARGETS),
  target_id: z.uuid(),
  reason: z.enum(REPORT_REASONS),
  details: z.string().nullable(),
  status: z.enum(REPORT_STATUSES),
  resolution_note: z.string().nullable(),
  resolved_at: IsoDateTime.nullable(),
  created_at: IsoDateTime,
  reporter_name: z.string(),
  reporter_email: z.string(),
  target_text: z.string().nullable(),
  /** Reviews and Q&A posts only: whether it still shows on the event page. */
  target_visible: z.boolean().nullable(),
  event_title: z.string().nullable(),
  event_slug: z.string().nullable(),
  booking_code: z.string().nullable(),
});
export type ContentReport = z.infer<typeof ContentReportSchema>;

export const ReportDecisionSchema = z.object({
  status: z.enum(["resolved", "dismissed"]),
  note: z.string().trim().max(QUESTION_MAX).optional(),
  hide_content: z.boolean(),
});
export type ReportDecision = z.infer<typeof ReportDecisionSchema>;
