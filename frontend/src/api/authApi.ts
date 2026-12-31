import type { LoginFormValues } from "../schemas/auth.schema";
import { axiosClient } from "./axiosClient";

export type LoginResponse = {
    access: string;
    refresh: string;
    message?: string;
}


export async function login(data: LoginFormValues): Promise<LoginResponse> {
    const { data: body } = await axiosClient.post<LoginResponse>('/login/', {
        username: data.username,
        password: data.password,
    })

    return body
}

import { getRefreshToken } from "../utils/tokenStorage";

export async function logout() {
    try {
        const refresh = getRefreshToken();
        await axiosClient.post('/logout/', refresh ? { refresh } : {}, { withCredentials: true });
    } catch {
        // Proceed with client-side cleanup even if token is already expired/blacklisted
    }
}