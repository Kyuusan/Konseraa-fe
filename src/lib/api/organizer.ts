import "server-only";
import { z } from "zod";
import { requireToken } from "@/lib/auth/currentUser";
import {
  LEGAL_ENTITY_TYPES,
  ORGANIZER_VERIFICATION_STATUSES,
  type Organizer,
  OrganizerVerificationSchema,
} from "@/types/organizer";
import { apiRequest } from "./client";

const IsoDateTime = z.iso.datetime({ offset: true });

/** models.Organizer. */
export const OrganizerApiSchema = z.object({
  id: z.uuid(),
  user_id: z.uuid(),
  company_name: z.string(),
  legal_entity_type: z.string().nullish(),
  verification_status: z.enum(ORGANIZER_VERIFICATION_STATUSES),
  submitted_at: IsoDateTime,
  reviewed_at: IsoDateTime.nullable(),
  rejection_reason: z.string().nullable(),
  created_at: IsoDateTime,
});
export type OrganizerApi = z.infer<typeof OrganizerApiSchema>;

/** legal_entity_type is free text in the backend; the UI offers individual or company. */
export const toOrganizer = (organizer: OrganizerApi): Organizer => ({
  id: organizer.id,
  company_name: organizer.company_name,
  verification_status: organizer.verification_status,
  legal_entity_type: LEGAL_ENTITY_TYPES.find((type) => type === organizer.legal_entity_type) ?? "company",
});

/**
 * The organizer profile, its documents and review state for the onboarding pages.
 * Null when the account never applied.
 */
export async function getOrganizerApplication(organizerId: string) {
  const token = await requireToken();
  const [organizer, verifications] = await Promise.all([
    apiRequest(`/organizers/${encodeURIComponent(organizerId)}`, { token, schema: OrganizerApiSchema }),
    apiRequest(`/organizers/${encodeURIComponent(organizerId)}/verifications`, {
      token,
      schema: OrganizerVerificationSchema.array().nullable(),
    }),
  ]);
  if (!organizer.ok) return null;

  const documents = (verifications.ok ? (verifications.data ?? []) : []).toSorted(
    (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at),
  );
  // Latest upload per document type: older rows belong to earlier submissions.
  const latest = documents.filter(
    (document, index) => documents.findIndex((other) => other.document_type === document.document_type) === index,
  );

  return {
    organizer: toOrganizer(organizer.data),
    documents: latest,
    review: {
      submitted_at: organizer.data.submitted_at,
      reviewed_at: organizer.data.reviewed_at,
      rejection_reason: organizer.data.rejection_reason,
    },
  };
}
