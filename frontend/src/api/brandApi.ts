import { axiosClient } from "./axiosClient"

export type BrandStatus = "ACTIVE" | "INACTIVE";

export interface Brand {
  id: number;
  name: string;
  status: string;
}

export interface BrandPayload {
  name: string;
  status?: BrandStatus;
}

export const brandApi = {
  list: async (params?: Record<string, any>): Promise<Brand[]> => {
    const { data } = await axiosClient.get<any[]>('/brands/', { params })
    return (Array.isArray(data) ? data : []).filter((item) => !item.is_deleted && !item.isDeleted)
  },
  create: async (payload: BrandPayload): Promise<Brand> => {
    const { data } = await axiosClient.post<Brand>('/brands/', payload)
    return data
  },
  update: async (id: number | string, payload: Partial<BrandPayload>): Promise<Brand> => {
    const { data } = await axiosClient.patch<Brand>(`/brands/${id}/`, payload)
    return data
  },
  remove: async (id: number | string): Promise<void> => {
    await axiosClient.delete(`/brands/${id}/`)
  },
}