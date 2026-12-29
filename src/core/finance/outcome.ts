export type Outcome = 'profit' | 'loss' | 'break-even' | 'unknown'

/** The only place that decides what a profit figure means, so no two sentences can disagree. */
export function outcome(profit: number | null): Outcome {
  if (profit === null) return 'unknown'
  return profit > 0 ? 'profit' : profit < 0 ? 'loss' : 'break-even'
}
