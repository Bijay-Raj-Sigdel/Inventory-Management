/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, type ReactNode } from "react";
import type { AuthStatus, User } from "../types/auth";
import { authApi } from "../api";

import { clearRefreshToken, getRefreshToken, setAccessToken, setRefreshToken, getStoredUser, setStoredUser, clearStoredUser } from "../utils/tokenStorage";
import { regusterAuthFailureHandler } from "../api";


interface AuthState {
  user: User | null;
  status: AuthStatus;
  error: string | null;
}

type AuthAction =
  | { type: "PENDING" }
  | { type: "SUCCEEDED"; user: User }
  | { type: "FAILED"; error: string }
  | { type: "LOGGED_OUT" };


const initialState: AuthState = {
  user: getStoredUser(),
  status: "idle",
  error: null
};

function authReducer(state: AuthState, action: AuthAction): AuthState {
  switch (action.type) {
    case "PENDING":
      return { ...state, status: "authenticating", error: null };
    case "SUCCEEDED":
      return { ...state, status: "authenticated", user: action.user };
    case "FAILED":
      return { ...state, status: "unauthenticated", error: action.error };
    case "LOGGED_OUT":
      return { ...state, status: "unauthenticated", user: null };
    default:
      return state;
  }
}

interface AuthContextValue extends AuthState {
  login: (payload: LoginPayload) => Promise<boolean>;
  logout: () => Promise<void>;
  bootstrapAuth: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

type LoginPayload = {
  username: string;
  password: string;
  remember_me: boolean;
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(authReducer, initialState);
  const login = useCallback(async (payload: LoginPayload) => {
    dispatch({ type: "PENDING" });
    try {
      const res = await authApi.login(payload);
      setAccessToken(res.access);
      setRefreshToken(res.refresh);

      const rawUser = (res as any).user;
      const isSuperUser = rawUser
        ? Boolean(rawUser.is_superuser)
        : ['admin', 'binayak', 'bin'].includes(payload.username.toLowerCase());
      const role = rawUser?.role || (isSuperUser ? 'Super Admin' : 'IT Support');

      const userObj: User = rawUser
        ? {
            ...rawUser,
            is_superuser: isSuperUser,
            role: role,
          }
        : {
            id: 1,
            username: payload.username,
            email: `${payload.username}@nrb.gov.np`,
            first_name: ['bin', 'admin', 'binayak'].includes(payload.username.toLowerCase()) ? 'Binayak' : payload.username.charAt(0).toUpperCase() + payload.username.slice(1),
            last_name: ['bin', 'admin', 'binayak'].includes(payload.username.toLowerCase()) ? 'Prajapati' : '',
            is_staff: true,
            is_superuser: isSuperUser,
            role: role,
          };

      setStoredUser(userObj);
      dispatch({ type: "SUCCEEDED", user: userObj });
      return true;
    }
    catch (err: any) {
      const errMsg = err.response?.data?.detail || "Invalid username or password";
      dispatch({ type: "FAILED", error: errMsg });
      return false;
    }
  }, []);

  const logout = useCallback(async () => {
    setAccessToken(null);
    clearRefreshToken();
    clearStoredUser();
    dispatch({ type: "LOGGED_OUT" });
  }, []);

  const bootstrapAuth = useCallback(async () => {
    const refreshToken = getRefreshToken();
    dispatch({ type: "PENDING" });

    if (!refreshToken) {
      dispatch({ type: "LOGGED_OUT" });
      return;
    }

    const storedUser = getStoredUser();
    if (storedUser) {
      if (!storedUser.role) {
        storedUser.role = storedUser.is_superuser ? 'Super Admin' : 'IT Support';
      }
      dispatch({ type: "SUCCEEDED", user: storedUser });
    } else {
      dispatch({ type: "LOGGED_OUT" });
    }
  }, [])

  useEffect(() => {
    regusterAuthFailureHandler(() => dispatch({ type: "LOGGED_OUT" }))
  }, []);

  const value = useMemo(
    () => ({ ...state, login, logout, bootstrapAuth }),
    [state, login, logout, bootstrapAuth],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}