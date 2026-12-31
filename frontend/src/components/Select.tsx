import { forwardRef, type SelectHTMLAttributes } from "react";
import clsx from "clsx";
import { ChevronDown } from "lucide-react";

export type SelectOptionItem = {
  value: string | number;
  label: string;
};

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  helperText?: string;
  options: SelectOptionItem[];
  placeholder?: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, error, helperText, options, placeholder, id, className, disabled, ...props }, ref) => {
    const selectID = id ?? props.name;

    return (
      <div className="w-full space-y-2">
        {label && (
          <label
            htmlFor={selectID}
            className="block text-sm font-semibold text-gray-700 dark:text-zinc-200"
          >
            {label}
          </label>
        )}

        <div className="relative">
          <select
            ref={ref}
            id={selectID}
            disabled={disabled}
            className={clsx(
              "w-full appearance-none rounded-xl border bg-white dark:bg-[#18181b] pl-4 pr-10 py-3 text-sm min-h-[44px] text-gray-900 dark:text-[#f4f4f5] outline-none transition-all duration-200 ease-out shadow-2xs cursor-pointer",
              error
                ? "border-red-500 focus:border-red-500 focus:ring-2 focus:ring-red-500/20"
                : "border-gray-200 dark:border-[#27272a] hover:border-gray-300 dark:hover:border-zinc-600 focus:border-[#7C3AED] dark:focus:border-purple-400 focus:ring-2 focus:ring-purple-500/20 dark:focus:ring-purple-400/20",
              disabled && "opacity-50 cursor-not-allowed bg-gray-50 dark:bg-[#0f0f11]",
              className
            )}
            aria-invalid={!!error}
            aria-describedby={error ? `${selectID}-error` : undefined}
            {...props}
          >
            {placeholder && <option value="">{placeholder}</option>}

            {options.map((option) => (
              <option
                key={option.value}
                value={option.value}
                className="bg-white dark:bg-[#18181b] text-gray-900 dark:text-[#f4f4f5] py-1"
              >
                {option.label}
              </option>
            ))}
          </select>

          <div className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 dark:text-zinc-500">
            <ChevronDown className="h-4 w-4" />
          </div>
        </div>

        {error && (
          <p id={`${selectID}-error`} className="text-xs font-medium text-red-500 dark:text-red-400">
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

Select.displayName = "Select";