import z from "zod";

export const brandSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Brand name is required")
    .min(2, "Brand name must be at least 2 characters"),
  status: z.enum(["ACTIVE", "INACTIVE"]),
});

export type BrandFormValues = z.infer<typeof brandSchema>;
