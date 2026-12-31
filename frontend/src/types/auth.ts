export interface User {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  is_staff: boolean;
  is_superuser?: boolean;
  role?: string;
  department_name?: string;
  is_it_staff?: boolean;
}


export type AuthStatus ="idle" | "authenticating" | "authenticated" | "unauthenticated";