import z from "zod";

export const computerSchema = z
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
      .min(1, "Device type is required"),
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
      .min(1, "Device Serial Number is required"),
    fiscalYear: z
      .string()
      .trim()
      .min(1, "Fiscal year is required"),
    purchaseDate: z
      .string()
      .trim()
      .min(1, "Purchase date is required"),
    warrantyEndDate: z
      .string()
      .trim()
      .optional()
      .or(z.literal("")),
    vendorName: z.string().optional(),
    processor: z
      .string()
      .trim()
      .min(1, "Processor is required"),
    ram: z
      .string()
      .trim()
      .min(1, "RAM capacity is required"),
    storageType: z
      .string()
      .trim()
      .min(1, "Storage type is required"),
    storageCapacity: z
      .string()
      .trim()
      .min(1, "Storage capacity is required"),
    os: z
      .string()
      .trim()
      .min(1, "Operating System is required"),
    status: z
      .string()
      .trim()
      .min(1, "Device status is required"),
    vendorEmail: z.string().optional(),
    installedApplications: z.string().optional(),
    antivirus: z.string().optional(),
    domain: z.string().optional(),
    securityHardening: z.string().optional(),
    lastHardeningDate: z.string().optional(),
    ipAddress: z.string().optional(),
    hostName: z.string().optional(),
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

export type ComputerFormValues = z.infer<typeof computerSchema>;
