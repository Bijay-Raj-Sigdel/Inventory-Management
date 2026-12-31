import z from "zod";

const ipv4Regex = /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;

export const departmentSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Department name is required")
    .min(2, "Department name must be at least 2 characters"),

  ipAddress: z
    .string()
    .trim()
    .refine(
      (val) => val === "" || ipv4Regex.test(val),
      "Invalid IPv4 address format (e.g. 192.168.1.1)"
    ),

  status: z.enum(["ACTIVE", "INACTIVE"]),
});

export type DepartmentFormValues = z.infer<typeof departmentSchema>;