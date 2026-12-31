import { forwardRef, type InputHTMLAttributes } from 'react'
import { Search } from 'lucide-react'
import clsx from 'clsx'

type SearchInputProps = InputHTMLAttributes<HTMLInputElement>

export const SearchInput = forwardRef<HTMLInputElement, SearchInputProps>(
  ({ className, id = 'search-input', ...props }, ref) => {
    return (
      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400 dark:text-zinc-500" />
        <input
          ref={ref}
          id={id}
          type="text"
          placeholder="Search"
          className={clsx(
            'w-64 rounded-xl border border-gray-200 dark:border-[#27272a] bg-white dark:bg-[#18181b] py-2.5 pl-10 pr-4 text-sm text-gray-900 dark:text-[#f4f4f5] placeholder-gray-400 dark:placeholder-zinc-500 outline-none transition-all duration-200 ease-out shadow-2xs hover:border-gray-300 dark:hover:border-zinc-600 focus:border-[#7C3AED] dark:focus:border-purple-400 focus:ring-2 focus:ring-purple-500/20',
            className
          )}
          {...props}
        />
      </div>
    )
  }
)

SearchInput.displayName = 'SearchInput'
