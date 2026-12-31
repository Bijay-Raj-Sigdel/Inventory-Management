import { useMemo, useState } from 'react'
import { ListFilter } from 'lucide-react'
import { Button } from './Button'
import { FilterPanel } from './FilterPanel'
import { Pagination } from './Pagination'
import { SearchInput } from './SearchInput'
import { Select } from './Select'
import { Table, type Column } from './Table'
import type { ApiRecord } from '../api/systemsApiUtils'
import { getFilterChoices, type FilterChoice, type TableFilter } from '../utils/tableFilters'

interface OperationalTableProps<T extends ApiRecord> {
  columns: Column<T>[]
  data: T[]
  isLoading: boolean
  searchPlaceholder?: string
  /** Define outside the component so the list keeps its identity between renders. */
  filters?: TableFilter<T>[]
  emptyTitle?: string
  columnGroups?: { label: string; span: number }[]
}

const noFilters: never[] = []

export function OperationalTable<T extends ApiRecord>({
  columns,
  data,
  isLoading,
  searchPlaceholder = 'Search records',
  filters = noFilters,
  emptyTitle,
  columnGroups,
}: OperationalTableProps<T>) {
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<Record<string, FilterChoice<T> | undefined>>({})
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [currentPage, setCurrentPage] = useState(1)
  const pageSize = 12

  // A selected value stays listed even if no row has it any more, so the dropdown always shows what is applied.
  const choices = useMemo(() => Object.fromEntries(filters.map((filter) => {
    const available = getFilterChoices(filter, data)
    const current = selected[filter.key]
    return [filter.key, !current || available.some((choice) => choice.value === current.value) ? available : [...available, current]]
  })), [data, filters, selected])

  const active = useMemo(() => filters.filter((filter) => selected[filter.key]), [filters, selected])

  const filtered = useMemo(() => data.filter((row) => {
    const matchesSearch = !query || JSON.stringify(row).toLowerCase().includes(query.toLowerCase())
    return matchesSearch && active.every((filter) => selected[filter.key]?.matches(row))
  }), [data, active, selected, query])

  const selectFilter = (key: string, choice?: FilterChoice<T>) => {
    setSelected((previous) => ({ ...previous, [key]: choice }))
    setCurrentPage(1)
  }
  const clearFilters = () => { setSelected({}); setCurrentPage(1) }
  const filterTags = active.map((filter) => ({
    key: filter.key,
    label: `${filter.label}: ${selected[filter.key]?.label}`,
    onRemove: () => selectFilter(filter.key),
  }))

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const page = Math.min(currentPage, totalPages)
  const pageNumbers: (number | '...')[] = Array.from({ length: totalPages }, (_, index) => index + 1)
  const pageData = filtered.slice((page - 1) * pageSize, page * pageSize)

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SearchInput
          className="w-full sm:w-80"
          value={query}
          onChange={(event) => { setQuery(event.target.value); setCurrentPage(1) }}
          placeholder={searchPlaceholder}
          aria-label={searchPlaceholder}
        />
        {filters.length > 0 && (
          <Button variant="outline" size="sm" onClick={() => setFiltersOpen((open) => !open)} aria-expanded={filtersOpen}>
            <ListFilter className="h-4 w-4" />
            <span>Filters</span>
            {active.length > 0 && <span className="ml-1 rounded-full bg-emerald-100 px-1.5 text-[10px] text-emerald-800">{active.length}</span>}
          </Button>
        )}
      </div>
      {filters.length > 0 && (
        <FilterPanel isOpen={filtersOpen} activeCount={active.length} onClearAll={clearFilters} filterTags={filterTags}>
          {filters.map((filter) => (
            <Select
              key={filter.key}
              id={`filter-${filter.key}`}
              label={filter.label}
              placeholder="All"
              value={selected[filter.key]?.value ?? ''}
              onChange={(event) => selectFilter(filter.key, choices[filter.key].find((choice) => choice.value === event.target.value))}
              options={choices[filter.key]}
            />
          ))}
        </FilterPanel>
      )}
      <div className="overflow-x-auto border-y border-gray-200 bg-white dark:border-zinc-800 dark:bg-zinc-900/70">
        <Table
          columns={columns}
          data={pageData}
          isLoading={isLoading}
          emptyTitle={data.length > 0 ? 'No matching records' : emptyTitle}
          emptySubtitle="No records match the current search or filters."
          columnGroups={columnGroups}
          className="min-w-max"
          currentPage={page}
          pageSize={pageSize}
        />
      </div>
      {!isLoading && filtered.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-gray-500 dark:text-zinc-400">Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, filtered.length)} of {filtered.length}</p>
          <Pagination currentPage={page} totalPages={totalPages} pageNumbers={pageNumbers} onPageChange={setCurrentPage} />
        </div>
      )}
    </div>
  )
}