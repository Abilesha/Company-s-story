import type { FinancialYear, YearFigures } from '../types'

export interface SetAside { year: FinancialYear; revenue: number | null; disputed: boolean }
export interface HigherFigure extends SetAside { revenue: number }

export interface HighestSales {
  /** The highest sales among years suitable for comparison. Null when it is a tie or there are none. */
  best: YearFigures | null
  /** Every figure that is reported but not compared. */
  setAside: SetAside[]
  /** Reported figures that are higher, but flagged or disputed. Largest first. */
  higher: HigherFigure[]
  /**
   * True when `best` beats every figure reported in a filing still in force. False when a
   * higher figure is flagged or disputed, or when one can't be read well enough to tell.
   */
  holdsForAllReported: boolean
}

/**
 * Keeps two questions apart: what was reported, and what is suitable for comparison.
 * Replaced filings never reach this point, so a superseded figure can't count either way.
 */
export function highestSales(years: YearFigures[]): HighestSales {
  const usable = years.filter((y) => y.status === 'comparable')
  const top = usable.reduce((a, y) => Math.max(a, y.revenue!), -Infinity)
  const leaders = usable.filter((y) => y.revenue === top)
  const setAside: SetAside[] = years.filter((y) => y.status === 'flagged').flatMap((y): SetAside[] =>
    y.versions.length > 0
      ? y.versions.map((v) => ({ year: y.year, revenue: v.accounts!.revenue, disputed: true }))
      : [{ year: y.year, revenue: y.revenue, disputed: false }])
  const higher = setAside.filter((f): f is HigherFigure => f.revenue !== null && f.revenue >= top).sort((a, b) => b.revenue - a.revenue)
  return {
    best: leaders.length === 1 ? leaders[0]! : null, setAside, higher,
    holdsForAllReported: higher.length === 0 && setAside.every((f) => f.revenue !== null),
  }
}
