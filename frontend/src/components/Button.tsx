import { forwardRef, type ButtonHTMLAttributes } from "react";
import { clsx } from "clsx";

type ButtonVariant = "primary" | "secondary" | "outline" | "danger" | "neutral" | "blue";
type ButtonSize = "sm" | "md" | "lg";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
}

const variantStyles: Record<ButtonVariant, string> = {
  primary: "bg-[#7C3AED] dark:bg-white text-white dark:text-zinc-950 dark:font-semibold hover:bg-[#6D28D9] dark:hover:bg-zinc-200 focus-visible:ring-purple-500 dark:focus-visible:ring-zinc-400 border border-transparent",
  secondary: "bg-gray-100 dark:bg-zinc-800 text-gray-900 dark:text-zinc-100 hover:bg-gray-200 dark:hover:bg-zinc-700 focus-visible:ring-gray-400 border border-transparent",
  outline: "border border-gray-200 dark:border-[#27272a] text-gray-700 dark:text-zinc-200 bg-white dark:bg-[#18181b] hover:bg-gray-50 dark:hover:bg-[#27272a] focus-visible:ring-gray-400 shadow-2xs",
  danger: "bg-red-600 text-white hover:bg-red-700 focus-visible:ring-red-500 border border-transparent",
  neutral: "bg-gray-400 dark:bg-zinc-700 text-white hover:bg-gray-500 dark:hover:bg-zinc-600 border border-transparent",
  blue: "bg-blue-600 hover:bg-blue-700 dark:bg-white text-white dark:text-zinc-950 dark:font-semibold dark:hover:bg-zinc-200 focus-visible:ring-blue-500 dark:focus-visible:ring-zinc-400 border border-transparent shadow-xs",
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: "h-9.5 px-4 text-xs sm:text-sm rounded-xl",
  md: "h-11 px-5 text-sm rounded-xl font-semibold",
  lg: "h-12.5 px-6 text-base rounded-xl font-semibold",
};


export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "primary",
      size = "md",
      isLoading = false,
      disabled,
      children,
      ...props
    },
    ref
  ) => {
    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        className={clsx(
          "inline-flex items-center justify-center gap-2 font-medium transition-all duration-200 ease-out cursor-pointer active:scale-[0.98]",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2",
          "disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100",
          variantStyles[variant],
          sizeStyles[size],
          className
        )}
        {...props}
      >
        {isLoading && (
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
        )}
        {children}
      </button>
    );
  }
);

Button.displayName = "Button";