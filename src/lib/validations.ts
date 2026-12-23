import { z } from "zod";
import { Condition, Activity } from "@prisma/client";

const isHttpUrl = (value: string) => {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
};

// Forms send empty text and empty number fields. Both mean "no value" and become
// null, while undefined stays undefined so partial updates leave the field alone.
const text = z
  .string()
  .nullish()
  .transform((value) => (value === undefined ? undefined : value?.trim() || null));

const amount = z
  .union([z.number().int().nonnegative(), z.nan()])
  .nullish()
  .transform((value) => (value === undefined ? undefined : value || null));

export const tourSchema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  description: text,
  sourceUrl: text.refine((value) => !value || isHttpUrl(value), {
    message: "Use a full link that starts with https://",
  }),
  location: text,
  conditions: z
    .array(z.nativeEnum(Condition))
    .min(1, "At least one condition is required"),
  activity: z.nativeEnum(Activity),
  elevation: amount,
  distance: amount,
  duration: amount,
  difficulty: text,
  grade: text,
  imageUrl: text.refine(
    (value) => !value || isHttpUrl(value) || value.startsWith("/uploads/"),
    { message: "Use a valid URL or upload an image." }
  ),
  notes: text,
  irrelevant: z.boolean().optional(),
  plannedDate: text.refine((value) => !value || !isNaN(Date.parse(value)), {
    message: "Use a valid date or leave it empty.",
  }),
});

export type TourFormInput = z.input<typeof tourSchema>;
export type TourFormData = z.output<typeof tourSchema>;

export const ascentSchema = z.object({
  date: z.string().datetime(),
  startTime: z.string().datetime().nullish(),
  endTime: z.string().datetime().nullish(),
  partners: z.array(z.string().trim().min(1)).optional(),
  conditions: z.string().nullish(),
  weather: z.string().nullish(),
  notes: z.string().nullish(),
  elevationGain: z.number().nonnegative().nullish(), // meters
  distance: z.number().nonnegative().nullish(), // kilometers
});

export const loginSchema = z.object({
  username: z.string().min(3, "Username must be at least 3 characters"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export type LoginFormData = z.infer<typeof loginSchema>;

export const registerSchema = z
  .object({
    username: z.string().min(3, "Username must be at least 3 characters"),
    password: z.string().min(6, "Password must be at least 6 characters"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords don't match",
    path: ["confirmPassword"],
  });

export type RegisterFormData = z.infer<typeof registerSchema>;
