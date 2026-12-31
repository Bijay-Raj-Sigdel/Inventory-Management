import z from "zod";

export const modelSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Model name is required")
    .min(2, "Model name must be at least 2 characters"),
  brand: z
    .string()
    .trim()
    .min(1, "Brand is required"),
  status: z.enum(["ACTIVE", "INACTIVE"]),
});

export type ModelFormValues = z.infer<typeof modelSchema>;
