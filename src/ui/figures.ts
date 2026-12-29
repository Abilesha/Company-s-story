import type { StoryYear } from '../core'
import { digitsFor, money, moneyShort, profitWords } from '../core/format'
import { outcome } from '../core/finance/outcome'

export interface FigureSet { id: string | null; revenue: number | null; profit: number | null }

/** One set of figures for most years, and every version for a year whose filings disagree. */
export const figureSets = (y: StoryYear): FigureSet[] =>
  y.versions.length > 0
    ? y.versions.map((v) => ({ id: v.id, revenue: v.accounts!.revenue, profit: v.accounts!.profit }))
    : [{ id: null, revenue: y.revenue, profit: y.profit }]

export const salesText = (n: number | null, digits = 2) => (n === null ? 'Unclear' : `${n < 0 ? '\u2212' : ''}${money(n, digits)}`)
export const profitText = (n: number | null, digits = 2) => (n === null ? 'Not given' : money(n, digits))
/** Enough decimals to tell the versions of a disputed year apart. */
export const setDigits = (sets: FigureSet[], pick: 'revenue' | 'profit') => digitsFor(...sets.map((s) => s[pick]))
export const isLoss = (n: number | null) => outcome(n) === 'loss'

export function yearInWords(y: StoryYear): string {
  if (y.status === 'missing') return `${y.year.label}: no accounts in this file`
  const all = figureSets(y)
  const [dr, dp] = [setDigits(all, 'revenue'), setDigits(all, 'profit')]
  const sets = all.map((s) => `${s.revenue === null ? 'sales unclear' : `sales ${moneyShort(s.revenue, dr)}`}${s.profit === null ? '' : `, ${profitWords(s.profit, dp)}`}`)
  return `${y.year.label}: ${sets.join(' or ')}${sets.length > 1 ? ', filings disagree' : y.status === 'flagged' ? ', needs checking' : ''}`
}
