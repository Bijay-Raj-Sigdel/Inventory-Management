import type { User } from "../types/auth";

const IT_DEPARTMENT_NAMES = new Set([
  "IT",
  "IT DEPARTMENT",
  "IT SUPPORT",
  "INFORMATION TECHNOLOGY",
  "ISD",
  "ITD",
]);

/**
 * Returns true if the authenticated user belongs to the IT department (or is Super Admin)
 * and is permitted to view/manage software, systems, monitoring, backup, and DR pages.
 */
export function isItDepartmentStaff(user: User | null | undefined): boolean {
  if (!user) return false;
  if (user.is_superuser || user.role === "Super Admin") return true;
  if (typeof user.is_it_staff === "boolean") return user.is_it_staff;
  if (user.department_name) {
    return IT_DEPARTMENT_NAMES.has(user.department_name.trim().toUpperCase());
  }
  return Boolean(user.is_staff);
}

/**
 * Extracts a readable error message from an Axios/DRF error response.
 */
export function extractApiError(err: unknown, fallback = "Operation failed."): string {
  const anyErr = err as {
    response?: { data?: Record<string, unknown> | string };
    message?: string;
  };
  const data = anyErr?.response?.data;
  if (typeof data === "string" && data.trim()) return data;
  if (data && typeof data === "object") {
    if (typeof data.detail === "string") return data.detail;
    if (typeof data.error === "string") return data.error;
    const fieldMsgs = Object.entries(data)
      .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(", ") : String(v)}`)
      .filter(Boolean);
    if (fieldMsgs.length > 0) return fieldMsgs.join(" | ");
  }
  return anyErr?.message || fallback;
}
