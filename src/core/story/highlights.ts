import type { CompanyStory, Issue } from '../types'
import { count, digitsFor, list, money } from '../format'
import { outcome } from '../finance/outcome'
import { changeWords, percentWords } from './sentences'

export interface Highlight { label: string; value: string; detail: string; note?: string }

/** The year whose accounts may cover less than twelve months, if the checks found one. */
export const shortFirstYear = (story: CompanyStory): string | null => story.issues.find((i) => i.code === 'short-year')?.years[0] ?? null

/** Said beside every comparison that starts from that year, so growth is never read without it. */
export const shortYearNote = (label: string) => `The ${label} accounts may cover less than a full year.`

/** Enough to understand a warning on the spot: what we saw, then what we did about it. */
export function shortReason(issue: Issue): string {
  const sentences = issue.detail.split(/(?<=[.”]) (?=\p{Lu})/u)
  return `${sentences.slice(0, 2).join(' ')} ${issue.handling}`
}

/**
 * The summary as three short figures. It only rewords what the story already worked out:
 * no new calculation, and the full sentence stays one tap away.
 */
export function highlights(story: CompanyStory): Highlight[] {
  const usable = story.years.filter((y) => y.status === 'comparable')
  const [first, last] = [usable[0], usable.at(-1)]
  if (!first || !last) return []
  const out: Highlight[] = []
  // The last comparable year is not always the last one filed, and the reader must know that.
  const later = story.years.some((y) => y.status === 'flagged' && y.year.start > last.year.start) ? '. Later accounts are flagged' : ''

  if (first === last) out.push({ label: 'Sales', value: money(last.revenue!), detail: `in ${last.year.label}, the only year we could compare${later}` })
  else {
    const d = digitsFor(first.revenue, last.revenue)
    out.push({
      label: 'Sales', value: `${money(first.revenue!, d)} to ${money(last.revenue!, d)}`,
      detail: `${first.revenue! > 0 ? `${shortChange(last.revenue! / first.revenue!)}, ` : ''}${first.year.label} to ${last.year.label}${later}`,
      ...(shortFirstYear(story) === first.year.label && { note: shortYearNote(first.year.label) }),
    })
  }

  if (last.profit !== null) {
    const result = outcome(last.profit)
    const per = last.margin === null ? null : Math.abs(last.margin) * 100
    const name = result === 'loss' ? 'Loss' : 'Profit'
    out.push(result === 'break-even' || per === null
      ? { label: `${name}, ${last.year.label}`, value: result === 'break-even' ? 'Broke even' : money(last.profit), detail: result === 'break-even' ? 'neither a profit nor a loss' : 'as reported' }
      : { label: `${name} per ₹100 of sales`, value: per < 1 ? 'Less than ₹1' : `About ₹${count(Math.round(per))}`, detail: `${money(last.profit)} ${name.toLowerCase()} in ${last.year.label}` })
  }

  const known = usable.filter((y) => y.profit !== null)
  if (known.length > 1) {
    const losses = known.filter((y) => outcome(y.profit) === 'loss').map((y) => y.year.label)
    const even = known.filter((y) => outcome(y.profit) === 'break-even').length
    const scope = `${known.length < usable.length ? 'with a profit figure' : 'we could compare'}`
    out.push({
      label: 'Years with a loss', value: losses.length === 0 ? 'None' : `${count(losses.length)} of ${count(known.length)}`,
      detail: `${losses.length === 0 ? `in the ${count(known.length)} years ${scope}` : losses.length <= 3 ? list(losses) : `of the years ${scope}`}${even > 0 ? `; broke even in ${count(even)}` : ''}`,
    })
  }
  return out
}

/** "About 61 times as much", "More than doubled", "Up 26%". */
function shortChange(ratio: number): string {
  if (ratio >= 3) return changeWords(ratio).replace('grew to about', 'About').replace('the earlier level', 'as much')
  if (ratio >= 1.96) return changeWords(ratio).replace(/^./, (c) => c.toUpperCase())
  const pct = percentWords(Math.abs(ratio - 1))
  return pct === '0%' ? 'About the same' : `${ratio > 1 ? 'Up' : 'Down'} ${pct}`
}
