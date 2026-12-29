import type { Filing, FinancialYear, YearFigures, YearLabel } from '../types'
import { financialYear } from '../normalise/dates'
import { outcome } from './outcome'
import { RULES } from './rules'

export interface YearInput { filing: Filing | null; versions: Filing[]; comparable: boolean }

/**
 * Step 4. Pure arithmetic: no wording and no layout.
 *
 * Years without accounts, and years whose figures cannot be relied on, get no
 * label and are never used as the base of a comparison. That is what stops a
 * gap in the paperwork from reading as a bad year.
 */
export function calculate(first: number, last: number, inputs: Map<number, YearInput>): YearFigures[] {
  const out: YearFigures[] = []
  let previous: YearFigures | null = null
  let peak = 0

  for (let start = first; start <= last; start++) {
    const input = inputs.get(start)
    const year: FinancialYear = financialYear(start)
    const accounts = input?.filing?.accounts ?? null
    const revenue = accounts?.revenue ?? null
    const profit = accounts?.profit ?? null
    const versions = input?.versions ?? []
    const status = versions.length > 0 ? 'flagged' : !accounts ? 'missing' : input!.comparable && revenue !== null ? 'comparable' : 'flagged'
    const row: YearFigures = {
      year, status, filing: input?.filing ?? null, versions, revenue, profit,
      margin: revenue !== null && profit !== null && revenue > 0 ? profit / revenue : null,
      label: null, comparison: null,
    }
    if (status === 'comparable') {
      if (previous) {
        row.comparison = {
          against: previous.year,
          consecutive: previous.year.start === start - 1,
          previousRevenue: previous.revenue!,
          previousProfit: previous.profit,
          ratio: previous.revenue! > 0 ? revenue! / previous.revenue! : null,
        }
      }
      row.label = labelYear(row, previous, peak)
      previous = row
      peak = Math.max(peak, revenue!)
    }
    out.push(row)
  }
  return out
}

export function labelYear(now: YearFigures, before: YearFigures | null, earlierPeak: number): YearLabel {
  if (!before) return 'start'
  const ratio = now.comparison?.ratio ?? (now.revenue! > 0 ? Infinity : 1)
  const loss = outcome(now.profit) === 'loss'
  const grew = ratio >= 1 + RULES.growth
  const inTrouble = before.label === 'setback' || before.label === 'rebuilding'

  if (ratio <= 1 - RULES.fall) return 'setback'
  if (loss) {
    // A young company can grow for years before it earns a profit. That isn't a setback.
    const newLoss = before.profit !== null && before.profit >= 0
    return newLoss || inTrouble || !grew ? 'setback' : 'growth'
  }
  if (inTrouble) return now.revenue! > earlierPeak ? 'recovery' : 'rebuilding'
  if (grew) return before.label === 'recovery' ? 'recovery' : 'growth'
  return 'steady'
}
