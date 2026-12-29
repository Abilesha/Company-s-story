import type { StoryYear } from '../../core'

/** Pixel geometry only. Values arrive already calculated. */
export interface Column { key: string; years: StoryYear[]; x: number; width: number }

/** Runs of missing years longer than this share one column, so a stray date can't stretch the chart. */
const MAX_GAP_COLUMNS = 3

export function columnGroups(years: StoryYear[]): StoryYear[][] {
  const out: StoryYear[][] = []
  for (let i = 0; i < years.length;) {
    let end = i
    while (end < years.length && years[end]!.status === 'missing' && years[end]!.events.length === 0) end++
    const step = end - i > MAX_GAP_COLUMNS ? end - i : 1
    out.push(years.slice(i, i + step))
    i += step
  }
  return out
}

export function layoutColumns(years: StoryYear[], available: number, minWidth: number): { columns: Column[]; width: number } {
  const groups = columnGroups(years)
  const width = Math.max(minWidth, groups.length ? Math.min(available / groups.length, 130) : 0)
  return {
    columns: groups.map((g, i) => ({ key: g[0]!.year.label, years: g, x: i * width, width })),
    width: width * groups.length,
  }
}

/** Round gridline values from zero up to at least `max`. */
export function ticks(max: number, wanted = 3): number[] {
  if (!(max > 0)) return [0]
  const rough = max / wanted
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= rough)!
  const out = [0]
  while (out.at(-1)! < max * 0.98) out.push(out.at(-1)! + step)
  return out
}

/** Bar height in pixels. Any value other than zero stays visible. */
export const barHeight = (value: number, max: number, pixels: number): number =>
  value === 0 || max <= 0 ? 0 : Math.max(2, (Math.abs(value) / max) * pixels)

const ROUND = [1, 2, 2.5, 5, 10]
const roundDown = (n: number) => { const p = 10 ** Math.floor(Math.log10(n)); return ROUND.filter((m) => m * p <= n * 1.0001).at(-1)! * p }
const roundUp = (n: number) => { const p = 10 ** Math.floor(Math.log10(n)); return ROUND.find((m) => m * p >= n * 0.9999)! * p }

export interface ProfitScale { up: number; down: number; range: number; ticks: number[] }

/**
 * Scale for the profit and loss chart. The loss side is extended to a round value, so a
 * loss always has a rupee mark below it. Marks too close to zero to read are left out.
 */
export function profitScale(highest: number, deepestLoss: number, pixels: number, minGap = 16): ProfitScale {
  const up = Math.max(0, highest)
  const down = deepestLoss > 0 ? roundUp(deepestLoss) : 0
  const range = up + down || 1
  const top = up > 0 ? roundDown(up) : 0
  const far = (value: number) => (Math.abs(value) / range) * pixels
  const side = (end: number) => (far(end) < minGap ? [] : far(end / 2) >= minGap ? [end / 2, end] : [end])
  return { up, down, range, ticks: [0, ...side(top), ...side(down).map((t) => -t)].sort((a, b) => a - b) }
}

/** How many times taller a rupee of profit is drawn than a rupee of sales. */
export const enlargement = (salesMax: number, salesPixels: number, profitRange: number, profitPixels: number): number =>
  salesMax > 0 ? (profitPixels / profitRange) / (salesPixels / salesMax) : 1

export const enlargementWords = (times: number): string =>
  times >= 1.5 ? `zoomed in about ${Math.round(times)}×` : 'on its own scale'
