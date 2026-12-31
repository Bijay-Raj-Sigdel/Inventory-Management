import { axiosClient } from './axiosClient'

export type ApiRecord = Record<string, unknown> & { id: number | string }

export async function listRecords<T extends ApiRecord>(path: string): Promise<T[]> {
  const { data } = await axiosClient.get(path)
  if (Array.isArray(data)) return data as T[]
  if (Array.isArray(data?.results)) return data.results as T[]
  return []
}

export async function createRecord<T extends ApiRecord>(
  path: string,
  payload: Record<string, unknown>
): Promise<T> {
  const { data } = await axiosClient.post<T>(path, payload)
  return data
}

export async function updateRecord<T extends ApiRecord>(
  path: string,
  id: number | string,
  payload: Record<string, unknown>
): Promise<T> {
  const { data } = await axiosClient.patch<T>(`${path}${id}/`, payload)
  return data
}
