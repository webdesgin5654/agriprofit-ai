import { z } from "zod";

export const BIHAR_DISTRICTS = [
  "Patna",
  "Gaya",
  "Bhagalpur",
  "Muzaffarpur",
  "Purnia",
  "Darbhanga",
  "Nalanda",
  "Rohtas",
  "Bhojpur",
  "Begusarai",
  "Katihar",
  "Samastipur",
  "Vaishali",
  "Saran",
  "East Champaran",
  "West Champaran",
  "Madhubani",
  "Siwan",
  "Munger",
  "Saharsa",
] as const;

export const updateProfileSchema = z.object({
  name: z
    .string({ error: "Full name is required." })
    .trim()
    .min(2, "Full name must be at least 2 characters.")
    .max(80, "Full name must be 80 characters or fewer."),
  phone: z
    .union([z.string(), z.null(), z.undefined()])
    .transform((val) => {
      if (val === undefined || val === null) return null;
      const trimmed = val.trim();
      return trimmed.length === 0 ? null : trimmed;
    })
    .refine(
      (val) =>
        val === null ||
        /^[0-9+\-\s()]{7,20}$/.test(val),
      {
        message: "Enter a valid phone number (7 to 20 digits).",
      },
    ),
  district: z
    .union([z.string(), z.null(), z.undefined()])
    .transform((val) => {
      if (val === undefined || val === null) return null;
      const trimmed = val.trim();
      return trimmed.length === 0 ? null : trimmed;
    })
    .refine((val) => val === null || val.length <= 80, {
      message: "District must be 80 characters or fewer.",
    }),
  state: z
    .string({ error: "State is required." })
    .trim()
    .min(2, "State must be at least 2 characters.")
    .max(60, "State must be 60 characters or fewer."),
  preferredLanguage: z.enum(["en", "hi"], {
    error: "Select a supported language.",
  }),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
