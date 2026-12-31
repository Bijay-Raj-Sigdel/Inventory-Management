import z from "zod";

export const printerSchema = z
  .object({
    departmentId: z
      .union([z.number(), z.string()])
      .refine((val) => val !== "" && val !== 0 && val !== undefined, "Department is required"),
    imsCode: z
      .string()
      .trim()
      .min(1, "IMS Code is required"),
    device: z
      .string()
      .trim()
      .min(1, "Device is required"),
    brandId: z
      .union([z.number(), z.string()])
      .refine((val) => val !== "" && val !== 0 && val !== undefined, "Brand is required"),
    model: z
      .string()
      .trim()
      .min(1, "Model is required"),
    serialNumber: z
      .string()
      .trim()
      .min(1, "Serial Number is required"),
    type: z
      .string()
      .trim()
      .min(1, "Printer type is required"),
    purchaseDate: z
      .string()
      .trim()
      .min(1, "Purchase date is required"),
    warrantyEndDate: z
      .string()
      .trim()
      .optional()
      .or(z.literal("")),
    status: z
      .string()
      .trim()
      .min(1, "Device status is required"),
    vendorName: z.string().optional(),
    fiscalYear: z.string().optional(),
    ipAddress: z.string().optional(),
    hostName: z.string().optional(),
    domain: z.string().optional(),
    printerFunction: z.string().optional(),
    vendorEmail: z.string().optional(),
  })
  .refine(
    (data) => {
      if (data.purchaseDate && data.warrantyEndDate) {
        return new Date(data.warrantyEndDate) >= new Date(data.purchaseDate);
      }
      return true;
    },
    {
      message: "Warranty end date cannot be earlier than purchase date",
      path: ["warrantyEndDate"],
    }
  );

export type PrinterFormValues = z.infer<typeof printerSchema>;
