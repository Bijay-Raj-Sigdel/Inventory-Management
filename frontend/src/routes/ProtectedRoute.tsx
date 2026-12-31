import { Link, Navigate, Outlet, useLocation } from "react-router-dom";
import { ShieldAlert } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { PATHS } from "../routes/paths";
import { isItDepartmentStaff } from "../utils/accessControl";

import { Spinner } from "../components/Spinner";

interface ProtectedRouteProps {
  requireItStaff?: boolean;
}

export default function ProtectedRoute({ requireItStaff = false }: ProtectedRouteProps) {
  const { status, user } = useAuth();
  const location = useLocation();

  if (status === "idle" || status === "authenticating") {
    return (
      <div className="flex min-h-screen items-center justify-center text-[#7C3AED]">
        <Spinner className="size-8" />
      </div>
    );
  }

  if (status == "unauthenticated") {
    return <Navigate to={PATHS.LOGIN} state={{ from: location }} replace />;
  }

  if (requireItStaff && !isItDepartmentStaff(user)) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center p-6">
        <div className="max-w-md rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-300">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="text-lg font-bold text-gray-900 dark:text-white">
            IT Department Access Only
          </h1>
          <p className="mt-2 text-sm text-gray-500 dark:text-zinc-400">
            Software, systems inventory, infrastructure, backup, and DR pages are restricted to IT department staff.
          </p>
          <Link
            to={PATHS.DASHBOARD}
            className="mt-5 inline-flex items-center justify-center rounded-xl bg-[#7C3AED] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#6D28D9]"
          >
            Back to Overview
          </Link>
        </div>
      </div>
    );
  }

  return <Outlet />;
}