import { axiosClient } from './axiosClient'

export interface DepartmentOption {
  id: number
  name: string
}

export interface BrandOption {
  id: number
  name: string
}

export async function listDepartments(): Promise<DepartmentOption[]> {
  return axiosClient.get('/departments/').then((res) => {
    return res.data.filter((item: any) => !item.is_deleted && !item.isDeleted)
  })
}

export async function createDepartment(data: { name: string }): Promise<DepartmentOption> {
  return axiosClient.post('/departments/', data).then((res) => res.data)
}

export async function listBrands(): Promise<BrandOption[]> {
  return axiosClient.get('/brands/').then((res) => {
    return res.data.filter((item: any) => !item.is_deleted && !item.isDeleted)
  })
}

export async function createBrand(data: { name: string }): Promise<BrandOption> {
  return axiosClient.post('/brands/', data).then((res) => res.data)
}

export const dropdownApi = {
  listDepartments,
  createDepartment,
  listBrands,
  createBrand,
}

