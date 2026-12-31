export type FormValues = Record<string, string>

export interface AutofillCandidate<F extends FormValues> {
  id: string
  title: string
  detail?: string
  /** Recorded values, keyed by form field. */
  values: Partial<Record<keyof F, unknown>>
}

export interface AutofillMatch<F extends FormValues> {
  candidate: AutofillCandidate<F>
  /** Only the fields that would change if this match is applied. */
  fill: Partial<F>
  count: number
}

const MIN_QUERY_LENGTH = 2
const MIN_SIMILARITY = 0.5
const CONTAINS_SCORE = 1

export const normalizeText = (value: unknown) =>
  String(value ?? '').trim().toLowerCase().replace(/\s+/g, ' ')

const bigrams = (text: string) => {
  const pairs: string[] = []
  for (let i = 0; i < text.length - 1; i += 1) pairs.push(text.slice(i, i + 2))
  return pairs
}

/** 0–1 score: 1 when the recorded value contains the typed text, otherwise tolerant of small typos. */
export function similarity(typed: unknown, recorded: unknown): number {
  const query = normalizeText(typed)
  const target = normalizeText(recorded)
  if (query.length < MIN_QUERY_LENGTH || !target) return 0
  if (target.includes(query)) return CONTAINS_SCORE

  const queryPairs = bigrams(query)
  const remaining = bigrams(target)
  const total = queryPairs.length + remaining.length
  let shared = 0
  for (const pair of queryPairs) {
    const index = remaining.indexOf(pair)
    if (index !== -1) {
      shared += 1
      remaining.splice(index, 1)
    }
  }
  const score = (2 * shared) / total
  return score >= MIN_SIMILARITY ? score : 0
}

/**
 * Finds records similar to what has been typed. A field is only filled when it is
 * blank or still holds its default, so nothing the user entered is overwritten.
 */
export function findAutofillMatches<F extends FormValues>({
  form,
  defaults,
  candidates,
  matchFields,
  choices = {},
  limit = 3,
}: {
  form: F
  defaults: F
  candidates: AutofillCandidate<F>[]
  matchFields: readonly (keyof F)[]
  /** Allowed values for dropdown fields; recorded values outside the list are skipped. */
  choices?: Partial<Record<keyof F, readonly string[]>>
  limit?: number
}): AutofillMatch<F>[] {
  const typedFields = matchFields.filter((field) => form[field] !== defaults[field])
  if (typedFields.length === 0) return []

  const seen = new Set<string>()
  return candidates
    .map((candidate) => {
      const score = Math.max(...typedFields.map((field) => similarity(form[field], candidate.values[field])))
      const fill: Partial<F> = {}
      if (score > 0) {
        for (const field of Object.keys(candidate.values) as (keyof F)[]) {
          if (typedFields.includes(field)) continue
          if (form[field].trim() !== '' && form[field] !== defaults[field]) continue
          let value = String(candidate.values[field] ?? '').trim()
          const allowed = choices[field]
          if (allowed) value = allowed.find((option) => normalizeText(option) === normalizeText(value)) ?? ''
          if (value && value !== form[field]) fill[field] = value as F[keyof F]
        }
      }
      return { candidate, fill, score, count: Object.keys(fill).length }
    })
    .filter((match) => match.count > 0)
    .sort((a, b) => b.score - a.score || b.count - a.count)
    .filter((match) => {
      const key = JSON.stringify([normalizeText(match.candidate.title), match.fill])
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
    .slice(0, limit)
}
