import { useMemo, useState } from 'react'
import { Undo2, X } from 'lucide-react'
import { findAutofillMatches, type AutofillCandidate, type AutofillMatch, type FormValues } from '../utils/autofill'
import { Button } from './Button'

interface AutofillSuggestionsProps<F extends FormValues> {
  form: F
  /** The form's untouched values; fields still at their default may be filled. */
  defaults: F
  candidates: AutofillCandidate<F>[]
  /** Fields whose typed text is compared with existing records. */
  matchFields: readonly (keyof F)[]
  choices?: Partial<Record<keyof F, readonly string[]>>
  onChange: (form: F) => void
}

const plural = (count: number) => `${count} ${count === 1 ? 'field' : 'fields'}`

/** Offers to fill the rest of a form from similar existing records. Render it inside the form. */
export function AutofillSuggestions<F extends FormValues>({
  form,
  defaults,
  candidates,
  matchFields,
  choices,
  onChange,
}: AutofillSuggestionsProps<F>) {
  const [applied, setApplied] = useState<{ match: AutofillMatch<F>; previous: F } | null>(null)
  const [dismissed, setDismissed] = useState(false)

  const matches = useMemo(
    () => findAutofillMatches({ form, defaults, candidates, matchFields, choices }),
    [form, defaults, candidates, matchFields, choices]
  )

  if (dismissed || (!applied && matches.length === 0)) return null

  const apply = (match: AutofillMatch<F>) => {
    setApplied({ match, previous: form })
    onChange({ ...form, ...match.fill })
  }

  const undo = () => {
    if (!applied) return
    const restored = { ...form }
    // Leave alone anything edited after the autofill.
    for (const field of Object.keys(applied.match.fill) as (keyof F)[]) {
      if (form[field] === applied.match.fill[field]) restored[field] = applied.previous[field]
    }
    setApplied(null)
    onChange(restored)
  }

  return (
    <div
      role="status"
      className="sticky top-2 z-10 rounded-xl border border-purple-200 bg-purple-50 p-3 shadow-md dark:border-zinc-700 dark:bg-zinc-900"
    >
      <div className="flex items-center gap-2">
        <p className="min-w-0 flex-1 text-xs font-semibold text-gray-800 dark:text-zinc-100">
          {applied
            ? `Filled ${plural(applied.match.count)} from ${applied.match.candidate.title}. Check them before saving.`
            : 'Similar records found. Autofill the blank fields?'}
        </p>
        {applied && (
          <Button type="button" variant="outline" size="sm" onClick={undo}>
            <Undo2 className="h-3.5 w-3.5" /> Undo
          </Button>
        )}
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss autofill suggestions"
          className="cursor-pointer rounded-lg p-1 text-gray-400 hover:text-gray-700 dark:hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {!applied && (
        <ul className="mt-2 space-y-1">
          {matches.map((match) => (
            <li key={match.candidate.id} className="flex items-center gap-3 rounded-lg bg-white px-3 py-1.5 dark:bg-[#18181b]">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-gray-900 dark:text-white">{match.candidate.title}</p>
                {match.candidate.detail && (
                  <p className="truncate text-xs text-gray-500 dark:text-zinc-400">{match.candidate.detail}</p>
                )}
              </div>
              <Button type="button" variant="outline" size="sm" onClick={() => apply(match)}>
                Autofill {plural(match.count)}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
