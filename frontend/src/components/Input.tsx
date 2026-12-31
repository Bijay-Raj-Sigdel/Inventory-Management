import { forwardRef, useId, type InputHTMLAttributes } from "react";
import clsx from "clsx";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  /** Known values offered as the user types; any other value can still be entered. */
  suggestions?: string[];
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, className, error, helperText, suggestions, id, readOnly, disabled, ...props }, ref) => {
    const inputId = id ?? props.name;
    const listId = useId();
    const hasSuggestions = !!suggestions?.length;

    return (
      <div className="w-full space-y-2">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-sm font-semibold text-gray-700 dark:text-zinc-200"
          >
            {label}
          </label>
        )}

        {hasSuggestions && (
          <datalist id={listId}>
            {suggestions.map((value) => (
              <option key={value} value={value} />
            ))}
          </datalist>
        )}

        <input
          ref={ref}
          id={inputId}
          readOnly={readOnly}
          disabled={disabled}
          className={clsx(
            "w-full rounded-xl border px-4 py-3 text-sm min-h-[44px] transition-all duration-200 ease-out outline-none",
            readOnly
              ? "border-gray-200 dark:border-[#27272a] bg-gray-50/80 dark:bg-[#0f0f11] text-gray-600 dark:text-zinc-400 cursor-default"
              : "bg-white dark:bg-[#18181b] text-gray-900 dark:text-[#f4f4f5] placeholder:text-gray-400 dark:placeholder:text-zinc-500 shadow-2xs",
            !readOnly && !disabled && (
              error
                ? "border-red-500 focus:border-red-500 focus:ring-2 focus:ring-red-500/20"
                : "border-gray-200 dark:border-[#27272a] hover:border-gray-300 dark:hover:border-zinc-600 focus:border-[#7C3AED] dark:focus:border-purple-400 focus:ring-2 focus:ring-purple-500/20 dark:focus:ring-purple-400/20"
            ),
            disabled && "opacity-50 cursor-not-allowed bg-gray-50 dark:bg-[#0f0f11]",
            className
          )}
          aria-invalid={!!error}
          aria-describedby={error ? `${inputId}-error` : undefined}
          {...(hasSuggestions && { list: listId, autoComplete: "off" })}
          {...props}
        />

        {error && (
          <p id={`${inputId}-error`} className="text-xs font-medium text-red-600 dark:text-red-400">
            {error}
          </p>
        )}

        {!error && helperText && (
          <p className="text-xs text-gray-500 dark:text-zinc-400">{helperText}</p>
        )}
      </div>
    );
  }
);

Input.displayName = "Input";
