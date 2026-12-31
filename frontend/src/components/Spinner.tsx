import { Loader2 } from "lucide-react";
import { clsx } from "clsx";

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={clsx("size-6 animate-spin text-current", className)} aria-label="Loading" />;
}
