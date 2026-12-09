import { z } from "zod";

// models.PromoCode (GET /promo-codes) and the organizer's promo form.

export const DISCOUNT_TYPES = ["percentage", "fixed_amount"] as const;
export type DiscountType = (typeof DISCOUNT_TYPES)[number];

/** Computed by the backend from the dates, usage and the active switch. */
export const PROMO_STATUSES = ["active", "scheduled", "expired", "used_up", "inactive"] as const;
export type PromoStatus = (typeof PROMO_STATUSES)[number];

const IsoDateTime = z.iso.datetime({ offset: true });

export const PromoSchema = z.object({
  id: z.uuid(),
  code: z.string(),
  discount_type: z.enum(DISCOUNT_TYPES),
  /** Percent (1–100) or an amount in IDR. */
  discount_value: z.number().nonnegative(),
  /** Cap, in IDR, for a percentage discount. Left out of the JSON when there is none. */
  max_discount_amount: z.number().nullish().transform((value) => value ?? null),
  /** null: valid for every event of the organizer. */
  event_id: z.uuid().nullish().transform((value) => value ?? null),
  /** null: no total limit. */
  usage_limit: z.int().nullish().transform((value) => value ?? null),
  per_user_limit: z.int().positive(),
  usage_count: z.int().nonnegative(),
  valid_from: IsoDateTime,
  valid_until: IsoDateTime,
  is_active: z.boolean(),
  status: z.enum(PROMO_STATUSES),
});
export type Promo = z.infer<typeof PromoSchema>;

export const PROMO_CODE_PATTERN = /^[A-Z0-9]{4,16}$/;

export const PromoFormSchema = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(PROMO_CODE_PATTERN, "Use 4 to 16 letters or numbers, no spaces."),
    discount_type: z.enum(DISCOUNT_TYPES),
    discount_value: z.coerce.number<string>().positive("Enter a discount above 0."),
    /** Optional cap for a percentage discount; "" for none. */
    max_discount_amount: z.string().trim().regex(/^(\d+(\.\d{1,2})?)?$/, "Enter an amount like 50000."),
    /** "all" or an event id. */
    event_id: z.string().min(1),
    usage_limit: z.coerce.number<string>().int("Use a whole number.").positive("Enter how many times it can be used."),
    per_user_limit: z.coerce.number<string>().int("Use a whole number.").positive("At least 1 per account."),
    starts_on: z.string().min(1, "Pick when the code starts."),
    ends_on: z.string().min(1, "Pick when the code ends."),
  })
  .refine((promo) => promo.discount_type !== "percentage" || promo.discount_value <= 100, {
    path: ["discount_value"],
    message: "A percentage discount can be at most 100%.",
  })
  .refine((promo) => promo.per_user_limit <= promo.usage_limit, {
    path: ["per_user_limit"],
    message: "Cannot be more than the total limit.",
  })
  .refine((promo) => promo.ends_on >= promo.starts_on, { path: ["ends_on"], message: "End on or after the start date." });

export type PromoForm = z.input<typeof PromoFormSchema>;
