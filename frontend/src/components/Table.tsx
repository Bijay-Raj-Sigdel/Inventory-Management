import { type ReactNode } from "react";
import clsx from "clsx";
import { SearchX } from "lucide-react";

export interface Column<T> {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  className?: string;
}

export interface TableProps<T> {
  columns: Column<T>[];
  columnGroups?: { label: string; span: number }[];
  data: T[];
  isLoading: boolean;
  emptyTitle?: string;
  emptySubtitle?: string;
  className?: string;
  currentPage?: number;
  pageSize?: number;
  startIndex?: number;
}

export const Table = <T extends { id?: number | string; name?: string }>({
  columns,
  columnGroups,
  data,
  isLoading,
  emptyTitle = "No records found",
  emptySubtitle = "Try adjusting your search terms or filters",
  className,
  currentPage,
  pageSize,
  startIndex,
}: TableProps<T>) => {
  const calculatedStartIndex = startIndex ?? (currentPage && pageSize ? (currentPage - 1) * pageSize : 0);

  return (
    <table className={clsx("w-full text-left text-sm", className)}>
      <thead>
        {columnGroups && (
          <tr className="border-b border-gray-100 bg-gray-50/80 dark:border-[#27272a] dark:bg-zinc-900">
            <th className="sticky left-0 z-10 bg-gray-50 px-4 py-2 dark:bg-zinc-900" />
            {columnGroups.map((group) => (
              <th key={group.label} colSpan={group.span} className="px-4 py-2 text-left text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-zinc-400">
                {group.label}
              </th>
            ))}
          </tr>
        )}
        <tr className="border-b border-gray-100 dark:border-[#27272a]">
          <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-gray-400 dark:text-zinc-500">
            S.N.
          </th>

          {columns.map((column) => (
            <th
              key={column.key}
              className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-gray-400 dark:text-zinc-500"
            >
              {column.header}
            </th>
          ))}
        </tr>
      </thead>

      <tbody>
        {isLoading && (
          <tr>
            <td colSpan={columns.length + 1} className="py-12 text-center text-sm text-gray-400 dark:text-zinc-500">
              <div className="flex flex-col items-center justify-center gap-2">
                <div className="h-5 w-5 animate-spin rounded-full border-2 border-purple-600 border-t-transparent dark:border-white dark:border-t-transparent" />
                <span>Loading records…</span>
              </div>
            </td>
          </tr>
        )}

        {!isLoading && data.length === 0 && (
          <tr>
            <td
              colSpan={columns.length + 1}
              className="py-14 text-center text-sm text-gray-500 dark:text-zinc-400"
            >
              <div className="flex flex-col items-center justify-center gap-2">
                <SearchX className="h-8 w-8 text-gray-300 dark:text-zinc-600" />
                <p className="font-semibold text-gray-700 dark:text-zinc-300">
                  {emptyTitle}
                </p>
                <p className="text-xs text-gray-400 dark:text-zinc-500">
                  {emptySubtitle}
                </p>
              </div>
            </td>
          </tr>
        )}

        {!isLoading &&
          data.map((row, index) => (
            <tr
              key={row.id ?? index}
              className="border-b border-gray-50 dark:border-[#1f1f23] transition-all duration-200 hover:bg-purple-50/30 dark:hover:bg-zinc-800/50 hover:translate-x-0.5"
            >
              {/* S.N. */}
              <td className="px-4 py-4 text-xs font-medium text-gray-500 dark:text-zinc-400">
                {calculatedStartIndex + index + 1}
              </td>

              {columns.map((column) => (
                <td
                  key={column.key}
                  className={clsx("px-3 py-4 text-gray-600 dark:text-zinc-300", column.className)}
                >
                  {column.render(row)}
                </td>
              ))}
            </tr>
          ))}
      </tbody>
    </table>
  );
};
