"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { apiRequest } from "@/lib/api/client";
import { OrganizerApiSchema } from "@/lib/api/organizer";
import { getMe } from "@/lib/auth/currentUser";
import { getAccessToken } from "@/lib/auth/session";
import { LEGAL_ENTITY_TYPES } from "@/types/organizer";

export type ApplicationState = { error?: string; errors?: Record<string, string> } | undefined;

/** The backend accepts PDF, JPEG or PNG up to 5 MiB (checked again there by content). */
const MAX_BYTES = 5 * 1024 * 1024;
const FILE_TYPES = ["application/pdf", "image/jpeg", "image/png"];

const FileField = z
  .instanceof(File)
  .refine((file) => file.size > 0, "Choose a file.")
  .refine((file) => file.size <= MAX_BYTES, "Use a file up to 5 MB.")
  .refine((file) => FILE_TYPES.includes(file.type), "Use a JPG, PNG or PDF file.");

const ApplicationSchema = z.object({
  legal_entity_type: z.enum(LEGAL_ENTITY_TYPES),
  company_name: z.string().trim().min(2, "Enter the organizer name.").max(150),
  ktp: FileField,
  nib: FileField.nullable(),
});

const fail = (result: { status: number; message: string }, fallback: string) =>
  result.status === 0 || result.status === 429 || result.status >= 500 ? result.message : fallback;

async function upload(token: string, organizerId: string, type: "ktp" | "nib", file: File) {
  const form = new FormData();
  form.set("document_type", type);
  form.set("file", file, file.name);
  return apiRequest(`/organizers/${organizerId}/documents`, { method: "POST", token, form, schema: z.unknown() });
}

/**
 * Creates the organizer (or updates a rejected one), then uploads its private
 * documents. Uploading a document resubmits a rejected application.
 */
export async function submitApplicationAction(_state: ApplicationState, formData: FormData): Promise<ApplicationState> {
  const nib = formData.get("nib");
  const parsed = ApplicationSchema.safeParse({
    legal_entity_type: formData.get("legal_entity_type"),
    company_name: formData.get("company_name"),
    ktp: formData.get("ktp"),
    nib: nib instanceof File && nib.size > 0 ? nib : null,
  });
  if (!parsed.success) {
    return { errors: Object.fromEntries(parsed.error.issues.toReversed().map((issue) => [String(issue.path[0]), issue.message])) };
  }

  const [me, token] = await Promise.all([getMe(), getAccessToken()]);
  if (!me || !token) return { error: "Your session ended. Sign in again." };
  // Pending stays open too: an earlier try may have created the organizer but failed to upload the KTP.
  const status = me.organizer?.verification_status;
  if (status === "in_review" || status === "approved") redirect("/organizer");

  const { company_name, legal_entity_type, ktp } = parsed.data;
  let organizerId = me.organizer?.id;
  if (!organizerId) {
    const created = await apiRequest("/organizers", {
      method: "POST",
      token,
      body: { company_name, legal_entity_type },
      schema: OrganizerApiSchema,
    });
    if (!created.ok) return { error: fail(created, "We couldn't create your organizer. Try again.") };
    organizerId = created.data.id;
  } else {
    const updated = await apiRequest(`/organizers/${organizerId}`, {
      method: "PUT",
      token,
      body: { company_name, legal_entity_type },
      schema: z.unknown(),
    });
    if (!updated.ok) return { error: fail(updated, "We couldn't update your organizer. Try again.") };
  }

  const idCard = await upload(token, organizerId, "ktp", ktp);
  if (!idCard.ok) {
    return { errors: { ktp: fail(idCard, "We couldn't upload the ID card. Check the file and try again.") } };
  }
  if (parsed.data.nib && legal_entity_type === "company") {
    const license = await upload(token, organizerId, "nib", parsed.data.nib);
    if (!license.ok) {
      return { errors: { nib: fail(license, "We couldn't upload this document. Check the file and try again.") } };
    }
  }

  revalidatePath("/", "layout");
  redirect("/organizer");
}
