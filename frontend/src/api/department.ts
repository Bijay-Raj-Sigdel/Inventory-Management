import { axiosClient } from "./axiosClient";

export type DepartmentStatus = "ACTIVE" | "INACTIVE";

export interface Department {
  id: number;
  name: string;
  ipAddress?: string | null;
  status?: DepartmentStatus;
  createdAt?: string;
  updatedAt?: string;
}

export interface DepartmentPayload {
  name: string;
  ipAddress?: string | null;
  status?: DepartmentStatus;
}

export const departmentService = {
  list: async (params?: Record<string, any>): Promise<Department[]> => {
    const { data } = await axiosClient.get<any[]>('/departments/', { params });
    return (Array.isArray(data) ? data : []).filter((item) => !item.is_deleted && !item.isDeleted);
  },
  create: async (payload: DepartmentPayload): Promise<Department> => {
    const { data } = await axiosClient.post<Department>('/departments/', payload);
    return data;
  },
  update: async (id: number | string, payload: Partial<DepartmentPayload>): Promise<Department> => {
    const { data } = await axiosClient.patch<Department>(`/departments/${id}/`, payload);
    return data;
  },
  remove: async (id: number | string): Promise<void> => {
    await axiosClient.delete(`/departments/${id}/`);
  },
};